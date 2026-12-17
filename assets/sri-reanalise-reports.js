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
const reasonApi=()=>globalThis.sriRaReasons;
const reasonLabel=r=>r.reason_code?(reasonApi()?.get(r.reason_code)?.name||'Motivo não identificado'):'Histórico sem motivo padronizado';
const reasonObservation=r=>r.reason_code&&r.reason_code!=='22'?'':r.observation||'';
const baseHeaders=Object.freeze(["Nº do Registro","Status Fechamento","Setor","Motivo","Assunto","SubAssunto","Data Abertura","Data Hora Abertura","Data Limite Conclusão","Data Conclusão","Código Usuário","Operadora","UF","Cidade Endereço","AUDITOR ","LOGIN SIGO QUE FEZ ABERTURA SAC REANALISE","STATUS","ÁREA QUE FINALIZOU A DEMANDA","ÁREA ENVIADA PARA TRATATIVAS","MOTIVO DE IMPROCEDENCIA","CÓDIGO DO MOTIVO","OBSERVAÇÕES"]);
// Datas operacionais em São Paulo, sem aplicar deslocamento duas vezes no Excel.
function treatmentDate(r){
 const d=new Date(r.treated_at||'');
 if(!Number.isFinite(d.getTime()))return '';
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value]));
 return p.year+'-'+p.month+'-'+p.day+(r.history_treatment&&!r.historical?.treatment_precise?'':' '+p.hour+':'+p.minute+':'+p.second);
}
function buildConsolidated(input,f,now=Date.now()){
 const profiles=new Map(input.profiles.map(p=>[p.id,p]));
 const areas=new Map(input.areas.map(a=>[a.code,a.name]));
 const unique=new Map();
 for(const r of input.rows){
  const id=String(r.protocol??'').trim();
  if(!id||unique.has(id)||!inPeriod(r.opened_at,f))continue;
  if(f.operadora&&text(r.source?.Operadora)!==f.operadora)continue;
  if(f.operator&&(merge.portfolioOwner(r)||(r.history_treatment?merge.operatorKey(r):null))!==f.operator)continue;
  if(f.supervisor&&profiles.get(merge.portfolioOwner(r))?.supervisor_id!==f.supervisor)continue;
  if(f.critical&&critical(r,now)!==f.critical)continue;
  if(f.outcome&&(r.outcome||'Sem tratativa')!==f.outcome)continue;
  if(f.area&&r.area_code!==f.area)continue;
  unique.set(id,r);
 }
 const records=[...unique.values()].sort((a,b)=>String(a.opened_at).localeCompare(String(b.opened_at))||String(a.protocol).localeCompare(String(b.protocol)));
 const rows=records.map(r=>[String(r.protocol),...baseHeaders.slice(1,14).map(k=>k==='Data Conclusão'?treatmentDate(r):String(r.source?.[k]??'')),merge.portfolioLabel(r)||profiles.get(merge.portfolioOwner(r))?.full_name||'',r.origin_login||'',norm(r.outcome),r.historical?.final_area||'',areas.get(r.area_code)||r.area_code||r.historical?.sent_area||'',norm(r.outcome)==='IMPROCEDENTE'?(r.reason_code?reasonLabel(r):(r.historical?.reason_text||'Histórico sem motivo padronizado')):'',r.reason_code||'',norm(r.outcome)==='IMPROCEDENTE'?reasonObservation(r):'']);
 const proc=records.filter(r=>norm(r.outcome)==='PROCEDENTE').length,improc=records.filter(r=>norm(r.outcome)==='IMPROCEDENTE').length;
 return {id:'base',title:'Base Consolidada — SAC Reanálise',subtitle:'Uma linha por protocolo aberto no período, com os dados atuais autorizados. Data Conclusão = data informada da tratativa (horário de Brasília); sem data comprovada, fica em branco. Operador atribuído inclui o vínculo histórico confirmado; áreas e dados de origem preservados.',kpis:[['Protocolos únicos',rows.length],['Procedentes',proc],['Improcedentes',improc],['Sem classificação',rows.length-proc-improc]],tables:[{name:'BASE',headers:baseHeaders.slice(),rows}]};
}
const titles={base:'Base Consolidada — SAC Reanálise',gerencial:'Gerencial SAC Reanálise',produtividade:'Produtividade dos operadores',procedencias:'Procedências por área',improcedencias:'Improcedências por login SIGO',criticidade:'Criticidade e prazos',horario:'Produção por horário',distribuicao:'Distribuição e redistribuições',importacoes:'Histórico de importações',fechamento:'Fechamento diário',completo:'Relatório completo'};
const descriptions={base:'Base analítica em Excel, uma única aba e uma linha por protocolo',gerencial:'Carteira, pendências, tratativas e percentual',produtividade:'Produção, carteira e tempo médio por operador',procedencias:'Áreas responsáveis e participação',improcedencias:'Logins SIGO e justificativas',criticidade:'Pendências por faixa e vencimento',horario:'Aberturas e tratativas por hora',distribuicao:'Atribuições e movimentações',importacoes:'Extrações, novos, atualizados e conflitos',fechamento:'Consolidado de atividade por dia',completo:'Todos os relatórios no mesmo documento'};
const kinds=Object.keys(titles).filter(k=>k!=='completo');
const allowed=new Set(['admin','manager','supervisor','assistant']);
let model=null,data=null,epoch=0,request=0,host=null,view='period',pagesByTable=new Map();
const reportViews=[['period','Gerencial',['gerencial','completo']],['productivity','Produtividade',['produtividade','horario']],['critical','SLA e criticidade',['criticidade']],['movements','Movimentações',['distribuicao','importacoes']],['quality','Qualidade',['procedencias','improcedencias']],['base','Base Consolidada',['base']]];
const viewSelections={period:'gerencial',productivity:'produtividade',critical:'criticidade',movements:'distribuicao',quality:'procedencias',base:'base'};
const inPeriod=(v,f)=>{const d=day(v);return !!d&&(!f.from||d>=f.from)&&(!f.to||d<=f.to)};
const closed=r=>norm(r.source?.['Status Fechamento']).startsWith('CONCLUIDO')||!!r.source?.['Data Conclusão'];
const merge=globalThis.sriRaHistoryMerge;
const treatedRecord=merge.treated,pending=merge.pending,review=merge.review;
const hours=(r,now)=>!merge.durationKnown(r)||!merge.preciseOpening(r)&&!treatedRecord(r)?NaN:r.treated_at&&r.treated_age_seconds!=null?Math.max(0,Number(r.treated_age_seconds)/3600):Math.max(0,(Date.parse(r.treated_at||new Date(now).toISOString())-Date.parse(r.opened_at))/3600000);
const critical=(r,now)=>{const h=hours(r,now);return !Number.isFinite(h)?'Não informado':h<=6?'Baixo':h<=12?'Médio':h<=18?'Alto':'Crítico'};
const avg=rows=>{const valid=rows.filter(r=>r.treated_at&&Number.isFinite(hours(r,Date.now())));return valid.length?Math.round(valid.reduce((n,r)=>n+hours(r,Date.now())*60,0)/valid.length):'—'};
const percentage=(n,d)=>d?Math.round(n*1000/d)/10:'—';
const countBy=(rows,key)=>{const m=new Map();for(const r of rows){const k=text(key(r))||'Não informado';m.set(k,(m.get(k)||0)+1)}return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR'))};
const uniq=rows=>new Set(rows.map(r=>r.protocol)).size;
function buildReports(input,f,now=Date.now()){
 const profiles=new Map(input.profiles.map(p=>[p.id,p]));
 const areas=new Map(input.areas.map(a=>[a.code,a.name]));
 const historicalNames=new Map(input.rows.filter(r=>r.history_treatment).map(r=>[merge.operatorKey(r),merge.operatorLabel(r)]));
 const name=id=>!id?'Sem responsável':profiles.get(id)?.full_name||historicalNames.get(id)||'Operador não identificado';
 const actor=r=>r.history_treatment?merge.operatorKey(r):r.treated_by||r.assigned_to;
 const stockOwner=r=>merge.portfolioOwner(r)||(r.history_treatment?merge.operatorKey(r):null);
 const supervisor=id=>profiles.get(id)?.supervisor_id||'';
 const rowBy=new Map(input.rows.map(r=>[r.protocol,r]));
 const attr=r=>(!f.operadora||text(r.source?.Operadora)===f.operadora)&&(!f.critical||critical(r,now)===f.critical)&&(!f.outcome||(r.outcome||'Sem tratativa')===f.outcome);
 const owner=id=>(!f.operator||id===f.operator)&&(!f.supervisor||supervisor(id)===f.supervisor);
 // Carteira: protocolo aberto no período; atividade: data real do evento, não data da última importação.
 const base=input.rows.filter(attr),stock=base.filter(r=>owner(stockOwner(r))&&inPeriod(r.opened_at,f)),treated=base.filter(r=>r.treated_at&&owner(actor(r))&&inPeriod(r.treated_at,f));
 const opened=stock;
 const pend=stock.filter(pending),done=stock.filter(treatedRecord),sigo=stock.filter(r=>!treatedRecord(r)&&closed(r)),late=pend.filter(r=>r.deadline_at&&Date.parse(r.deadline_at)<now);
 const undated=stock.filter(r=>treatedRecord(r)&&!r.treated_at);const quality=[...treated,...undated];const proc=quality.filter(r=>r.outcome==='Procedente'),improc=quality.filter(r=>r.outcome==='Improcedente');
 const events=input.events.filter(e=>['assigned','reassigned'].includes(e.action)&&inPeriod(e.at,f)&&rowBy.has(e.protocol)&&attr(rowBy.get(e.protocol))&&owner(e.detail?.to));
 const imports=input.imports.filter(i=>inPeriod(i.imported_at,f));
 const all=[];
 const section=(id,subtitle,kpis,tables)=>all.push({id,title:titles[id],subtitle,kpis,tables});
 const table=(name,headers,rows)=>({name,headers,rows});
 const stockSummary=[['Carteira atual do recorte',stock.length],['Pendentes',pend.length],['Tratadas na carteira',done.length],['A conferir',stock.filter(review).length],['Tratativas sem data informada',undated.length],['Concluídas somente no SIGO',sigo.length],['Sem responsável',pend.filter(r=>!r.assigned_to).length],['Pendentes vencidas',late.length],['% da carteira tratada',percentage(done.length,stock.length)],['Tratativas no período (pela data de conclusão)',treated.length]];
 const stockDetail=stock.map(r=>[r.protocol,r.source?.Operadora||'—',name(stockOwner(r)),local(r.opened_at),local(r.deadline_at),critical(r,now),treatedRecord(r)?'Tratado':closed(r)?'Concluído no SIGO':review(r)?'A conferir':r.assigned_to?'Pendente distribuído':'Pendente sem responsável',r.outcome||'—',r.outcome==='Improcedente'?reasonLabel(r):'—',r.reason_code||'',reasonObservation(r)]);
 section('gerencial','Carteira atual dos protocolos abertos no período; produção pela data de tratativa. Percentual = tratados na carteira / carteira do recorte.',stockSummary,[table('Carteira por operadora',['Operadora','Protocolos'],countBy(stock,r=>r.source?.Operadora)),table('Protocolos da carteira',['Protocolo','Operadora','Operador atribuído','Abertura','Prazo','Criticidade','Situação','Resultado','Motivo da improcedência','Código do motivo','Observações'],stockDetail)]);
 const opIds=new Set([...stock.map(stockOwner),...treated.map(actor),...events.map(e=>e.detail?.to)].filter(Boolean));
 const opRows=[...opIds].map(id=>{const s=stock.filter(r=>stockOwner(r)===id),t=treated.filter(r=>actor(r)===id),e=events.filter(e=>e.detail?.to===id);return [name(id),name(supervisor(id))==='Sem responsável'?'Não informado':name(supervisor(id)),s.length,s.filter(pending).length,s.filter(treatedRecord).length,s.filter(r=>r.outcome==='Procedente').length,s.filter(r=>r.outcome==='Improcedente').length,uniq(e),t.length,t.filter(r=>r.outcome==='Procedente').length,t.filter(r=>r.outcome==='Improcedente').length,avg(t),percentage(s.filter(treatedRecord).length,s.length)]}).sort((a,b)=>b[4]-a[4]||a[0].localeCompare(b[0],'pt-BR'));
 section('produtividade','Tratativas por autor e data de conclusão; atribuições por destino do evento; carteira e supervisão atuais. Tempo médio da abertura até a tratativa, em minutos.',[['Operadores no recorte',opRows.length],['Tratativas no período',treated.length],['Protocolos atribuídos no período',uniq(events)],['Tempo médio (min)',avg(treated)]],[table('Desempenho individual',['Operador','Supervisor atual','Carteira','Pendentes','Tratadas na carteira','Procedentes na carteira','Improcedentes na carteira','Atribuídos no período','Tratados no período','Procedentes','Improcedentes','Tempo médio (min)','% carteira tratada'],opRows)]);
 const treatmentDetail=(r)=>[r.protocol,r.source?.Operadora||'—',name(actor(r)),local(r.treated_at),r.origin_login||'—',areas.get(r.area_code)||r.area_code||'—',r.observation||'—'];
 section('procedencias','Apenas tratativas procedentes no período pela data da tratativa; quando ausente, pela data de abertura histórica (sem atribuição de produtividade).',[['Procedentes',proc.length],['% das tratativas',percentage(proc.length,quality.length)]],[table('Distribuição por área',['Área','Quantidade','% das procedências'],countBy(proc,r=>areas.get(r.area_code)||r.area_code).map(([k,v])=>[k,v,percentage(v,proc.length)])),table('Tratativas procedentes',['Protocolo','Operadora','Operador','Tratado em','Login SIGO','Área','Observação'],proc.map(treatmentDetail))]);
 section('improcedencias','Tratativas improcedentes por login SIGO de abertura; históricos sem data da tratativa usam o recorte da abertura, sem atribuição de produtividade.',[['Improcedentes',improc.length],['% das tratativas',percentage(improc.length,quality.length)]],[table('Concentração por login SIGO',['Login SIGO','Quantidade','% das improcedências'],countBy(improc,r=>r.origin_login).map(([k,v])=>[k,v,percentage(v,improc.length)])),table('Justificativas registradas',['Protocolo','Operadora','Operador','Tratado em','Login SIGO','Área','Observações','Código do motivo','Motivo'],improc.map(r=>[...treatmentDetail(r).slice(0,6),reasonObservation(r),r.reason_code||'',reasonLabel(r)])),table('Improcedências por motivo',['Motivo','Quantidade','% das improcedências'],countBy(improc,r=>r.reason_code?r.reason_code+' - '+reasonLabel(r):reasonLabel(r)).map(([k,v])=>[k,v,percentage(v,improc.length)]))]);
 section('criticidade','Criticidade atual das pendências abertas no período: até 6h, 6–12h, 12–18h e acima de 18h. Vencimento considera a data limite SIGO.',[['Pendentes',pend.length],['Vencidas',late.length],['Críticas',pend.filter(r=>critical(r,now)==='Crítico').length]],[table('Pendências por nível',['Criticidade','Quantidade','Vencidas'],['Baixo','Médio','Alto','Crítico'].map(k=>[k,pend.filter(r=>critical(r,now)===k).length,late.filter(r=>critical(r,now)===k).length])),table('Detalhamento das pendências',['Protocolo','Operadora','Responsável','Prazo','Criticidade','Tempo (min)','Vencida'],pend.map(r=>[r.protocol,r.source?.Operadora||'—',name(r.assigned_to),local(r.deadline_at),critical(r,now),Math.floor(hours(r,now)*60),late.includes(r)?'Sim':'Não']))]);
 const byHour=Array.from({length:24},(_,i)=>{const h=String(i).padStart(2,'0');return [h+'h',opened.filter(r=>merge.preciseOpening(r)&&hour(r.opened_at)===h).length,treated.filter(r=>merge.preciseTreatment(r)&&hour(r.treated_at)===h).length]});
 section('horario','Soma das aberturas e tratativas por hora local (America/Sao_Paulo) dentro do período. As séries são movimentos diferentes.',[['Aberturas',opened.length],['Tratativas',treated.length]],[table('Produção por horário',['Hora','Aberturas','Tratativas'],byHour)]);
 section('distribuicao','Eventos preservados na ferramenta, incluindo redistribuições. Atribuições são eventos, protocolos distintos são contados separadamente.',[['Atribuições',events.filter(e=>e.action==='assigned').length],['Redistribuições',events.filter(e=>e.action==='reassigned').length],['Protocolos distintos movimentados',uniq(events)]],[table('Carteira atual por responsável',['Responsável','Protocolos'],countBy(stock,r=>name(stockOwner(r)))),table('Movimentações no período',['Protocolo','Data/hora','Tipo','Origem','Destino','Responsável pela ação'],events.map(e=>[e.protocol,local(e.at),e.action==='reassigned'?'Redistribuição':'Distribuição',name(e.detail?.from),name(e.detail?.to),name(e.actor)]))]);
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
function setActions(ok){if($('ra-report-print'))$('ra-report-print').disabled=!ok||$('ra-report-kind')?.value==='base';if($('ra-report-xlsx'))$('ra-report-xlsx').disabled=!ok}
function reset(){
 epoch++;request++;model=null;data=null;
 if(host){host.replaceChildren();host=null}view='period';Object.assign(viewSelections,{period:'gerencial',productivity:'produtividade',critical:'criticidade',movements:'distribuicao',quality:'procedencias',base:'base'});pagesByTable.clear();
}
function fieldOptions(id,items,label){
 const el=$(id);if(!el)return;const prior=el.value,priorLabel=el.selectedOptions?.[0]?.textContent||prior;
 el.replaceChildren(new Option(label,''));
 for(const [value,name]of items)el.append(new Option(name,value));
 if(prior&&!Array.from(el.options).some(o=>o.value===prior))el.append(new Option(priorLabel+' (sem registros na consulta)',prior));
 el.value=prior;
}
function readFilters(){return {from:$('ra-report-from').value,to:$('ra-report-to').value,operadora:$('ra-report-operadora').value,supervisor:$('ra-report-supervisor').value,operator:$('ra-report-operator').value,critical:$('ra-report-critical').value,outcome:$('ra-report-outcome').value,area:$('ra-report-kind').value==='base'?$('ra-report-area').value:''}}
function filterLabel(f){
 const val=id=>$(id)?.selectedOptions?.[0]?.textContent||'Todos';
 return 'Período: '+(f.from||'sem início')+' até '+(f.to||'sem fim')+' · Operadora: '+val('ra-report-operadora')+' · Supervisor: '+val('ra-report-supervisor')+' · Operador: '+val('ra-report-operator')+' · Criticidade: '+val('ra-report-critical')+' · Resultado: '+val('ra-report-outcome');
}
function htmlTable(t,preview=false,key=''){
 const size=20,max=Math.max(1,Math.ceil(t.rows.length/size)),page=Math.min(pagesByTable.get(key)||0,max-1);
 const rows=preview?t.rows.slice(page*size,(page+1)*size):t.rows;
 return '<div class="ra-rpt-table"><h4>'+esc(t.name)+'</h4>'+(rows.length?'<table><thead><tr>'+t.headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'<p class="ra-rpt-empty">Nenhum registro para este recorte.</p>')+(preview&&max>1?'<div class="sri-rpt-pagination"><button type="button" data-rpt-page="'+esc(key)+'" data-page="'+(page-1)+'" '+(page===0?'disabled':'')+'>Anterior</button><small>Página '+(page+1)+'/'+max+' · '+fmt(t.rows.length)+' linhas · exportação integral</small><button type="button" data-rpt-page="'+esc(key)+'" data-page="'+(page+1)+'" '+(page===max-1?'disabled':'')+'>Próxima</button></div>':'')+'</div>';
}
function chart(s){
 const supported={gerencial:0,procedencias:0,improcedencias:0,criticidade:0,horario:0,distribuicao:0};
 if(!(s.id in supported))return '';const t=s.tables[supported[s.id]],rows=t?.rows.filter(r=>typeof r[1]==='number').slice(0,s.id==='horario'?24:12)||[];if(!rows.length)return '';
 const max=Math.max(1,...rows.map(r=>r[1]));return '<div class="sri-rpt-chart"><strong>'+esc(t.name)+' · '+esc(t.headers[1])+(t.rows.length>rows.length?' · primeiras '+rows.length+' linhas':'')+'</strong>'+rows.map(r=>'<div class="sri-rpt-chart-row"><span>'+esc(r[0])+'</span><div class="sri-rpt-chart-track"><span style="width:'+Math.max(0,Math.min(100,100*r[1]/max))+'%"></span></div><b>'+esc(fmt(r[1]))+'</b></div>').join('')+'</div>';
}
function sectionHTML(s,preview=false){
 return '<section class="ra-rpt-section"><h3>'+esc(s.title)+'</h3><details class="sri-rpt-method"><summary>Metodologia e interpretação</summary><p>'+esc(s.subtitle)+'</p></details><div class="ra-rpt-kpis">'+s.kpis.map(([l,v])=>'<div><small>'+esc(l)+'</small><strong>'+esc(typeof v==='number'?fmt(v):v)+'</strong></div>').join('')+'</div>'+chart(s)+s.tables.map((t,i)=>htmlTable(t,preview,s.id+':'+i)).join('')+'</section>';
}
function exportModel(m,k){return {operation:'SAC Reanálise',title:titles[k],context:m.label||'',generated:local(m.generated),scope:m.scopeNote,sections:visibleSections(m,k)}}
function paint(){
 const isBase=$('ra-report-kind')?.value==='base';
 if($('ra-report-print'))$('ra-report-print').style.display=isBase?'none':'';
 if($('ra-report-format'))$('ra-report-format').closest('label').style.display=isBase?'none':'';
 if($('ra-report-area'))$('ra-report-area').closest('label').style.display=isBase?'':'none';
 if($('ra-report-operator'))$('ra-report-operator').closest('label').firstChild.textContent=isBase?'Auditor':'Operador';
 if(!data)return;
 const f=readFilters();if(f.from&&f.to&&f.from>f.to){model=null;setActions(false);status('A data inicial deve ser anterior ou igual à final.');$('ra-report-preview').replaceChildren();return}
 const k=$('ra-report-kind').value;
 model=k==='base'?{sections:[buildConsolidated(data,f,Date.parse(data.loadedAt))],generated:data.loadedAt,scopeNote:'Dados atuais dos protocolos abertos no período. Exportação integral em uma única aba BASE.'}:buildReports(data,f,Date.parse(data.loadedAt));model.label=filterLabel(f)+(k==='base'?' · Área: '+($('ra-report-area').selectedOptions[0]?.textContent||'Todas'):'');
 $('ra-report-preview').innerHTML='<div class="ra-rpt-summary"><strong>'+esc(titles[k])+'</strong><small>'+esc(model.label)+'</small><small>'+esc(model.scopeNote)+'</small></div>'+visibleSections(model,k).map(s=>sectionHTML(s,true)).join('');
 $('ra-report-preview').querySelectorAll('[data-rpt-page]').forEach(b=>b.onclick=()=>{pagesByTable.set(b.dataset.rptPage,Number(b.dataset.page));paint()});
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
   paged(c,'sri_ra_protocols','protocol,source,opened_at,deadline_at,assigned_to,assigned_at,treated_by,treated_at,treated_age_seconds,origin_login,outcome,area_code,observation,reason_code,last_import_id,historical,portfolio_operator_id','protocol'),
   paged(c,'sri_ra_events','id,protocol,actor,at,action,detail','id'),
   paged(c,'sri_ra_imports','id,imported_at,source_name,eligible_count,new_count,updated_count,incomplete,conflict_count','id'),
   paged(c,'sri_ra_areas','code,name','code'),
   paged(c,'profiles','id,full_name,role,supervisor_id','id')
  ]);
  if(seq!==request||session!==epoch||!host?.isConnected)return;
  const assigned=new Set([...rows.flatMap(r=>[r.assigned_to,r.treated_by,r.historical?.auditor_id]),...events.map(e=>e.detail?.to)].filter(Boolean));
  const ops=profiles.filter(p=>assigned.has(p.id)||p.role==='operator_reanalise').sort((a,b)=>a.full_name.localeCompare(b.full_name,'pt-BR'));
  const supervisors=new Set(ops.map(p=>p.supervisor_id).filter(Boolean));
  fieldOptions('ra-report-operadora',[...new Set(rows.map(r=>text(r.source?.Operadora)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(x=>[x,x]),'Todas');
  const labels=new Map(ops.map(p=>[p.id,p.full_name]));for(const r of rows.map(merge.effective))if(r.history_treatment)labels.set(merge.operatorKey(r),merge.operatorLabel(r));fieldOptions('ra-report-operator',[...labels],'Todos');
  fieldOptions('ra-report-supervisor',profiles.filter(p=>supervisors.has(p.id)).sort((a,b)=>a.full_name.localeCompare(b.full_name,'pt-BR')).map(p=>[p.id,p.full_name]),'Todos');
  fieldOptions('ra-report-area',areas.map(a=>[a.code,a.name]).sort((a,b)=>a[1].localeCompare(b[1],'pt-BR')),'Todas');
  data={rows:rows.map(merge.effective),events,imports,areas,profiles,loadedAt:new Date().toISOString()};
  paint();return !!model;
 }catch(e){if(seq===request&&session===epoch)status(String(e?.message||e));return false;}
 finally{if(seq===request&&session===epoch&&button?.isConnected)button.disabled=false}
}
async function excel(){
 if(!model)return;const kind=$('ra-report-kind').value,session=epoch;
 if(!await load()||session!==epoch||!host?.isConnected||$('ra-report-kind')?.value!==kind||!model)return;
 try{if($('ra-report-kind').value==='base'){const t=model.sections[0].tables[0];if(typeof v195MakeXlsx!=='function')throw Error('Exportador Excel indisponível.');v195MakeXlsx([['BASE',[t.headers,...t.rows]]],'SAC_REANALISE_BASE_'+today()+'.xlsx',{baseConsolidada:true});return;}window.sriReportDocument.excel(exportModel(model,$('ra-report-kind').value),'SAC_REANALISE_'+$('ra-report-kind').value+'_'+today()+'.xlsx')}catch(e){status('Erro na exportação: '+e.message)}
}
async function printPDF(){
 if(!model||$('ra-report-kind').value==='base')return;const kind=$('ra-report-kind').value,session=epoch;
 if(!await load()||session!==epoch||!host?.isConnected||$('ra-report-kind')?.value!==kind||!model)return;
 try{window.sriReportDocument.print(exportModel(model,$('ra-report-kind').value),$('ra-report-format').value==='slides')}catch(e){status(e.message)}
}
function syncVisualLibrary(){
 if(!host||!window.sriReportsV2)return;
 const groups={period:'ger',productivity:'prod',critical:'crit',movements:'mov',quality:'qual',base:'Base Consolidada'};
 const items=reportViews.flatMap(([key,,choices])=>choices.map(k=>({key:k,label:titles[k],desc:descriptions[k],group:groups[key]})));
 window.sriReportsV2.reanalise(host,items,$('ra-report-kind').value,k=>{const next=reportViews.find(x=>x[2].includes(k));if(next){viewSelections[next[0]]=k;setView(next[0])}});
}
function setView(next){
 const current=reportViews.find(x=>x[0]===next);if(!current||!host)return;
 view=next;host.dataset.reportView=next;const allowedKinds=current[2];
 const chosen=allowedKinds.includes(viewSelections[next])?viewSelections[next]:allowedKinds[0];
 $('ra-report-kind').value=chosen;host.querySelectorAll('[name="ra-report-choice"]').forEach(b=>{b.checked=b.value===chosen;});
 host.querySelectorAll('#sri-ra-report-tabs button').forEach(b=>{const active=b.dataset.reportView===next;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;});
 $('ra-report-search').value='';filterCatalog();pagesByTable.clear();paint();syncVisualLibrary();
}
function filterCatalog(){const allowed=reportViews.find(x=>x[0]===view)[2],query=norm($('ra-report-search')?.value);let count=0;for(const b of host.querySelectorAll('[name="ra-report-choice"]')){const label=b.closest('label');label.hidden=!allowed.includes(b.value)||!!query&&!norm(label.textContent).includes(query);if(!label.hidden)count++;}if($('ra-report-count'))$('ra-report-count').textContent=count+' opções';}
function mount(root){
 if(!root||host===root&&root.querySelector('#ra-report-kind'))return;
 host=root;host.innerHTML='<nav id="sri-ra-report-tabs" class="sri-common-tabs" role="tablist" aria-label="Relatórios SAC Reanálise">'+reportViews.map(([k,l])=>'<button type="button" role="tab" data-report-view="'+k+'" aria-selected="false">'+esc(l)+'</button>').join('')+'</nav><div class="ra-rpt-intro"><div><span class="go-eyebrow">SAC REANÁLISE · ACOMPANHAMENTO E RESULTADOS</span><h3>Relatórios da Reanálise</h3><p>Escolha o relatório, consulte a prévia e exporte os resultados. A fonte operacional é o Intelligence.</p></div><button id="ra-report-refresh" type="button" class="btn btn-ghost">Consultar dados atualizados</button></div>'+
 '<div class="ra-rpt-config"><section><h4>1 · Escolha o relatório</h4><div class="sri-rpt-catalog-tools"><label>Pesquisar relatório<input id="ra-report-search" type="search" placeholder="Nome ou assunto"></label><span id="ra-report-count" role="status"></span></div><div class="ra-rpt-kinds" role="radiogroup" aria-label="Tipo de relatório">'+['completo',...kinds.filter(k=>k!=='fechamento')].map(k=>'<label class="ra-rpt-kind"><input type="radio" name="ra-report-choice" value="'+k+'" '+(k==='gerencial'?'checked':'')+'><span><b>'+esc(titles[k])+'</b><small>'+esc(descriptions[k])+'</small></span></label>').join('')+'</div><input type="hidden" id="ra-report-kind" value="gerencial"></section>'+
 '<section><h4>2 · Filtros e referência dos dados</h4><div class="ra-rpt-filters"><label>Data inicial<input type="date" id="ra-report-from" value="'+today()+'"></label><label>Data final<input type="date" id="ra-report-to" value="'+today()+'"></label>'+
 '<label>Operadora<select id="ra-report-operadora"><option value="">Todas</option></select></label><label>Supervisor atual<select id="ra-report-supervisor"><option value="">Todos</option></select></label><label>Operador<select id="ra-report-operator"><option value="">Todos</option></select></label>'+
 '<label>Criticidade<select id="ra-report-critical"><option value="">Todas</option><option>Baixo</option><option>Médio</option><option>Alto</option><option>Crítico</option></select></label><label>Resultado<select id="ra-report-outcome"><option value="">Todos</option><option>Procedente</option><option>Improcedente</option><option>Sem tratativa</option></select></label>'+
 '<label style="display:none">Área responsável<select id="ra-report-area"><option value="">Todas</option></select></label><label>Formato PDF<select id="ra-report-format"><option value="a4">A4 paisagem</option><option value="slides">Executivo 16:9</option></select></label></div>'+
 '<p class="ra-rpt-note">Aberturas usam a data de abertura; tratativas e distribuições usam a data do evento. Importações usam somente o período. Carteira e supervisão representam o estado atual.</p>'+
 '<div class="ra-rpt-actions"><button type="button" id="ra-report-all" class="btn btn-ghost">Limpar período</button><button type="button" id="ra-report-print" class="btn btn-primary" disabled>Visualizar PDF</button><button type="button" id="ra-report-xlsx" class="btn btn-ghost" disabled>Exportar Excel</button></div></section></div>'+
 '<p id="ra-report-message" class="ra-rpt-note" role="status">Clique em Consultar dados atualizados.</p><div id="ra-report-preview"></div>';
 root.querySelectorAll('[name="ra-report-choice"]').forEach(b=>b.onchange=()=>{$('ra-report-kind').value=b.value;viewSelections[view]=b.value;pagesByTable.clear();paint();syncVisualLibrary()});
 root.querySelectorAll('#sri-ra-report-tabs button').forEach(b=>b.onclick=()=>setView(b.dataset.reportView));
 $('sri-ra-report-tabs').onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const bs=[...$('sri-ra-report-tabs').querySelectorAll('button')],i=bs.indexOf(document.activeElement);if(i<0)return;e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(e.key==='ArrowRight'?1:-1)+bs.length)%bs.length;bs[n].click();bs[n].focus()};$('ra-report-search').oninput=filterCatalog;
 root.querySelectorAll('.ra-rpt-filters input,.ra-rpt-filters select').forEach(el=>el.onchange=()=>{pagesByTable.clear();paint()});
 $('ra-report-all').onclick=()=>{$('ra-report-from').value=$('ra-report-to').value='';paint()};
 $('ra-report-refresh').onclick=()=>{pagesByTable.clear();load()};$('ra-report-print').onclick=printPDF;$('ra-report-xlsx').onclick=excel;setView(view);
}
window.sriRaReportsMount=mount;window.sriRaReportsReset=reset;
window.sriRaReportsCore={buildReports,buildConsolidated,treatmentDate,baseHeaders,selectSections,exportModel,visibleSections};
})();