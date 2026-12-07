/* Read-only official report adapter. No mutation, no local operational fallback. */
(()=>{
'use strict';
const missing='Não registrado', roles=new Set(['admin','manager','supervisor','assistant']);
const dateKey=v=>new Date(v).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
const when=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):missing;
const val=v=>v===null||v===undefined||v===''?missing:String(v);
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
function validDay(day){return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T00:00:00Z'))&&new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day}
function teamMatches(row,team){return team==='all'||norm(row.team)===norm(team)}
const supported=new Set(['productivity','distribution_events','quality','distribution']);
async function session(){
 const c=await window.sriGetSupabaseClient?.();if(!c)throw Error('Conexão indisponível.');
 const u=await c.auth.getUser();if(u.error||!u.data?.user)throw Error('Sessão não autenticada.');
 const p=await c.from('profiles').select('id,role').eq('id',u.data.user.id).single();
 if(p.error||!roles.has(p.data?.role))throw Error('Relatórios restritos aos perfis de gestão.');
 return {c,actor:p.data.id};
}
async function events(c,day,isCurrent){
 let after=null,all=[];
 for(let page=0;page<250;page++){
  const result=await c.rpc('sri_p03_reporting_page',{p_from:day,p_to:day,p_after:after});
  if(!isCurrent())throw Error('Consulta substituída.');
  if(result.error)throw Error('Consulta de eventos: '+result.error.message);
  const batch=result.data||[];if(!Array.isArray(batch))throw Error('Resposta inválida do banco.');
  all.push(...batch);if(batch.length<400)return [...new Map(all.map(r=>[r.kind+':'+r.id,r])).values()];
  const cursor=batch.at(-1)?.cursor;if(!cursor||cursor===after)throw Error('Paginação não avançou.');after=cursor;
 }
 throw Error('Recorte excede o limite seguro de eventos.');
}
async function notes(c,list,isCurrent){
 const ids=[...new Set(list.map(r=>String(r.id)).filter(id=>/^\d+$/.test(id)))],out=new Map();
 for(let start=0;start<ids.length;start+=100){
  const result=await c.from('daily_operator_treatments').select('id,notes').in('id',ids.slice(start,start+100));
  if(!isCurrent())throw Error('Consulta substituída.');
  if(result.error)throw Error('Consulta de observações: '+result.error.message);
  for(const row of result.data||[])out.set(String(row.id),row.notes);
 }
 return out;
}
function previousStatus(row,movements){
 const candidates=movements.filter(m=>m.protocol===row.protocol&&m.operator_id===row.operator_id&&m.status===row.status&&Date.parse(m.at)===Date.parse(row.at));
 return candidates.length===1?val(candidates[0].previous):missing;
}
function displayOwner(value){
 if(!value)return missing;
 let v=value;if(typeof v==='string'){try{v=JSON.parse(v)}catch{return /^[0-9a-f-]{36}$/i.test(v)?missing:val(v)}}
 if(typeof v!=='object'||v===null)return missing;
 return val(v.operator_name||v.full_name||v.name);
}
function build(type,day,team,raw,observations=new Map()){
 const list=raw.filter(r=>teamMatches(r,team)),result={type,d:day,cols:[],rows:[],source:'Supabase',loadedAt:new Date().toISOString(),note:''};
 if(type==='productivity'){
  result.cols=['Protocolo','Operador','Equipe','Anterior','Status válido','Observação','Data / hora'];
  const moves=raw.filter(r=>r.kind==='movement'&&r.action==='DAY_TASK_TREATMENT');
  result.rows=list.filter(r=>r.kind==='treatment').map(r=>[val(r.protocol),val(r.operator),val(r.team),previousStatus(r,moves),val(r.status),observations.has(String(r.id))?(observations.get(String(r.id))??''):missing,when(r.at)]);
  result.note='Tratativas efetivamente gravadas no banco; status anterior somente quando existe correspondência inequívoca com a auditoria. Eventos históricos sem contexto aparecem como não registrados.';
 }else if(type==='distribution_events'){
  result.cols=['Data / hora','Protocolo','Movimentação','De','Para','Responsável pela ação'];
  const labels={TASK_ASSIGNED:'Atribuição',TASK_REASSIGNED:'Redistribuição',TASK_RELEASED:'Liberação',TASK_UNASSIGNED:'Liberação'};
  result.rows=list.filter(r=>r.kind==='movement'&&Object.hasOwn(labels,r.action)).map(r=>[when(r.at),val(r.protocol),labels[r.action],displayOwner(r.previous),r.action==='TASK_RELEASED'||r.action==='TASK_UNASSIGNED'?'Sem responsável':val(r.assigned_operator||displayOwner(r.status)),val(r.operator)]);
  result.note='Somente atribuições, redistribuições e liberações explícitas na auditoria. Continuidade de carteira e arquivamento não são considerados redistribuições.';
 }else if(type==='quality'){
  result.cols=['Protocolo','Tipo','Estado','Decisão','Justificativa','Data'];
  result.rows=list.filter(r=>r.kind==='reconciliation').map(r=>[val(r.protocol),val(r.event_kind),val(r.source_status),val(r.decision),val(r.justification),when(r.at)]);
  result.note='Conciliações oficiais registradas no banco. Alertas exclusivamente locais anteriores à centralização não são reconstruídos. Estado = status SIGO observado; não equivale a uma confirmação de resolução.';
 }else throw Error('Consulta ainda não migrada.');
 return result;
}
function distribution(context,team){
 const rows=[...new Map(context.apured.filter(r=>['SAC RETORNO','WHATSSAC'].includes(r.where)).map(r=>[String(r.id),r])).values()];
 const teamName=id=>context.teamNamesById.get(String(context.teamByProtocol.get(String(id))))||'';
 const result=rows.filter(r=>team==='all'||norm(teamName(r.id))===norm(team)).map(r=>[val(r.id),context.owner(r.id)?.name||'Sem responsável',context.owner(r.id)?val(teamName(r.id)):'Sem equipe',context.status(r.id)||'Sem status',val(r.where),val(r.sla)]);
 return {type:'distribution',d:context.snapshot.operationalDay,cols:['Protocolo','Responsável','Equipe','Status','Canal','SLA'],rows:result,source:'Supabase',loadedAt:context.loadedAt,note:'Carteira da última apuração publicada disponível, independentemente da data do filtro. Responsáveis e status consultados na revisão confirmada. Equipes não registradas não são inferidas.'};
}
async function load({type,day,team='all'},isCurrent=()=>true){
 if(!supported.has(type))throw Error('Consulta ainda não migrada.');
 if(type==='distribution'){const context=await window.sriLoadOfficialReportDistribution?.();if(!isCurrent()||!context)throw Error('Consulta interrompida.');return distribution(context,team);}
 if(!validDay(day))throw Error('Selecione uma data válida.');
 const {c,actor}=await session();if(!isCurrent())throw Error('Consulta substituída.');
 const raw=await events(c,day,isCurrent),list=raw.filter(r=>teamMatches(r,team)&&r.kind==='treatment');
 const obs=type==='productivity'?await notes(c,list,isCurrent):new Map();
 const auth=await c.auth.getUser();if(!isCurrent()||auth.error||auth.data?.user?.id!==actor)throw Error('Sessão alterada durante a consulta.');
 return build(type,day,team,raw,obs);
}
window.sriReportCloudCatalog=Object.freeze({supports:type=>supported.has(type),load,build,distribution});
})();