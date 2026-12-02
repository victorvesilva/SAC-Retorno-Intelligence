/* SAC Reanálise — módulo isolado. Depende da migração sri_ra. */
(() => {
'use strict';
const fields=['Nº do Registro','Status Fechamento','Setor','Motivo','Assunto','SubAssunto','Data Abertura','Data Hora Abertura','Data Limite Conclusão','Data Conclusão','Código Usuário','Operadora','UF','Cidade Endereço'];
const extra=['Código Especialidade','Especialidade','Sub-Especialidade','CD_PROCEDIMENTO_EXAME','NM_PROCEDIMENTO','CD_PLANO','NM_PLANO','NM_PLANO_PAI','CD_PRESTADOR','NM_LOCAL','Sigla de rede'];
const allFields=[...fields,...extra];
const dates=new Set(fields.slice(6,10));
const reasons=new Set(['REANÁLISE DE SAC','REANÁLISE DE SAC NDI','REANÁLISE DE SAC PPO']);
const managers=new Set(['admin','manager','supervisor','assistant']);
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
const fmt=v=>new Intl.NumberFormat('pt-BR').format(v||0);
const dateFmt=v=>v?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
const dayKey=v=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v));
const state={client:null,profile:null,rows:[],candidates:[],areas:[],imports:[],selected:new Set(),filters:{},query:'',page:0,showAllColumns:false,period:dayKey(Date.now()),epoch:0,busy:false};
function elapsed(row,now=Date.now()){if(row.treated_at&&row.treated_age_seconds!=null)return Number(row.treated_age_seconds)/3600;return Math.max(0,(+(row.treated_at?new Date(row.treated_at):new Date(now))-+new Date(row.opened_at))/3600000)}
function critical(row,now){const h=elapsed(row,now);return h<=6?'Baixo':h<=12?'Médio':h<=18?'Alto':'Crítico'}
function critHTML(row){const level=critical(row);return '<span class="status-badge '+({Baixo:'s-green','Médio':'ra-yellow',Alto:'s-danger','Crítico':'ra-dark-red'}[level])+'">'+level+'</span>'}
function isClosed(row){return norm(row.source['Status Fechamento']).startsWith('CONCLUIDO')||!!row.source['Data Conclusão']}
function mins(row){let m=Math.floor(elapsed(row)*60);return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'min'}
function canManage(){return managers.has(state.profile?.role)}
function own(){return state.profile?.role==='operator_reanalise'}
function reportError(e){const msg=$('ra-message');if(msg)msg.textContent=String(e?.message||e);const p=$('ra-import-message');if(p)p.textContent=String(e?.message||e)}
async function rpc(name,args={}){const {data,error}=await state.client.rpc(name,args);if(error)throw Error(error.message);return data}
async function pageRows(table,order){const rows=[];for(let start=0;;start+=500){const {data,error}=await state.client.from(table).select('*').order(order,{ascending:true}).range(start,start+499);if(error)throw Error(error.message);rows.push(...data);if(data.length<500)return rows;}}
function clear(){document.querySelector('#import .upload-grid')?.classList.remove('ra-three-sources');state.epoch++;state.profile=null;state.rows=[];state.candidates=[];state.areas=[];state.imports=[];state.selected.clear();state.filters={};state.query='';state.page=0;state.showAllColumns=false;state.busy=false;for(const id of ['ra-import-panel','ra-import-history-details','ra-overview-panel','v20-reanalise','ra-modal'])$(id)?.remove();}
function style(){if($('ra-style'))return;const s=document.createElement('style');s.id='ra-style';s.textContent='.ra-yellow{background:#fff3bf;color:#805900}.ra-dark-red{background:#791b25;color:white}.ra-filter-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:10px;margin:12px 0}.ra-filter-grid .v20-field select,.ra-filter-grid .v20-field input{width:100%;min-width:0}.ra-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0}.ra-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px;margin:12px 0}.ra-kpi{background:white;border:1px solid var(--line);border-radius:12px;padding:14px;text-align:left;color:var(--ink);cursor:pointer}.ra-kpi b{display:block;font-size:23px;color:var(--navy);margin-top:6px}.ra-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.ra-fields dt{font-size:11px;color:var(--muted);margin-bottom:4px}.ra-fields dd{margin:0;overflow-wrap:anywhere}.ra-modal{width:min(900px,94vw);max-height:90vh;overflow:auto;border:1px solid var(--line);border-radius:16px;padding:22px;color:var(--ink);background:white}.ra-modal::backdrop{background:#10274999}.ra-modal textarea{min-height:110px;width:100%;box-sizing:border-box}.ra-modal select,.ra-modal input{width:100%;box-sizing:border-box}.ra-section .table-scroll{max-height:560px}.ra-section details{margin-top:12px}.ra-section select[multiple]{min-height:100px}.ra-empty{padding:16px;color:var(--muted)}.ra-section h3{margin-top:20px}';document.head.append(s)}
function renderImportFileState(){
 const input=$('ra-file'),selected=input?.files?.[0]||null,drop=$('ra-drop');
 if(drop)drop.classList.toggle('file-ok',!!selected);
 if($('ra-file-name'))$('ra-file-name').textContent=selected?selected.name:'Nenhum arquivo selecionado';
 if($('ra-remove'))$('ra-remove').disabled=!selected;
 if($('ra-import'))$('ra-import').disabled=!selected||state.busy;
}
function install(){
 style();
 if(!$('v20-reanalise')){
  const sec=document.createElement('section');
  sec.id='v20-reanalise';sec.className='tab-content fade-in v20-tab ra-section';
  sec.innerHTML='<div class="section-heading"><div><h2 id="ra-title">Distribuição SAC Reanálise</h2><p>Controle de protocolos, responsáveis, criticidade e tratativas.</p></div><span class="mini-pill">OPERAÇÃO EXCLUSIVA</span></div>'+
   '<div class="ra-intro"><p>Carteira independente do SAC Retorno. Os dados oficiais dos protocolos permanecem no SIGO.</p><button class="dist-btn" id="ra-refresh" type="button">Atualizar carteira</button></div>'+
   '<p role="status" id="ra-message" aria-live="polite"></p>'+
   '<div id="ra-dashboard"></div><section id="ra-controls" class="dist-panel"></section><section id="ra-table" class="dist-panel"></section>';
  document.querySelector('#v20-mine')?.after(sec);
  $('ra-refresh').onclick=()=>refresh().catch(reportError);
 }
 if(canManage()&&!$('ra-import-panel')){
  const grid=$('import')?.querySelector('.source-unified .upload-grid');
  if(grid){
   grid.classList.add('ra-three-sources');
   const card=document.createElement('div');card.className='source-upload ra-source-upload';card.id='ra-import-panel';
   card.innerHTML='<label class="dropzone" id="ra-drop" for="ra-file">'+
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h7l4 4v14H5V3h3"/><path d="M15 3v5h5"/><path d="M12 17V10m0 0-3 3m3-3 3 3"/></svg>'+
    '<strong>Base SAC Reanálise</strong><small id="ra-file-name">Nenhum arquivo selecionado</small><input id="ra-file" type="file" accept=".xlsx" hidden></label>'+
    '<button type="button" id="ra-remove" class="remove-file-action" disabled>Remover Reanálise</button>'+
    '<div class="ra-upload-footer"><p class="ra-upload-footnote">Importação independente dos arquivos SAC + ATIVO. Formato XLSX.</p><button class="btn btn-primary" id="ra-import" type="button" disabled>Processar Reanálise</button><p id="ra-import-message" role="status" aria-live="polite"></p></div>';
   grid.append(card);
   const history=document.createElement('details');history.id='ra-import-history-details';history.className='source-details';history.innerHTML='<summary>Histórico de importações SAC Reanálise <span class="mini-pill">Atualizações por hora</span></summary><div id="ra-import-history"></div>';
   grid.after(history);
   $('ra-file').addEventListener('change',()=>{$('ra-import-message').textContent='';renderImportFileState()});
   $('ra-remove').onclick=()=>{$('ra-file').value='';$('ra-import-message').textContent='';renderImportFileState()};
   $('ra-import').onclick=()=>importFile().catch(reportError);
   const drop=$('ra-drop');
   for(const name of ['dragenter','dragover'])drop.addEventListener(name,e=>{e.preventDefault();drop.classList.add('drag')});
   for(const name of ['dragleave','drop'])drop.addEventListener(name,e=>{e.preventDefault();drop.classList.remove('drag')});
   drop.addEventListener('drop',e=>{const file=e.dataTransfer?.files?.[0];if(!file)return;if(!/\.xlsx$/i.test(file.name)){$('ra-import-message').textContent='Selecione um arquivo XLSX.';return}const dt=new DataTransfer();dt.items.add(file);$('ra-file').files=dt.files;renderImportFileState()});
  }
 }
 if(canManage()&&!$('ra-overview-panel')){
  const p=document.createElement('section');p.id='ra-overview-panel';p.className='v20-panel ra-section';
  p.innerHTML='<div class="v20-between"><div><h3>SAC Reanálise</h3><p class="v20-muted">Indicadores da operação e distribuição independente.</p></div><button type="button" class="v20-button secondary" id="ra-overview-link">Abrir distribuição</button></div><div id="ra-overview-kpis"></div>';
  $('overview')?.append(p);$('ra-overview-link').onclick=()=>window.switchTab('v20-reanalise');
 }
}
function decodeXML(v){return String(v??'').replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g,(_,x)=>x[0]==='#'?String.fromCodePoint(x[1]==='x'?parseInt(x.slice(2),16):parseInt(x.slice(1),10)):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[x]))}
function column(s){let n=0;for(const c of s.match(/^[A-Z]+/)?.[0]||'')n=n*26+c.charCodeAt(0)-64;return n-1}
function tags(xml,tag){const re=new RegExp('<(?:[\\w.-]+:)?'+tag+'\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?'+tag+'\\s*>','g');return Array.from(xml.matchAll(re),x=>decodeXML(x[1]));}
function cellValues(row,ss){let result=[],pos=0;for(const m of row.matchAll(/<(?:[\w.-]+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[\w.-]+:)?c\s*>)/g)){const a=m[1],body=m[2]||'',ref=a.match(/\br="([^"]+)"/)?.[1],t=a.match(/\bt="([^"]+)"/)?.[1];if(ref)pos=column(ref);const v=tags(body,'v')[0]||'';result[pos++]=t==='s'?(ss[Number(v)]||''):t==='inlineStr'?tags(body,'t').join(''):v;}return result}
function excelDate(v){if(v===undefined||v===null||String(v).trim()==='')return '';const s=String(v).trim();if(/^\d+(?:\.\d+)?$/.test(s)){const n=Number(s);if(n<1||n>100000)throw Error('Data Excel inválida');return new Date(Math.round((n-25569)*86400000)).toISOString().slice(0,19).replace('T',' ')}if(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(s))return s.replace('T',' ');if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s+' 00:00:00';const m=s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}:\d{2}:\d{2}))?$/);if(m)return m[3]+'-'+m[2]+'-'+m[1]+' '+(m[4]||'00:00:00');throw Error('Formato de data não reconhecido: '+s)}
function stamp(v){if(!v)return null;const iso=v.replace(' ','T')+'-03:00';if(!Number.isFinite(Date.parse(iso)))throw Error('Data inválida');return iso;}
async function parse(file,onProgress=()=>{}){if(!/\.xlsx$/i.test(file.name)||file.size>50*1024*1024)throw Error('Selecione XLSX de até 50 MB.');if(typeof distZipRead!=='function')throw Error('Leitor Excel não disponível.');const read=await distZipRead(file),xml=await read('xl/worksheets/sheet1.xml'),shared=await read('xl/sharedStrings.xml');if(!xml)throw Error('A primeira aba não foi encontrada.');const ss=shared?Array.from(shared.matchAll(/<(?:[\w.-]+:)?si\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?si\s*>/g),m=>tags(m[1],'t').join('')):[];let header=null,n=0,eligible=0,incomplete=false,conflicts=new Set(),found=new Map();const rowRE=/<(?:[\w.-]+:)?row\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?row\s*>/g;const reasonIndices=ss.map((x,i)=>reasons.has(x.trim())?i:-1).filter(x=>x>=0);let modeIndex;
for(const m of xml.matchAll(rowRE)){n++;const raw=m[1];if(!header){header=cellValues(raw,ss).map(v=>String(v).trim());const missing=fields.filter(v=>!header.includes(v));if(missing.length)throw Error('Colunas ausentes: '+missing.join(', '));modeIndex=header.indexOf('Motivo');continue;}
if(/limite|exced|omitid/i.test(raw)&&/exporta|volume|registros|dados/i.test(raw)&&raw.length<3500){const txt=cellValues(raw,ss).join(' ');if(/exporta|omitid|excedeu/i.test(txt)&&/limite|volume|registros|dados/i.test(txt))incomplete=true;}
if(!reasonIndices.length&&!raw.includes('REANÁLISE DE SAC')){if(n%10000===0){onProgress(n);await new Promise(r=>setTimeout(r,0));}continue;}
const vals=cellValues(raw,ss);const motive=String(vals[modeIndex]||'').trim();if(!reasons.has(motive))continue;eligible++;const source={};for(const key of allFields){const v=vals[header.indexOf(key)]??'';source[key]=dates.has(key)?excelDate(v):String(v).trim();}
const id=source[fields[0]];if(!/^\d{1,40}$/.test(id)||!source['Data Hora Abertura'])throw Error('Protocolo elegível sem identificação ou abertura válida.');
const obj={protocol:id,source,opened_at:stamp(source['Data Hora Abertura']),deadline_at:stamp(source['Data Limite Conclusão'])};
const prev=found.get(id);if(prev){if(fields.some(k=>prev.source[k]!==source[k])){conflicts.add(id);found.delete(id)}}else if(!conflicts.has(id))found.set(id,obj);
if(n%10000===0){onProgress(n);await new Promise(r=>setTimeout(r,0));}
}if(!header)throw Error('Planilha vazia.');return {rows:[...found.values()],eligible,conflicts:[...conflicts],incomplete:incomplete||n>=150001||/Exported data exceeded the allowed volume/i.test(xml.slice(-5000)),total:n-1};}
async function importFile(){if(!canManage()||state.busy)return;const file=$('ra-file')?.files?.[0];if(!file)throw Error('Selecione uma extração XLSX.');const epoch=state.epoch;const b=$('ra-import'),msg=$('ra-import-message');b.disabled=true;state.busy=true;try{msg.textContent='Lendo planilha localmente…';const p=await parse(file,n=>{if(epoch===state.epoch)msg.textContent=fmt(n)+' linhas verificadas…'});if(epoch!==state.epoch)return;const summary=fmt(p.rows.length)+' protocolos elegíveis únicos; '+fmt(p.conflicts.length)+' registros com conflito excluídos da atualização.'+(p.incomplete?' Extração possivelmente incompleta: nenhum registro ausente será encerrado.':'');msg.textContent=summary;if(!p.rows.length)return;if(!confirm(summary+'\nConfirmar importação?'))return;const r=await rpc('sri_ra_import',{p_name:file.name,p_rows:p.rows,p_incomplete:p.incomplete,p_conflicts:p.conflicts.length});if(epoch!==state.epoch)return;await refresh();$('ra-file').value='';renderImportFileState();msg.textContent=summary+' Importados: '+fmt(r.new)+' novos; '+fmt(r.updated)+' atualizados.';if(p.conflicts.length)msg.textContent+=' Revisar registros: '+p.conflicts.join(', ');}finally{if(epoch===state.epoch){state.busy=false;renderImportFileState();}}}
async function refresh(){const e=state.epoch;if(!state.profile)return;const result=await Promise.all([pageRows('sri_ra_protocols','protocol'),canManage()?rpc('sri_ra_candidates'):[],pageRows('sri_ra_areas','code'),canManage()?pageRows('sri_ra_imports','id'):[]]);if(e!==state.epoch)return;[state.rows,state.candidates,state.areas,state.imports]=result;state.selected=new Set([...state.selected].filter(id=>state.rows.some(r=>r.protocol===id&&!r.treated_at&&!isClosed(r))));render();if($('ra-message'))$('ra-message').textContent='Atualizado em '+dateFmt(Date.now());}
function status(row){return row.treated_at?'Tratado':isClosed(row)?'Concluído no SIGO':row.assigned_to?'Distribuído':'Não distribuído'}
function metrics(rows){const pend=rows.filter(r=>!r.treated_at&&!isClosed(r));const tr=rows.filter(r=>r.treated_at);const proc=tr.filter(r=>r.outcome==='Procedente').length;return {total:rows.length,distributed:rows.filter(r=>r.assigned_to).length,unassigned:pend.filter(r=>!r.assigned_to).length,treated:tr.length,pending:pend.length,proc,improc:tr.length-proc,closed:rows.filter(isClosed).length,percent:rows.length?Math.round(tr.length*1000/rows.length)/10:0,avg:tr.length?Math.round(tr.reduce((a,r)=>a+elapsed(r)*60,0)/tr.length):0,late:pend.filter(r=>r.deadline_at&&Date.parse(r.deadline_at)<Date.now()).length}}
function kpis(rows){let m=metrics(rows);return '<div class="ra-kpis">'+[['Total de demandas',m.total,''],['Distribuídas',m.distributed,'Distribuído'],['Não distribuídas',m.unassigned,'Não distribuído'],['Tratadas',m.treated,'Tratado'],['Pendentes',m.pending,'Pendente'],['Taxa de tratativa',m.percent+'%',''],['Procedentes',m.proc,'Procedente'],['Improcedentes',m.improc,'Improcedente'],['Concluídas no SIGO',m.closed,'Concluído no SIGO'],['Pendentes vencidas',m.late,'Vencido'],['Tempo médio abertura → tratativa',m.avg+' min','']].map(([l,v,f])=>'<button type="button" class="ra-kpi" data-ra-kpi="'+esc(f)+'">'+esc(l)+'<b>'+esc(v)+'</b></button>').join('')+'</div>'}
function breakdown(title,rows,key){const map=new Map();for(const r of rows){const k=key(r)||'Não informado';map.set(k,(map.get(k)||0)+1)}const entries=[...map].sort((a,b)=>b[1]-a[1]);return '<details open><summary>'+esc(title)+'</summary><div class="table-scroll"><table class="v20-table"><tbody>'+entries.map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+fmt(v)+'</td></tr>').join('')+'</tbody></table></div></details>'}
function dashboard(){
 const rows=state.rows,root=$('ra-dashboard');if(!root)return;
 const pend=rows.filter(r=>!r.treated_at&&!isClosed(r)),m=metrics(rows),day=state.period;
 const opened=rows.filter(r=>dayKey(r.opened_at)===day),treated=rows.filter(r=>r.treated_at&&dayKey(r.treated_at)===day);
 const byArea=new Map(state.areas.map(x=>[x.code,x.name]));
 const local=t=>new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',hourCycle:'h23'}).format(new Date(t));
 const hourRows=Array.from({length:24},(_,h)=>{const hour=String(h).padStart(2,'0');return '<tr><td>'+hour+'h</td><td>'+fmt(opened.filter(r=>local(r.opened_at)===hour).length)+'</td><td>'+fmt(treated.filter(r=>local(r.treated_at)===hour).length)+'</td></tr>'}).join('');
 const stats=[
  ['Protocolos na carteira',m.total,'','Base consolidada'],
  ['Já distribuídos',m.distributed,'Distribuído','Atribuídos à equipe'],
  ['Sem responsável',m.unassigned,'Não distribuído','Aguardando distribuição'],
  ['Tratativas realizadas',m.treated,'Tratado',m.percent.toLocaleString('pt-BR')+'% da carteira']
 ];
 root.innerHTML='<div class="dist-kpis ra-top-kpis">'+stats.map(([label,value,filter,note])=>'<button type="button" class="dist-kpi" data-ra-kpi="'+esc(filter)+'"><span>'+esc(label)+'</span><strong>'+fmt(value)+'</strong><small class="ra-kpi-note">'+esc(note)+'</small></button>').join('')+'</div>'+
  '<details class="ra-insights" id="ra-insights"><summary>Indicadores detalhados da operação · '+fmt(m.pending)+' pendentes</summary><div class="ra-insights-grid">'+
   breakdown('Criticidade das pendências',pend,r=>critical(r))+
   breakdown('Procedências por área',rows.filter(r=>r.outcome==='Procedente'),r=>byArea.get(r.area_code))+
   breakdown('Demandas por operadora',rows,r=>r.source.Operadora)+
   '<details><summary>Produção por hora</summary><label class="v20-field">Data<input id="ra-day" type="date" value="'+esc(day)+'"></label><div class="table-scroll"><table class="v20-table"><thead><tr><th>Hora</th><th>Aberturas</th><th>Tratativas</th></tr></thead><tbody>'+hourRows+'</tbody></table></div></details>'+
   '</div></details>';
 const chart=$('ra-insights');const holder=chart?.querySelector('.ra-insights-grid');
 if(canManage()&&holder){
  const operatorRows=state.candidates.map(o=>{const ms=metrics(rows.filter(r=>r.assigned_to===o.id));return '<tr><td>'+esc(o.full_name)+'</td><td>'+fmt(ms.total)+'</td><td>'+fmt(ms.treated)+'</td><td>'+fmt(ms.pending)+'</td><td>'+fmt(ms.proc)+'</td><td>'+fmt(ms.improc)+'</td><td>'+ms.percent+'%</td></tr>'});
  holder.insertAdjacentHTML('beforeend','<details><summary>Desempenho individual por operador</summary><div class="table-scroll"><table class="v20-table"><thead><tr><th>Operador</th><th>Carteira</th><th>Tratadas</th><th>Pendentes</th><th>Proc.</th><th>Improc.</th><th>%</th></tr></thead><tbody>'+operatorRows.join('')+'</tbody></table></div></details>'+
   breakdown('Improcedências por login SIGO',rows.filter(r=>r.outcome==='Improcedente'),r=>r.origin_login));
 }
 const date=$('ra-day');if(date)date.onchange=e=>{const expanded=$('ra-insights')?.open;state.period=e.target.value;dashboard();if($('ra-insights'))$('ra-insights').open=expanded;};
 const overview=$('ra-overview-kpis');if(overview)overview.innerHTML=kpis(rows);
 for(const el of document.querySelectorAll('[data-ra-kpi]'))el.onclick=()=>{
  state.filters={};state.query='';state.filters['Situação']=el.dataset.raKpi;
  state.page=0;window.switchTab('v20-reanalise');renderControls();renderTable();
 };
}
function filterValues(key,row){if(key==='Criticidade')return critical(row);if(key==='Situação')return status(row);if(key==='Operador atribuído')return state.candidates.find(x=>x.id===row.assigned_to)?.full_name||'Não distribuído';return String(row.source[key]||'');}
function matches(r){if(state.query&&!norm(allFields.map(k=>r.source[k]).join(' ')).includes(norm(state.query)))return false;return Object.entries(state.filters).every(([k,v])=>!v||(k==='Situação'&&v==='Pendente'?(!r.treated_at&&!isClosed(r)):k==='Situação'&&v==='Vencido'?(!r.treated_at&&!isClosed(r)&&r.deadline_at&&Date.parse(r.deadline_at)<Date.now()):k==='Situação'&&v==='Distribuído'?!!r.assigned_to:k==='Situação'&&v==='Concluído no SIGO'?isClosed(r):k==='Situação'&&['Procedente','Improcedente'].includes(v)?r.outcome===v:filterValues(k,r)===v))}
function filterMarkup(key){
 const options=key==='Situação'?['Pendente','Não distribuído','Distribuído','Tratado','Concluído no SIGO','Procedente','Improcedente','Vencido']:
  Array.from(new Set(state.rows.map(r=>filterValues(key,r)).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'pt-BR'));
 if(options.length>300)return '<label class="dist-field"><span>'+esc(key)+'</span><input type="text" data-ra-key="'+esc(key)+'" value="'+esc(state.filters[key]||'')+'" placeholder="Valor exato"></label>';
 return '<label class="dist-field"><span>'+esc(key)+'</span><select data-ra-key="'+esc(key)+'"><option value="">Todos</option>'+
   options.map(v=>'<option value="'+esc(v)+'" '+(state.filters[key]===v?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
}
function filterSummary(){
 const count=Object.values(state.filters).filter(Boolean).length+(state.query?1:0);
 const target=$('ra-filter-summary');if(target)target.textContent=count?count+' filtro(s) ativo(s)':'Nenhum filtro aplicado';
}
function renderControls(){
 const root=$('ra-controls');if(!root)return;
 const quick=['Situação','Operadora','UF','Criticidade'];
 const full=[...fields,...(canManage()?extra:[]),'Criticidade','Situação',...(canManage()?['Operador atribuído']:[])];
 const additional=full.filter(x=>!quick.includes(x));
 root.innerHTML='<div class="ra-panel-heading"><div><h3>Protocolos disponíveis</h3><p>Filtre pela base de origem, selecione os registros e defina os responsáveis.</p></div>'+
  '<div class="ra-panel-actions"><button class="dist-btn" id="ra-clear" type="button">Limpar filtros</button>'+
  (canManage()?'<button class="dist-btn" id="ra-export" type="button">Exportar carteira XLSX</button>':'')+'</div></div>'+
  '<div class="ra-quick-filters"><label class="dist-field"><span>Buscar protocolo ou assunto</span><input id="ra-query" type="search" placeholder="Número, motivo, beneficiário..." value="'+esc(state.query)+'"></label>'+
  quick.map(filterMarkup).join('')+'</div>'+
  '<div class="ra-filter-actions"><details class="ra-more-filters" id="ra-more"><summary>Mostrar todos os filtros da planilha</summary>'+
  '<div class="ra-filter-grid">'+additional.map(filterMarkup).join('')+'</div></details>'+
  '<span class="ra-active-filter-count" id="ra-filter-summary">Nenhum filtro aplicado</span></div>'+
  (canManage()?'<div class="v199-entry v110-entry ra-distribution-entry"><div><strong>Distribuição de protocolos</strong>'+
   '<p>Escolha as demandas e distribua igualmente entre operadores SAC Reanálise.</p></div>'+
   '<div class="v110-entry-buttons"><span class="ra-selected-pill" id="ra-selected">0 selecionados</span>'+
   '<button class="dist-btn" id="ra-select-all" type="button">Selecionar todos filtrados</button>'+
   '<button class="dist-btn" id="ra-unselect" type="button">Desmarcar</button>'+
   '<button class="dist-btn primary" id="ra-open-distribution" type="button" disabled>Distribuição</button></div></div>'+
   '<dialog id="ra-distribution-modal" class="ra-modal" aria-labelledby="ra-dist-title">'+
   '<div class="ra-modal-heading"><div><h3 id="ra-dist-title">Distribuição SAC Reanálise</h3><p>Confirme a seleção antes de atribuir protocolos.</p></div>'+
   '<button class="dist-btn" type="button" id="ra-close-distribution">Fechar</button></div>'+
   '<div class="ra-distribution-step"><strong><span class="ra-step-number">1</span> Protocolos selecionados</strong>'+
   '<div class="ra-selected-box" id="ra-modal-selected">Nenhum protocolo selecionado</div></div>'+
   '<div class="ra-distribution-step"><strong><span class="ra-step-number">2</span> Operadores responsáveis</strong>'+
   '<label class="v20-field">Pesquisar operador<input id="ra-operator-search" type="search" placeholder="Digite o nome do operador"></label>'+
   '<label class="v20-field">Selecione um ou mais operadores<select id="ra-operators" multiple size="6">'+
   state.candidates.map(o=>'<option value="'+esc(o.id)+'">'+esc(o.full_name)+'</option>').join('')+'</select></label>'+
   '<span class="v20-muted">Segure Ctrl para selecionar vários operadores. Os protocolos serão divididos em quantidades equivalentes.</span></div>'+
   '<div class="ra-distribution-step"><strong><span class="ra-step-number">3</span> Conferência da distribuição</strong>'+
   '<label class="ra-safeguard"><input type="checkbox" id="ra-redistribute"> Permitir redistribuição de demandas já atribuídas</label></div>'+
   '<div class="ra-modal-actions"><button class="dist-btn" type="button" id="ra-cancel-distribution">Cancelar</button>'+
   '<button class="dist-btn primary" id="ra-assign" type="button">Confirmar distribuição</button></div></dialog>':'');
 $('ra-query').oninput=e=>{state.query=e.target.value;state.page=0;filterSummary();renderTable()};
 $('ra-clear').onclick=()=>{state.filters={};state.query='';state.page=0;renderControls();renderTable()};
 root.querySelectorAll('[data-ra-key]').forEach(el=>el.onchange=()=>{state.filters[el.dataset.raKey]=el.value;state.page=0;filterSummary();renderTable()});
 filterSummary();
 if(canManage()){
  $('ra-export').onclick=()=>{
   try{
    const cols=[...fields,'Operador atribuído','Criticidade','Tempo decorrido','Situação','Resultado','Área','Data tratativa'];
    const matrix=[cols,...state.rows.filter(matches).map(r=>[...fields.map(k=>r.source[k]),filterValues('Operador atribuído',r),critical(r),mins(r),status(r),r.outcome||'',r.area_code||'',dateFmt(r.treated_at)])];
    if(typeof v195MakeXlsx!=='function')throw Error('Exportador XLSX indisponível.');
    v195MakeXlsx([['REANALISE',matrix]],'SAC_REANALISE_'+dayKey(Date.now())+'.xlsx');
   }catch(err){reportError(err)}
  };
  $('ra-select-all').onclick=()=>{state.rows.filter(matches).filter(r=>!r.treated_at&&!isClosed(r)).forEach(r=>state.selected.add(r.protocol));renderTable()};
  $('ra-unselect').onclick=()=>{state.selected.clear();renderTable()};
  $('ra-open-distribution').onclick=()=>{if(!state.selected.size)return;const d=$('ra-distribution-modal');$('ra-modal-selected').textContent=fmt(state.selected.size)+' protocolos selecionados para atribuição';d.showModal()};
  $('ra-close-distribution').onclick=()=>$('ra-distribution-modal')?.close();
  $('ra-cancel-distribution').onclick=()=>$('ra-distribution-modal')?.close();
  $('ra-assign').onclick=()=>assign().catch(reportError);
  $('ra-operator-search').oninput=e=>{const term=norm(e.target.value);for(const option of $('ra-operators').options)option.hidden=!norm(option.textContent).includes(term);};
  updateSelectionUI();
 }
}
function updateSelectionUI(){
 const number=state.selected.size;
 if($('ra-selected'))$('ra-selected').textContent=fmt(number)+(number===1?' selecionado':' selecionados');
 if($('ra-open-distribution'))$('ra-open-distribution').disabled=!number||!state.candidates.length;
 if($('ra-modal-selected'))$('ra-modal-selected').textContent=fmt(number)+(number===1?' protocolo selecionado':' protocolos selecionados')+' para atribuição';
}
function sourceDisplay(row,key){
 const value=String(row.source[key]??'');
 if(!value)return '—';
 if(dates.has(key)&&/^\d{4}-\d{2}-\d{2}/.test(value)){
  return value.slice(8,10)+'/'+value.slice(5,7)+'/'+value.slice(0,4)+(value.length>10?' '+value.slice(11,16):'');
 }
 return value;
}
function renderTable(){
 const root=$('ra-table');if(!root)return;
 const rr=state.rows.filter(matches).sort((a,b)=>Number(!!a.treated_at)-Number(!!b.treated_at)||+new Date(a.opened_at)-+new Date(b.opened_at));
 const max=Math.max(0,Math.ceil(rr.length/50)-1);
 state.page=Math.max(0,Math.min(max,state.page));
 const visible=rr.slice(state.page*50,state.page*50+50),mg=canManage(),full=state.showAllColumns;
 const compact=['Nº do Registro','Operadora','Motivo','Assunto','Data Hora Abertura','Data Limite Conclusão'];
 const columns=full?fields:compact;
 const selectable=visible.filter(r=>!r.treated_at&&!isClosed(r));
 root.innerHTML='<div class="ra-table-heading"><div><strong>Carteira operacional</strong><span>'+fmt(rr.length)+' registros conforme os filtros • detalhes completos disponíveis em Consultar/Tratar</span></div>'+
  '<button type="button" class="dist-btn" id="ra-columns-toggle" aria-pressed="'+full+'">'+(full?'Mostrar colunas essenciais':'Mostrar todas as colunas')+'</button></div>'+
  (rr.length?'<div class="ra-table-wrap" role="region" aria-label="Tabela de protocolos SAC Reanálise" tabindex="0">'+
   '<table class="v20-table"><thead><tr>'+
   (mg?'<th><input type="checkbox" id="ra-check-page" aria-label="Selecionar todos os protocolos da página"></th>':'')+
   columns.map(x=>'<th>'+esc(x)+'</th>').join('')+
   (mg?'<th>Operador</th>':'')+
   '<th>Criticidade</th>'+
   (full?'<th>Tempo</th>':'')+
   '<th>Situação</th>'+
   (full?'<th>Resultado</th>':'')+
   '<th>Ação</th></tr></thead><tbody>'+
   visible.map(r=>'<tr>'+
    (mg?'<td><input type="checkbox" aria-label="Selecionar '+esc(r.protocol)+'" data-ra-select="'+esc(r.protocol)+'" '+(state.selected.has(r.protocol)?'checked':'')+' '+(r.treated_at||isClosed(r)?'disabled':'')+'></td>':'')+
    columns.map(key=>{
      const val=sourceDisplay(r,key);
      if(key==='Nº do Registro')return '<td class="ra-protocol">'+esc(val)+'</td>';
      if(key==='Assunto'&&!full)return '<td class="ra-subject">'+esc(val)+'<small>'+esc(sourceDisplay(r,'SubAssunto'))+'</small></td>';
      return '<td title="'+esc(val)+'">'+esc(val)+'</td>';
    }).join('')+
    (mg?'<td>'+esc(filterValues('Operador atribuído',r))+'</td>':'')+
    '<td>'+critHTML(r)+(full?'':'<small style="display:block;margin-top:4px;color:#7a90aa">'+esc(mins(r))+'</small>')+'</td>'+
    (full?'<td>'+esc(mins(r))+'</td>':'')+
    '<td>'+esc(status(r))+'</td>'+
    (full?'<td>'+esc(r.outcome||'—')+'</td>':'')+
    '<td><button type="button" class="dist-btn '+(own()&&!r.treated_at&&!isClosed(r)?'primary':'')+'" data-ra-open="'+esc(r.protocol)+'">'+(own()&&!r.treated_at&&!isClosed(r)?'Tratar':'Consultar')+'</button></td></tr>').join('')+
   '</tbody></table></div>':
   '<div class="ra-empty-state"><strong>Nenhum protocolo encontrado</strong>Revise os filtros ou importe uma extração SAC Reanálise para iniciar.</div>')+
  '<div class="ra-table-footer"><span>Exibindo '+(rr.length?fmt(state.page*50+1)+'–'+fmt(Math.min(rr.length,(state.page+1)*50)):'0')+' de '+fmt(rr.length)+' protocolos</span>'+
  '<div class="ra-pagination"><button type="button" class="dist-btn" id="ra-prev" '+(!state.page?'disabled':'')+'>Anterior</button><span>Página '+(state.page+1)+' de '+(max+1)+'</span>'+
  '<button type="button" class="dist-btn" id="ra-next" '+(state.page>=max?'disabled':'')+'>Próxima</button></div></div>';
 $('ra-columns-toggle').onclick=()=>{state.showAllColumns=!state.showAllColumns;renderTable()};
 root.querySelectorAll('[data-ra-select]').forEach(el=>el.onchange=()=>{
  if(el.checked)state.selected.add(el.dataset.raSelect);else state.selected.delete(el.dataset.raSelect);
  updateSelectionUI();
  const all=$('ra-check-page');
  if(all){all.checked=selectable.length>0&&selectable.every(r=>state.selected.has(r.protocol));all.indeterminate=selectable.some(r=>state.selected.has(r.protocol))&&!all.checked;}
 });
 const checkPage=$('ra-check-page');
 if(checkPage){
  checkPage.checked=selectable.length>0&&selectable.every(r=>state.selected.has(r.protocol));
  checkPage.indeterminate=selectable.some(r=>state.selected.has(r.protocol))&&!checkPage.checked;
  checkPage.onchange=()=>{selectable.forEach(r=>checkPage.checked?state.selected.add(r.protocol):state.selected.delete(r.protocol));renderTable()};
 }
 root.querySelectorAll('[data-ra-open]').forEach(el=>el.onclick=()=>openModal(el.dataset.raOpen));
 $('ra-prev').onclick=()=>{state.page--;renderTable()};
 $('ra-next').onclick=()=>{state.page++;renderTable()};
 updateSelectionUI();
}
async function assign(){const ids=[...state.selected],ops=[...$('ra-operators').selectedOptions].map(o=>o.value);if(!ids.length||!ops.length)throw Error('Selecione protocolos e operadores.');if(!confirm('Distribuir '+ids.length+' protocolos igualmente entre '+ops.length+' operador(es)?'))return;const b=$('ra-assign'),e=state.epoch;b.disabled=true;try{const n=await rpc('sri_ra_assign',{p_protocols:ids,p_users:ops,p_redistribute:$('ra-redistribute').checked});if(e!==state.epoch)return;state.selected.clear();await refresh();$('ra-message').textContent=fmt(n)+' protocolos distribuídos.';}finally{if(b.isConnected)b.disabled=false;}}
function openModal(id){const row=state.rows.find(r=>r.protocol===id);if(!row)return;$('ra-modal')?.remove();const d=document.createElement('dialog');d.className='ra-modal';d.id='ra-modal';const editable=own()&&!row.treated_at&&!isClosed(row);d.innerHTML='<div class="v20-between"><h2>Tratativa SAC Reanálise · '+esc(row.protocol)+'</h2><button type="button" class="v20-button secondary" id="ra-close">Fechar</button></div><p>'+critHTML(row)+' · '+mins(row)+'</p><dl class="ra-fields">'+fields.map(k=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(row.source[k]||'—')+'</dd></div>').join('')+'</dl><hr>'+(editable?'<form id="ra-form"><label class="v20-field">LOGIN SIGO QUE FEZ ABERTURA SAC REANÁLISE<input id="ra-login" required maxlength="100"></label><label class="v20-field">STATUS<select id="ra-outcome" required><option value="">Selecione</option><option>Procedente</option><option>Improcedente</option></select></label><div id="ra-condition"></div><p id="ra-form-msg" role="status"></p><button class="v20-button" type="submit">Concluir tratativa</button></form>':'<p><b>Resultado:</b> '+esc(row.outcome||'Ainda não tratado')+'</p><p><b>Login de abertura:</b> '+esc(row.origin_login||'—')+'</p><p><b>Área:</b> '+esc(state.areas.find(a=>a.code===row.area_code)?.name||'—')+'</p><p><b>Observação:</b> '+esc(row.observation||'—')+'</p><p><b>Tratado em:</b> '+esc(dateFmt(row.treated_at))+'</p>')+'<details><summary>Histórico de movimentações</summary><div id="ra-event-list">Carregando…</div></details>';
document.body.append(d);d.showModal();$('ra-close').onclick=()=>d.close();d.addEventListener('close',()=>d.remove());const epoch=state.epoch;state.client.from('sri_ra_events').select('at,action,detail').eq('protocol',id).order('at').then(({data,error})=>{if(epoch!==state.epoch||!d.isConnected)return;$('ra-event-list').innerHTML=error?esc(error.message):(data||[]).map(x=>'<p>'+esc(dateFmt(x.at))+' · '+esc(({assigned:'Distribuição',reassigned:'Redistribuição',treated:'Tratativa'}[x.action]||x.action))+' '+esc(x.detail?.outcome||'')+'</p>').join('')||'Sem movimentações';});
if(!editable)return;$('ra-outcome').onchange=e=>{const root=$('ra-condition');root.innerHTML=e.target.value==='Procedente'?'<label class="v20-field">Buscar área<input id="ra-area-search" placeholder="Nome ou código"></label><label class="v20-field">Área responsável<select id="ra-area" required></select></label>':e.target.value==='Improcedente'?'<label class="v20-field">Observação<textarea id="ra-observation" required maxlength="4000"></textarea></label><small id="ra-count">0 / 4000</small>':'';if($('ra-area')){const fill=()=>{const v=$('ra-area').value,q=norm($('ra-area-search').value);$('ra-area').innerHTML='<option value="">Selecione</option>'+state.areas.filter(a=>norm(a.name+' '+a.code).includes(q)||a.code===v).map(a=>'<option value="'+esc(a.code)+'" '+(v===a.code?'selected':'')+'>'+esc(a.name+' - '+a.code)+'</option>').join('')};$('ra-area-search').oninput=fill;fill();}if($('ra-observation'))$('ra-observation').oninput=()=>{$('ra-count').textContent=$('ra-observation').value.length+' / 4000'};};
$('ra-form').onsubmit=async e=>{e.preventDefault();const btn=e.target.querySelector('button[type=submit]');btn.disabled=true;try{await rpc('sri_ra_treat',{p_protocol:id,p_login:$('ra-login').value,p_outcome:$('ra-outcome').value,p_area:$('ra-area')?.value||null,p_observation:$('ra-observation')?.value||null});if(epoch!==state.epoch)return;d.close();await refresh();$('ra-message').textContent='Tratativa registrada no Intelligence. O SIGO não foi alterado.';}catch(err){if(d.isConnected)$('ra-form-msg').textContent=err.message;}finally{btn.disabled=false;}};}
function importHistory(){const root=$('ra-import-history');if(!root)return;const last=state.imports.at(-1),over=last&&Date.now()-Date.parse(last.imported_at)>3600000;root.innerHTML='<p>Última atualização: <b>'+esc(last?dateFmt(last.imported_at):'Nenhuma')+'</b> · '+(over?'Atualização atrasada':last?'Próxima prevista: '+esc(dateFmt(Date.parse(last.imported_at)+3600000)):'Aguardando extração')+'</p><details><summary>Histórico de importações</summary><div class="table-scroll"><table class="v20-table"><thead><tr><th>Horário</th><th>Arquivo</th><th>Novos</th><th>Atualizados</th><th>Aviso</th></tr></thead><tbody>'+state.imports.slice(-30).reverse().map(i=>'<tr><td>'+esc(dateFmt(i.imported_at))+'</td><td>'+esc(i.source_name)+'</td><td>'+fmt(i.new_count)+'</td><td>'+fmt(i.updated_count)+'</td><td>'+esc(i.incomplete?'Extração parcial':'')+' '+fmt(i.conflict_count)+' conflitos</td></tr>').join('')+'</tbody></table></div></details>';}
function render(){if($('ra-title'))$('ra-title').textContent=own()?'Minha carteira — SAC Reanálise':'Distribuição SAC Reanálise';dashboard();renderControls();renderTable();importHistory();}
window.sriReanaliseReset=clear;
window.sriReanaliseAfterAuth=async()=>{clear();const epoch=state.epoch;const c=await window.sriGetSupabaseClient();const {data,error}=await c.auth.getUser();if(error||!data.user||epoch!==state.epoch)return;const p=await c.from('profiles').select('id,role').eq('id',data.user.id).single();if(p.error||epoch!==state.epoch)return;if(!managers.has(p.data.role)&&p.data.role!=='operator_reanalise')return;state.client=c;state.profile=p.data;install();try{await refresh()}catch(err){reportError(err)}if(own())window.switchTab('v20-reanalise');};
setInterval(()=>{if(!state.profile||document.hidden)return;const active=$('v20-reanalise')?.classList.contains('active');if(active){const detailed=$('ra-insights')?.open;renderTable();dashboard();if($('ra-insights'))$('ra-insights').open=!!detailed;}importHistory();},60000);
window.sriReanaliseCore={critical,excelDate,cellValues,parse};
})();
