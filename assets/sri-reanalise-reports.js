/* Central de Relatórios SAC Reanálise — somente leitura, RLS existente. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=v=>String(v??'').trim();
const norm=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const fmt=v=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(v);
const day=v=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v)):'';
const local=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
const today=()=>day(new Date().toISOString());
const hour=v=>new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',hourCycle:'h23'}).format(new Date(v));
const titles={gerencial:'Gerencial SAC Reanálise',produtividade:'Produtividade dos operadores',procedencias:'Procedências por área',improcedencias:'Improcedências por login SIGO',criticidade:'Criticidade e prazos',horario:'Produção por horário',distribuicao:'Distribuição e redistribuições',importacoes:'Histórico de importações',fechamento:'Fechamento diário',completo:'Relatório completo'};
const descriptions={gerencial:'Carteira, pendências, tratativas e percentual',produtividade:'Produção, carteira e tempo médio por operador',procedencias:'Áreas responsáveis e participação',improcedencias:'Logins SIGO e justificativas',criticidade:'Pendências por faixa e vencimento',horario:'Aberturas e tratativas por hora',distribuicao:'Atribuições e movimentações',importacoes:'Extrações, novos, atualizados e conflitos',fechamento:'Consolidado de atividade por dia',completo:'Todos os relatórios no mesmo documento'};
const kinds=Object.keys(titles).filter(k=>k!=='completo');
const allowed=new Set(['admin','manager','supervisor','assistant']);
let model=null,data=null,epoch=0,request=0,host=null;
const inPeriod=(v,f)=>{const d=day(v);return !!d&&(!f.from||d>=f.from)&&(!f.to||d<=f.to)};
const closed=r=>norm(r.source?.['Status Fechamento']).startsWith('CONCLUIDO')||!!r.source?.['Data Conclusão'];
const pending=r=>!r.treated_at&&!closed(r);
const hours=(r,now)=>r.treated_at&&r.treated_age_seconds!=null?Math.max(0,Number(r.treated_age_seconds)/3600):Math.max(0,(Date.parse(r.treated_at||new Date(now).toISOString())-Date.parse(r.opened_at))/3600000);
const critical=(r,now)=>{const h=hours(r,now);return h<=6?'Baixo':h<=12?'Médio':h<=18?'Alto':'Crítico'};
const avg=rows=>{const valid=rows.filter(r=>r.treated_at&&Number.isFinite(hours(r,Date.now())));return valid.length?Math.round(valid.reduce((n,r)=>n+hours(r,Date.now())*60,0)/valid.length):'—'};
const percentage=(n,d)=>d?Math.round(n*1000/d)/10:'—';
const countBy=(rows,key)=>{const m=new Map();for(const r of rows){const k=text(key(r))||'Não informado';m.set(k,(m.get(k)||0)+1)}return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR'))};
const uniq=rows=>new Set(rows.map(r=>r.protocol)).size;
function buildReports(input,f,now=Date.now()){
 const profiles=new Map(input.profiles.map(p=>[p.id,p]));
 const areas=new Map(input.areas.map(a=>[a.code,a.name]));
 const name=id=>!id?'Sem responsável':profiles.get(id)?.full_name||'Operador não identificado';
 const supervisor=id=>profiles.get(id)?.supervisor_id||'';
 const rowBy=new Map(input.rows.map(r=>[r.protocol,r]));
 const attr=r=>(!f.operadora||text(r.source?.Operadora)===f.operadora)&&(!f.critical||critical(r,now)===f.critical)&&(!f.outcome||(r.outcome||'Sem tratativa')===f.outcome);
 const owner=id=>(!f.operator||id===f.operator)&&(!f.supervisor||supervisor(id)===f.supervisor);
 // Carteira: protocolo aberto no período; atividade: data real do evento, não data da última importação.
 const base=input.rows.filter(attr),stock=base.filter(r=>owner(r.assigned_to)&&inPeriod(r.opened_at,f)),treated=base.filter(r=>r.treated_at&&owner(r.treated_by||r.assigned_to)&&inPeriod(r.treated_at,f));
 const opened=stock;
 const pend=stock.filter(pending),done=stock.filter(r=>r.treated_at),sigo=stock.filter(r=>!r.treated_at&&closed(r)),late=pend.filter(r=>r.deadline_at&&Date.parse(r.deadline_at)<now);
 const proc=treated.filter(r=>r.outcome==='Procedente'),improc=treated.filter(r=>r.outcome==='Improcedente');
 const events=input.events.filter(e=>['assigned','reassigned'].includes(e.action)&&inPeriod(e.at,f)&&rowBy.has(e.protocol)&&attr(rowBy.get(e.protocol))&&owner(e.detail?.to));
 const imports=input.imports.filter(i=>inPeriod(i.imported_at,f));
 const all=[];
 const section=(id,subtitle,kpis,tables)=>all.push({id,title:titles[id],subtitle,kpis,tables});
 const table=(name,headers,rows)=>({name,headers,rows});
 const stockSummary=[['Carteira atual do recorte',stock.length],['Pendentes',pend.length],['Tratadas na carteira',done.length],['Concluídas somente no SIGO',sigo.length],['Sem responsável',pend.filter(r=>!r.assigned_to).length],['Pendentes vencidas',late.length],['% da carteira tratada',percentage(done.length,stock.length)],['Tratativas no período (pela data de conclusão)',treated.length]];
 const stockDetail=stock.map(r=>[r.protocol,r.source?.Operadora||'—',name(r.assigned_to),local(r.opened_at),local(r.deadline_at),critical(r,now),r.treated_at?'Tratado':closed(r)?'Concluído no SIGO':r.assigned_to?'Pendente distribuído':'Pendente sem responsável',r.outcome||'—']);
 section('gerencial','Carteira atual dos protocolos abertos no período; produção pela data de tratativa. Percentual = tratados na carteira / carteira do recorte.',stockSummary,[table('Carteira por operadora',['Operadora','Protocolos'],countBy(stock,r=>r.source?.Operadora)),table('Protocolos da carteira',['Protocolo','Operadora','Responsável','Abertura','Prazo','Criticidade','Situação','Resultado'],stockDetail)]);
 const opIds=new Set([...stock.map(r=>r.assigned_to),...treated.map(r=>r.treated_by||r.assigned_to),...events.map(e=>e.detail?.to)].filter(Boolean));
 const opRows=[...opIds].map(id=>{const s=stock.filter(r=>r.assigned_to===id),t=treated.filter(r=>(r.treated_by||r.assigned_to)===id),e=events.filter(e=>e.detail?.to===id);return [name(id),name(supervisor(id))==='Sem responsável'?'Não informado':name(supervisor(id)),s.length,s.filter(pending).length,s.filter(r=>r.treated_at).length,uniq(e),t.length,t.filter(r=>r.outcome==='Procedente').length,t.filter(r=>r.outcome==='Improcedente').length,avg(t),percentage(s.filter(r=>r.treated_at).length,s.length)]}).sort((a,b)=>b[6]-a[6]||a[0].localeCompare(b[0],'pt-BR'));
 section('produtividade','Tratativas por autor e data de conclusão; atribuições por destino do evento; carteira e supervisão atuais. Tempo médio da abertura até a tratativa, em minutos.',[['Operadores no recorte',opRows.length],['Tratativas no período',treated.length],['Protocolos atribuídos no período',uniq(events)],['Tempo médio (min)',avg(treated)]],[table('Desempenho individual',['Operador','Supervisor atual','Carteira','Pendentes','Tratadas na carteira','Atribuídos no período','Tratados no período','Procedentes','Improcedentes','Tempo médio (min)','% carteira tratada'],opRows)]);
 const treatmentDetail=(r)=>[r.protocol,r.source?.Operadora||'—',name(r.treated_by||r.assigned_to),local(r.treated_at),r.origin_login||'—',areas.get(r.area_code)||r.area_code||'—',r.observation||'—'];
 section('procedencias','Apenas tratativas procedentes registradas no Intelligence no período selecionado.',[['Procedentes',proc.length],['% das tratativas',percentage(proc.length,treated.length)]],[table('Distribuição por área',['Área','Quantidade','% das procedências'],countBy(proc,r=>areas.get(r.area_code)||r.area_code).map(([k,v])=>[k,v,percentage(v,proc.length)])),table('Tratativas procedentes',['Protocolo','Operadora','Operador','Tratado em','Login SIGO','Área','Observação'],proc.map(treatmentDetail))]);
 section('improcedencias','Tratativas improcedentes por login SIGO de abertura; justificativa registrada na ferramenta.',[['Improcedentes',improc.length],['% das tratativas',percentage(improc.length,treated.length)]],[table('Concentração por login SIGO',['Login SIGO','Quantidade','% das improcedências'],countBy(improc,r=>r.origin_login).map(([k,v])=>[k,v,percentage(v,improc.length)])),table('Justificativas registradas',['Protocolo','Operadora','Operador','Tratado em','Login SIGO','Área','Justificativa'],improc.map(treatmentDetail))]);
 section('criticidade','Criticidade atual das pendências abertas no período: até 6h, 6–12h, 12–18h e acima de 18h. Vencimento considera a data limite SIGO.',[['Pendentes',pend.length],['Vencidas',late.length],['Críticas',pend.filter(r=>critical(r,now)==='Crítico').length]],[table('Pendências por nível',['Criticidade','Quantidade','Vencidas'],['Baixo','Médio','Alto','Crítico'].map(k=>[k,pend.filter(r=>critical(r,now)===k).length,late.filter(r=>critical(r,now)===k).length])),table('Detalhamento das pendências',['Protocolo','Operadora','Responsável','Prazo','Criticidade','Tempo (min)','Vencida'],pend.map(r=>[r.protocol,r.source?.Operadora||'—',name(r.assigned_to),local(r.deadline_at),critical(r,now),Math.floor(hours(r,now)*60),late.includes(r)?'Sim':'Não']))]);
 const byHour=Array.from({length:24},(_,i)=>{const h=String(i).padStart(2,'0');return [h+'h',opened.filter(r=>hour(r.opened_at)===h).length,treated.filter(r=>hour(r.treated_at)===h).length]});
 section('horario','Soma das aberturas e tratativas por hora local (America/Sao_Paulo) dentro do período. As séries são movimentos diferentes.',[['Aberturas',opened.length],['Tratativas',treated.length]],[table('Produção por horário',['Hora','Aberturas','Tratativas'],byHour)]);
 section('distribuicao','Eventos preservados na ferramenta, incluindo redistribuições. Atribuições são eventos, protocolos distintos são contados separadamente.',[['Atribuições',events.filter(e=>e.action==='assigned').length],['Redistribuições',events.filter(e=>e.action==='reassigned').length],['Protocolos distintos movimentados',uniq(events)]],[table('Carteira atual por responsável',['Responsável','Protocolos'],countBy(stock,r=>name(r.assigned_to))),table('Movimentações no período',['Protocolo','Data/hora','Tipo','Origem','Destino','Responsável pela ação'],events.map(e=>[e.protocol,local(e.at),e.action==='reassigned'?'Redistribuição':'Distribuição',name(e.detail?.from),name(e.detail?.to),name(e.actor)]))]);
 section('importacoes','Histórico de lotes autorizado pelo banco. Somente o período se aplica aos totais de importação; demais filtros não se aplicam a lotes globais.',[['Importações',imports.length],['Novos',imports.reduce((n,r)=>n+Number(r.new_count||0),0)],['Atualizados',imports.reduce((n,r)=>n+Number(r.updated_count||0),0)],['Conflitos',imports.reduce((n,r)=>n+Number(r.conflict_count||0),0)],['Extrações parciais',imports.filter(i=>i.incomplete).length]],[table('Lotes importados',['Data/hora','Arquivo','Elegíveis','Novos','Atualizados','Conflitos','Parcial'],imports.map(i=>[local(i.imported_at),i.source_name,i.eligible_count,i.new_count,i.updated_count,i.conflict_count,i.incomplete?'Sim':'Não']))]);
 const days=[...new Set([...opened.map(r=>day(r.opened_at)),...treated.map(r=>day(r.treated_at)),...events.map(e=>day(e.at))])].filter(Boolean).sort();
 const daily=days.map(d=>{const t=treated.filter(r=>day(r.treated_at)===d),e=events.filter(x=>day(x.at)===d);return [d.split('-').reverse().join('/'),opened.filter(r=>day(r.opened_at)===d).length,uniq(e),e.filter(x=>x.action==='reassigned').length,t.length,t.filter(r=>r.outcome==='Procedente').length,t.filter(r=>r.outcome==='Improcedente').length,avg(t)]});
 section('fechamento','Consolidado de movimentos por dia, não uma fotografia histórica do estoque. Carteira, dados SIGO e supervisão refletem o estado atual; não reconstitui pendências de um dia passado.',[['Dias com movimento',days.length],['Aberturas',opened.length],['Tratativas',treated.length],['Pendências atuais do recorte',pend.length]],[table('Fechamento por dia',['Data','Aberturas','Protocolos atribuídos','Redistribuições','Tratadas','Procedentes','Improcedentes','Tempo médio (min)'],daily)]);
 return {sections:all,generated:new Date(now).toISOString(),filters:f,stockCount:stock.length,treatedCount:treated.length,scopeNote:'Recorte conforme permissões atuais do usuário. A visibilidade de eventos segue a carteira autorizada atualmente. Não é reconstrução de snapshots passados.'};
}
function selectSections(m,k){return k==='completo'?m.sections:m.sections.filter(s=>s.id===k)}
// Oculta somente a seção de fechamento nas escolhas e nos documentos gerados pela interface.
function visibleSections(m,k){return selectSections(m,k).filter(s=>s.id!=='fechamento')}
async function paged(c,table,cols,key){
 const result=[];for(let from=0;;from+=500){const r=await c.from(table).select(cols).order(key,{ascending:true}).range(from,from+499);if(r.error)throw Error('Não foi possível consultar '+table+': '+r.error.message);result.push(...(r.data||[]));if((r.data||[]).length<500)return result;}
}
function status(msg){const el=$('ra-report-message');if(el)el.textContent=msg}
function setActions(ok){for(const id of ['ra-report-print','ra-report-xlsx'])if($(id))$(id).disabled=!ok}
function reset(){
 epoch++;request++;model=null;data=null;
 if(host){host.replaceChildren();host=null}
}
function fieldOptions(id,items,label){
 const el=$(id);if(!el)return;const prior=el.value;
 el.replaceChildren(new Option(label,''));
 for(const [value,name]of items)el.append(new Option(name,value));
 if([...el.options].some(o=>o.value===prior))el.value=prior;
}
function readFilters(){return {from:$('ra-report-from').value,to:$('ra-report-to').value,operadora:$('ra-report-operadora').value,supervisor:$('ra-report-supervisor').value,operator:$('ra-report-operator').value,critical:$('ra-report-critical').value,outcome:$('ra-report-outcome').value}}
function filterLabel(f){
 const val=id=>$(id)?.selectedOptions?.[0]?.textContent||'Todos';
 return 'Período: '+(f.from||'sem início')+' até '+(f.to||'sem fim')+' · Operadora: '+val('ra-report-operadora')+' · Supervisor: '+val('ra-report-supervisor')+' · Operador: '+val('ra-report-operator')+' · Criticidade: '+val('ra-report-critical')+' · Resultado: '+val('ra-report-outcome');
}
function htmlTable(t,preview=false){
 const rows=preview?t.rows.slice(0,20):t.rows;
 return '<div class="ra-rpt-table"><h4>'+esc(t.name)+'</h4>'+(rows.length?'<table><thead><tr>'+t.headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'<p class="ra-rpt-empty">Nenhum registro para este recorte.</p>')+(preview&&t.rows.length>rows.length?'<small>Prévia: '+rows.length+' de '+fmt(t.rows.length)+' linhas. A exportação inclui todas.</small>':'')+'</div>';
}
function sectionHTML(s,preview=false){
 return '<section class="ra-rpt-section"><h3>'+esc(s.title)+'</h3><p>'+esc(s.subtitle)+'</p><div class="ra-rpt-kpis">'+s.kpis.map(([l,v])=>'<div><small>'+esc(l)+'</small><strong>'+esc(typeof v==='number'?fmt(v):v)+'</strong></div>').join('')+'</div>'+s.tables.map(t=>htmlTable(t,preview)).join('')+'</section>';
}
function paint(){
 if(!data)return;
 const f=readFilters();if(f.from&&f.to&&f.from>f.to){model=null;setActions(false);status('A data inicial deve ser anterior ou igual à final.');$('ra-report-preview').replaceChildren();return}
 model=buildReports(data,f);model.label=filterLabel(f);
 const k=$('ra-report-kind').value;
 $('ra-report-preview').innerHTML='<div class="ra-rpt-summary"><strong>'+esc(titles[k])+'</strong><small>'+esc(model.label)+'</small><small>'+esc(model.scopeNote)+'</small></div>'+visibleSections(model,k).map(s=>sectionHTML(s,true)).join('');
 status('Prévia atualizada. Dados consultados em '+local(data.loadedAt)+'.');setActions(true);
}
async function load(){
 const seq=++request,session=epoch;model=null;data=null;setActions(false);
 const button=$('ra-report-refresh');if(button)button.disabled=true;
 $('ra-report-preview')?.replaceChildren();status('Consultando os dados autorizados…');
 try{
  const c=await window.sriGetSupabaseClient();const auth=await c.auth.getUser();if(auth.error||!auth.data?.user)throw Error('Sessão não autenticada.');
  const p=await c.from('profiles').select('id,role').eq('id',auth.data.user.id).single();
  if(p.error||!allowed.has(p.data?.role))throw Error('Relatórios exclusivos dos perfis de gestão.');
  const [rows,events,imports,areas,profiles]=await Promise.all([
   paged(c,'sri_ra_protocols','protocol,source,opened_at,deadline_at,assigned_to,assigned_at,treated_by,treated_at,treated_age_seconds,origin_login,outcome,area_code,observation','protocol'),
   paged(c,'sri_ra_events','id,protocol,actor,at,action,detail','id'),
   paged(c,'sri_ra_imports','id,imported_at,source_name,eligible_count,new_count,updated_count,incomplete,conflict_count','id'),
   paged(c,'sri_ra_areas','code,name','code'),
   paged(c,'profiles','id,full_name,role,supervisor_id','id')
  ]);
  if(seq!==request||session!==epoch||!host?.isConnected)return;
  const assigned=new Set([...rows.flatMap(r=>[r.assigned_to,r.treated_by]),...events.map(e=>e.detail?.to)].filter(Boolean));
  const ops=profiles.filter(p=>assigned.has(p.id)||p.role==='operator_reanalise').sort((a,b)=>a.full_name.localeCompare(b.full_name,'pt-BR'));
  const supervisors=new Set(ops.map(p=>p.supervisor_id).filter(Boolean));
  fieldOptions('ra-report-operadora',[...new Set(rows.map(r=>text(r.source?.Operadora)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(x=>[x,x]),'Todas');
  fieldOptions('ra-report-operator',ops.map(p=>[p.id,p.full_name]),'Todos');
  fieldOptions('ra-report-supervisor',profiles.filter(p=>supervisors.has(p.id)).sort((a,b)=>a.full_name.localeCompare(b.full_name,'pt-BR')).map(p=>[p.id,p.full_name]),'Todos');
  data={rows,events,imports,areas,profiles,loadedAt:new Date().toISOString()};
  paint();
 }catch(e){if(seq===request&&session===epoch)status(String(e?.message||e))}
 finally{if(seq===request&&session===epoch&&button?.isConnected)button.disabled=false}
}
function excel(){
 if(!model)return;
 const sections=visibleSections(model,$('ra-report-kind').value),tabs=[['REFERENCIA',[['SAC Reanálise',titles[$('ra-report-kind').value]],['Gerado em',local(model.generated)],['Filtros',model.label],['Escopo',model.scopeNote]]]];
 for(const [i,s]of sections.entries()){
  const prefix=String(i+1).padStart(2,'0');
  tabs.push([prefix+'_RESUMO',[['Indicador','Valor'],...s.kpis,['Metodologia',s.subtitle]]]);
  for(const [j,t]of s.tables.entries())tabs.push([prefix+'_'+(j+1)+'_DADOS',[[t.name],t.headers,...t.rows]]);
 }
 if(typeof v195MakeXlsx!=='function'){status('Exportador Excel indisponível.');return}
 try{v195MakeXlsx(tabs,'SAC_REANALISE_'+$('ra-report-kind').value+'_'+today()+'.xlsx')}catch(e){status('Erro na exportação: '+e.message)}
}
function printPDF(){
 if(!model)return;
 const k=$('ra-report-kind').value,slides=$('ra-report-format').value==='slides',sections=visibleSections(model,k);
 const w=window.open('','_blank');if(!w){status('Permita a abertura de janelas para gerar o PDF.');return}
 w.opener=null;
 const pages=slides?sections.flatMap(s=>{
  const first={...s,tables:[]};const all=[sectionHTML(first)];
  for(const t of s.tables){if(!t.rows.length){all.push(sectionHTML({...s,kpis:[],tables:[t]}));continue}for(let i=0;i<t.rows.length;i+=7)all.push(sectionHTML({...s,title:s.title+' · '+t.name,kpis:[],tables:[{...t,rows:t.rows.slice(i,i+7)}]}))}
  return all;
 }):sections.map(s=>sectionHTML(s));
 const css='*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#17365d;background:white;margin:16px;font-size:11px}header{border-bottom:3px solid #0b45b7;padding:10px 0;margin-bottom:14px}h1{font-size:22px;margin:4px 0;color:#0b45b7}h3{font-size:17px;color:#0b45b7;margin:10px 0}h4{font-size:12px;margin:10px 0}p,small{line-height:1.4;overflow-wrap:anywhere}.ra-rpt-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0}.ra-rpt-kpis div{border:1px solid #cbdcf0;border-radius:7px;padding:8px}.ra-rpt-kpis small{display:block}.ra-rpt-kpis strong{display:block;font-size:18px;color:#0b45b7;margin-top:5px}table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:9px;margin-bottom:8px}th,td{text-align:left;vertical-align:top;border:1px solid #dce6f3;padding:5px;overflow-wrap:anywhere;white-space:pre-wrap}th{background:#eaf1fc;color:#1a447e}thead{display:table-header-group}tr{break-inside:avoid}.page{break-before:page}.page:first-of-type{break-before:auto}.no-print{position:sticky;top:0;background:#fff;padding:8px}button{padding:10px 15px;color:#fff;background:#0b45b7;border:0;border-radius:6px;cursor:pointer}@media print{.no-print{display:none}body{margin:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}@page{size:'+(slides?'338.67mm 190.5mm':'A4 landscape')+';margin:10mm}';
 w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>'+esc(titles[k])+'</title><style>'+css+'</style></head><body><div class="no-print"><button id="print">Salvar como PDF / Imprimir</button></div>'+pages.map((p,i)=>'<article class="page"><header><small>HAPVIDA · SAC RETORNO INTELLIGENCE | SAC REANÁLISE</small><h1>'+esc(titles[k])+'</h1><p>'+esc(model.label)+'</p><small>Gerado em '+esc(local(model.generated))+' · '+esc(model.scopeNote)+' · Seção '+(i+1)+'/'+pages.length+'</small></header>'+p+'</article>').join('')+'</body></html>');
 w.document.close();w.document.getElementById('print').onclick=()=>w.print();w.focus();
}
function mount(root){
 if(!root||host===root&&root.querySelector('#ra-report-kind'))return;
 host=root;host.innerHTML='<div class="ra-rpt-intro"><div><span class="go-eyebrow">SAC REANÁLISE · ACOMPANHAMENTO E RESULTADOS</span><h3>Relatórios da Reanálise</h3><p>Escolha o relatório, consulte a prévia e exporte os resultados. A fonte operacional é o Intelligence.</p></div><button id="ra-report-refresh" type="button" class="btn btn-ghost">Consultar dados atualizados</button></div>'+
 '<div class="ra-rpt-config"><section><h4>1 · Escolha o relatório</h4><div class="ra-rpt-kinds">'+['completo',...kinds.filter(k=>k!=='fechamento')].map(k=>'<label class="ra-rpt-kind"><input type="radio" name="ra-report-choice" value="'+k+'" '+(k==='gerencial'?'checked':'')+'><span><b>'+esc(titles[k])+'</b><small>'+esc(descriptions[k])+'</small></span></label>').join('')+'</div><input type="hidden" id="ra-report-kind" value="gerencial"></section>'+
 '<section><h4>2 · Parâmetros de geração</h4><div class="ra-rpt-filters"><label>Data inicial<input type="date" id="ra-report-from" value="'+today()+'"></label><label>Data final<input type="date" id="ra-report-to" value="'+today()+'"></label>'+
 '<label>Operadora<select id="ra-report-operadora"><option value="">Todas</option></select></label><label>Supervisor atual<select id="ra-report-supervisor"><option value="">Todos</option></select></label><label>Operador<select id="ra-report-operator"><option value="">Todos</option></select></label>'+
 '<label>Criticidade<select id="ra-report-critical"><option value="">Todas</option><option>Baixo</option><option>Médio</option><option>Alto</option><option>Crítico</option></select></label><label>Resultado<select id="ra-report-outcome"><option value="">Todos</option><option>Procedente</option><option>Improcedente</option><option>Sem tratativa</option></select></label>'+
 '<label>Formato PDF<select id="ra-report-format"><option value="a4">A4 paisagem</option><option value="slides">Executivo 16:9</option></select></label></div>'+
 '<p class="ra-rpt-note">Aberturas usam a data de abertura; tratativas e distribuições usam a data do evento. Importações usam somente o período. Carteira e supervisão representam o estado atual.</p>'+
 '<div class="ra-rpt-actions"><button type="button" id="ra-report-all" class="btn btn-ghost">Limpar período</button><button type="button" id="ra-report-print" class="btn btn-primary" disabled>Gerar PDF</button><button type="button" id="ra-report-xlsx" class="btn btn-ghost" disabled>Exportar Excel</button></div></section></div>'+
 '<p id="ra-report-message" class="ra-rpt-note" role="status">Clique em Consultar dados atualizados.</p><div id="ra-report-preview"></div>';
 root.querySelectorAll('[name="ra-report-choice"]').forEach(b=>b.onchange=()=>{$('ra-report-kind').value=b.value;paint()});
 root.querySelectorAll('.ra-rpt-filters input,.ra-rpt-filters select').forEach(el=>el.onchange=()=>paint());
 $('ra-report-all').onclick=()=>{$('ra-report-from').value=$('ra-report-to').value='';paint()};
 $('ra-report-refresh').onclick=()=>load();$('ra-report-print').onclick=printPDF;$('ra-report-xlsx').onclick=excel;
}
window.sriRaReportsMount=mount;window.sriRaReportsReset=reset;
window.sriRaReportsCore={buildReports,selectSections};
})();