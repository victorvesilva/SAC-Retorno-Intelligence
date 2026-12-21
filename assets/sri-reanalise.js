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
const dayKey=v=>v==null||!Number.isFinite(new Date(v).getTime())?'':new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v));
const state={client:null,profile:null,rows:[],candidates:[],areas:[],imports:[],selected:new Set(),filters:{},query:'',page:0,showAllColumns:false,period:dayKey(Date.now()),operatorPeriod:dayKey(Date.now()),performancePeriod:dayKey(Date.now()),epoch:0,busy:false,assigning:false,chartDrill:null,refreshing:false,lastUpdated:null};
const historyMerge=window.sriRaHistoryMerge;
const isTreated=historyMerge.treated,needsReview=historyMerge.review,isPending=historyMerge.pending;
function elapsed(row,now=Date.now()){if(!row.opened_at||!historyMerge.durationKnown(row)||!historyMerge.preciseOpening(row)&&!isTreated(row))return NaN;if(row.treated_at&&row.treated_age_seconds!=null)return Number(row.treated_age_seconds)/3600;return Math.max(0,(+(row.treated_at?new Date(row.treated_at):new Date(now))-+new Date(row.opened_at))/3600000)}
function critical(row,now){const h=elapsed(row,now);return !Number.isFinite(h)?'Não informado':h<=6?'Baixo':h<=12?'Médio':h<=18?'Alto':'Crítico'}
function critHTML(row){const level=critical(row);return '<span class="status-badge '+({Baixo:'s-green','Médio':'ra-yellow',Alto:'s-danger','Crítico':'ra-dark-red'}[level])+'">'+level+'</span>'}
function isClosed(row){return norm(row.source['Status Fechamento']).startsWith('CONCLUIDO')||!!row.source['Data Conclusão']}
function mins(row){const h=elapsed(row);if(!Number.isFinite(h))return '—';let m=Math.floor(h*60);return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'min'}
function canManage(){return managers.has(state.profile?.role)}
function own(){return state.profile?.role==='operator_reanalise'}
function reportError(e){const msg=$('ra-message');if(msg)msg.textContent=String(e?.message||e);const p=$('ra-import-message');if(p)p.textContent=String(e?.message||e)}
async function rpc(name,args={}){const {data,error}=await state.client.rpc(name,args);if(error)throw Error(error.message);return data}
async function pageRows(table,order){const rows=[];for(let start=0;;start+=500){let query=state.client.from(table).select('*');if(table==='sri_ra_imports')query=query.is('archived_at',null);if(table==='sri_ra_protocols'&&own())query=query.eq('portfolio_operator_id',state.profile.id);const {data,error}=await query.order(order,{ascending:true}).range(start,start+499);if(error)throw Error(error.message);rows.push(...data);if(data.length<500)return rows;}}
function clear(){raCohort.type='opened';raCohort.day='';qfReset();historyReset();window.sriRaReportsReset?.();document.querySelector('#import .upload-grid')?.classList.remove('ra-three-sources');state.epoch++;state.profile=null;state.rows=[];state.candidates=[];state.areas=[];state.imports=[];state.selected.clear();state.filters={};state.query='';state.page=0;state.showAllColumns=false;state.chartDrill=null;state.operatorPeriod=dayKey(Date.now());state.performancePeriod=dayKey(Date.now());state.busy=false;state.assigning=false;state.refreshing=false;state.lastUpdated=null;window.sriOverviewSetReanaliseSummary?.(null);for(const id of ['ra-import-panel','ra-import-history-details','ra-overview-panel','v20-reanalise','ra-modal','ra-import-summary'])$(id)?.remove();window.sriImportCenter?.resetSession();window.sriRefreshImportTicker?.();window.dispatchEvent?.(new CustomEvent('sri:shared-ra-update'));}
function style(){if($('ra-style'))return;const s=document.createElement('style');s.id='ra-style';s.textContent='.ra-yellow{background:#fff3bf;color:#805900}.ra-dark-red{background:#791b25;color:white}.ra-filter-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:10px;margin:12px 0}.ra-filter-grid .v20-field select,.ra-filter-grid .v20-field input{width:100%;min-width:0}.ra-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0}.ra-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px;margin:12px 0}.ra-kpi{background:white;border:1px solid var(--line);border-radius:12px;padding:14px;text-align:left;color:var(--ink);cursor:pointer}.ra-kpi b{display:block;font-size:23px;color:var(--navy);margin-top:6px}.ra-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.ra-fields dt{font-size:11px;color:var(--muted);margin-bottom:4px}.ra-fields dd{margin:0;overflow-wrap:anywhere}.ra-modal{width:min(900px,94vw);max-height:90vh;overflow:auto;border:1px solid var(--line);border-radius:16px;padding:22px;color:var(--ink);background:white}.ra-modal::backdrop{background:#10274999}.ra-modal textarea{min-height:110px;width:100%;box-sizing:border-box}.ra-modal select,.ra-modal input{width:100%;box-sizing:border-box}.ra-section .table-scroll{max-height:560px}.ra-section details{margin-top:12px}.ra-section select[multiple]{min-height:100px}.ra-empty{padding:16px;color:var(--muted)}.ra-section h3{margin-top:20px}';document.head.append(s)}
window.sriRaImportHistory=()=>canManage()?state.imports.map(({id,imported_at,source_name,new_count,updated_count,conflict_count,incomplete})=>({id,imported_at,source_name,new_count,updated_count,conflict_count,incomplete})):null;
function renderImportFileState(){
 const input=$('ra-file'),selected=input?.files?.[0]||null,drop=$('ra-drop');
 const valid=!!selected&&/\.(csv|xlsx)$/i.test(selected.name)&&selected.size>0&&selected.size<=50*1024*1024;
 if(drop)drop.classList.toggle('file-ok',valid);
 if($('ra-file-name'))$('ra-file-name').textContent=selected?selected.name:'Nenhum arquivo selecionado';
 if($('ra-remove'))$('ra-remove').disabled=!selected||state.busy;
 if($('ra-import'))$('ra-import').disabled=!valid||state.busy;
 if(selected&&!valid&&$('ra-import-message'))$('ra-import-message').textContent='Selecione um arquivo CSV ou XLSX válido de até 50 MB.';
}
function install(){
 style();
 if(!$('v20-reanalise')){
  const sec=document.createElement('section');
  sec.id='v20-reanalise';sec.className='tab-content fade-in v20-tab ra-section'+(own()?' ra-operator':'');
  sec.innerHTML='<div class="section-heading"><div><h2 id="ra-title">Distribuição SAC Reanálise</h2><p>'+(own()?'Acompanhe suas demandas, prioridades e tratativas.':'Controle de protocolos, responsáveis, criticidade e tratativas.')+'</p></div><span class="mini-pill">OPERAÇÃO EXCLUSIVA</span></div>'+
   (own()?'':'<div class="ra-intro"><p>Carteira independente do SAC Retorno. Os dados oficiais dos protocolos permanecem no SIGO.</p><button class="dist-btn" id="ra-refresh" type="button">Atualizar carteira</button></div>')+
   '<p role="status" id="ra-message" aria-live="polite"></p>'+
   '<div id="ra-dashboard"></div><section id="ra-controls" class="dist-panel"></section><section id="ra-table" class="dist-panel"></section>';
  document.querySelector('#v20-mine')?.after(sec);
  if($('ra-refresh'))$('ra-refresh').onclick=()=>manualRefresh();
 }
 if(canManage()&&!$('ra-import-panel')){
  const grid=$('import')?.querySelector('.source-unified .upload-grid');
  if(grid){
   grid.classList.add('ra-three-sources');
   const card=document.createElement('div');card.className='source-upload ra-source-upload';card.id='ra-import-panel';
   card.innerHTML='<label class="dropzone" id="ra-drop" for="ra-file">'+
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h7l4 4v14H5V3h3"/><path d="M15 3v5h5"/><path d="M12 17V10m0 0-3 3m3-3 3 3"/></svg>'+
    '<strong>Base SAC Reanálise</strong><small id="ra-file-name">Nenhum arquivo selecionado</small><input id="ra-file" type="file" accept=".csv,.xlsx" hidden></label>'+
    '<button type="button" id="ra-remove" class="remove-file-action" disabled>Remover Reanálise</button>'+
    '<div class="ra-upload-footer"><p class="ra-upload-footnote">Extração XLSX ou CSV bruta do SIGO, ou XLSX estruturado. Até 50 MB.</p><button class="btn btn-primary" id="ra-import" type="button" disabled>Processar Reanálise</button><p id="ra-import-message" role="status" aria-live="polite"></p></div>';
   grid.append(card);
   const history=document.createElement('details');history.id='ra-import-history-details';history.className='source-details';history.innerHTML='<summary>Histórico de importações SAC Reanálise <span class="mini-pill">Atualizações por hora</span></summary><div id="ra-import-history"></div>';
   grid.after(history);
   $('ra-file').addEventListener('change',()=>{$('ra-import-message').textContent='';renderImportFileState()});
   $('ra-remove').onclick=()=>{$('ra-file').value='';$('ra-import-message').textContent='';renderImportFileState()};
   $('ra-import').onclick=()=>importFile().catch(reportError);
   const drop=$('ra-drop');
   for(const name of ['dragenter','dragover'])drop.addEventListener(name,e=>{e.preventDefault();drop.classList.add('drag')});
   for(const name of ['dragleave','drop'])drop.addEventListener(name,e=>{e.preventDefault();drop.classList.remove('drag')});
   drop.addEventListener('drop',e=>{if(state.busy||window.sriImportCenter?.isBusy())return;const file=e.dataTransfer?.files?.[0];if(!file)return;if(!/\.(csv|xlsx)$/i.test(file.name)||!file.size||file.size>50*1024*1024){$('ra-import-message').textContent='Selecione um arquivo CSV ou XLSX válido de até 50 MB.';return}const dt=new DataTransfer();dt.items.add(file);$('ra-file').files=dt.files;renderImportFileState()});
  }
 }
 if(canManage()&&!$('ra-overview-panel')){
  window.sriOverviewEnsureTabs?.();
  const p=document.createElement('section');p.id='ra-overview-panel';p.className='v20-panel ra-section';
  p.innerHTML='<div class="v20-between"><div><h3>Indicadores detalhados da operação</h3><p class="v20-muted">Selecione um indicador ou um gráfico para consultar os protocolos correspondentes.</p></div><button type="button" class="v20-button secondary" id="ra-overview-link">Abrir distribuição</button></div><div id="ra-overview-kpis"></div><div id="ra-overview-charts"></div>';
  const target=$('sri-overview-ra-slot')||$('overview');target?.append(p);
  $('ra-overview-link').onclick=()=>window.switchTab('v20-reanalise');
 }
}
function decodeXML(v){return String(v??'').replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g,(_,x)=>x[0]==='#'?String.fromCodePoint(x[1]==='x'?parseInt(x.slice(2),16):parseInt(x.slice(1),10)):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[x]))}
function column(s){let n=0;for(const c of s.match(/^[A-Z]+/)?.[0]||'')n=n*26+c.charCodeAt(0)-64;return n-1}
function tags(xml,tag){const re=new RegExp('<(?:[\\w.-]+:)?'+tag+'\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?'+tag+'\\s*>','g');return Array.from(xml.matchAll(re),x=>decodeXML(x[1]));}
function cellValues(row,ss){let result=[],pos=0;for(const m of row.matchAll(/<(?:[\w.-]+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[\w.-]+:)?c\s*>)/g)){const a=m[1],body=m[2]||'',ref=a.match(/\br="([^"]+)"/)?.[1],t=a.match(/\bt="([^"]+)"/)?.[1];if(ref)pos=column(ref);const v=tags(body,'v')[0]||'';result[pos++]=t==='s'?(ss[Number(v)]||''):t==='inlineStr'?tags(body,'t').join(''):v;}return result}
function excelDate(v){if(v===undefined||v===null||String(v).trim()==='')return '';const s=String(v).trim();if(/^\d+(?:\.\d+)?$/.test(s)){const n=Number(s);if(n<1||n>100000)throw Error('Data Excel inválida');return new Date(Math.round((n-25569)*86400000)).toISOString().slice(0,19).replace('T',' ')}if(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(s))return s.replace('T',' ');if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s+' 00:00:00';const m=s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}:\d{2}:\d{2}))?$/);if(m)return m[3]+'-'+m[2]+'-'+m[1]+' '+(m[4]||'00:00:00');throw Error('Formato de data não reconhecido: '+s)}
function stamp(v){if(!v)return null;const iso=v.replace(' ','T')+'-03:00';if(!Number.isFinite(Date.parse(iso)))throw Error('Data inválida');return iso;}
async function parseXlsx(file,onProgress=()=>{}){if(!/\.xlsx$/i.test(file.name)||file.size>50*1024*1024)throw Error('Selecione XLSX de até 50 MB.');if(typeof distZipRead!=='function')throw Error('Leitor Excel não disponível.');let read=await distZipRead(file);const xml=await read('xl/worksheets/sheet1.xml');let shared=await read('xl/sharedStrings.xml');const book=await read('xl/workbook.xml')||'';read=null;if(!xml)throw Error('A primeira aba não foi encontrada.');const ss=shared?Array.from(shared.matchAll(/<(?:[\w.-]+:)?si\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?si\s*>/g),m=>tags(m[1],'t').join('')):[];shared=null;let header=null,n=0,eligible=0,incomplete=false,conflicts=new Set(),found=new Map();const rowRE=/<(?:[\w.-]+:)?row\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?row\s*>/g;const hasSharedReason=ss.some(x=>reasons.has(x.trim()));let modeIndex;
 // SIGO exports can have a title row and a leading blank column. Detect the actual raw header before legacy XLSX validation.
 for(const m of xml.matchAll(rowRE)){
  const values=cellValues(m[1],ss);
  if(values.some(v=>String(v||'').trim().toUpperCase()==='NU_REGISTRO')&&values.some(v=>String(v||'').trim().toUpperCase()==='DS_MOTIVO')){
   const converter=await loadDailyCsv();
   if(!converter.isRawHeader(values))throw Error('Cabeçalhos obrigatórios ausentes na extração XLSX do SIGO.');
   function* rawRows(){let line=0;for(const row of xml.matchAll(rowRE)){line++;yield {line,values:cellValues(row[1],ss)};}}
   return converter.parseXlsxRows(rawRows(),file.name,onProgress,{date1904:/date1904="(?:1|true)"/i.test(book)});
  }
  if(fields.every(key=>values.includes(key)))break;
 }

for(const m of xml.matchAll(rowRE)){n++;const raw=m[1];if(!header){header=cellValues(raw,ss).map(v=>String(v).trim());const missing=fields.filter(v=>!header.includes(v));if(missing.length)throw Error('Colunas ausentes: '+missing.join(', '));modeIndex=header.indexOf('Motivo');continue;}
if(/limite|exced|omitid/i.test(raw)&&/exporta|volume|registros|dados/i.test(raw)&&raw.length<3500){const txt=cellValues(raw,ss).join(' ');if(/exporta|omitid|excedeu/i.test(txt)&&/limite|volume|registros|dados/i.test(txt))incomplete=true;}
if(!hasSharedReason&&!raw.includes('REANÁLISE DE SAC')){if(n%10000===0){onProgress(n);await new Promise(r=>setTimeout(r,0));}continue;}
const vals=cellValues(raw,ss);const motive=String(vals[modeIndex]||'').trim();if(!reasons.has(motive))continue;eligible++;const source={};for(const key of allFields){const v=vals[header.indexOf(key)]??'';source[key]=dates.has(key)?excelDate(v):String(v).trim();}
const id=source[fields[0]];if(!/^\d{1,40}$/.test(id)||!source['Data Hora Abertura'])throw Error('Protocolo elegível sem identificação ou abertura válida.');
const obj={protocol:id,source,opened_at:stamp(source['Data Hora Abertura']),deadline_at:stamp(source['Data Limite Conclusão'])};
const prev=found.get(id);if(prev){if(fields.some(k=>prev.source[k]!==source[k])){conflicts.add(id);found.delete(id)}}else if(!conflicts.has(id))found.set(id,obj);
if(n%10000===0){onProgress(n);await new Promise(r=>setTimeout(r,0));}
}if(!header)throw Error('Planilha vazia.');return {rows:[...found.values()],eligible,conflicts:[...conflicts],incomplete:incomplete||n>=150001||/Exported data exceeded the allowed volume/i.test(xml.slice(-5000)),total:n-1};}

// O leitor do XLSX permanece inalterado. A nova extração usa o mesmo contrato de origem.
let dailyCsvLoad=null;
async function loadDailyCsv(){
 if(window.sriRaDailyCsv)return window.sriRaDailyCsv;
 if(!dailyCsvLoad)dailyCsvLoad=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='/assets/sri-ra-daily-csv.js?v=20261217-raw-xlsx-r2';
  script.onload=()=>{if(window.sriRaDailyCsv)resolve(window.sriRaDailyCsv);else reject(Error('Conversor do CSV indisponível.'));};
  script.onerror=()=>{script.remove();reject(Error('Não foi possível carregar o conversor CSV. Atualize a página.'));};
  document.head.append(script);
 }).catch(error=>{dailyCsvLoad=null;throw error;});
 return dailyCsvLoad;
}
async function parse(file,onProgress=()=>{}){
 if(/\.csv$/i.test(file.name)){const converter=await loadDailyCsv();return converter.parse(file,onProgress);}
 return parseXlsx(file,onProgress);
}

/* Conferência pós-importação — somente dados da rodada confirmada, sem alterar a RPC. */
function raImportSummary(data){
 if(!canManage())return;
 $('ra-import-summary')?.remove();
 const number=v=>Number.isSafeInteger(v)&&v>=0?fmt(v):'Não informado';
 const imported=Number.isSafeInteger(data.newCount)&&Number.isSafeInteger(data.updatedCount)?data.newCount+data.updatedCount:null;
 const warnings=[];
 const conversion=data.conversion;const conversionText=conversion?window.sriRaDailyCsv.describe(conversion):'';
 if(conversion?.ambiguous||conversion?.invalid||conversion?.noSector||conversion?.noDeadline||conversion?.statusUncertain||conversion?.dayMismatch)warnings.push('Confira as ressalvas da conversão automática.');
 if(data.conflicts.length)warnings.push(fmt(data.conflicts.length)+' protocolo(s) com conflito de origem foram excluídos da atualização.');
 if(data.incomplete)warnings.push('Extração possivelmente incompleta: registros ausentes não serão encerrados automaticamente.');
 if(imported===null)warnings.push('O retorno do servidor não informou todos os quantitativos de gravação.');
 else if(imported!==data.unique)warnings.push('O total informado pelo servidor difere dos protocolos elegíveis únicos; confira o histórico.');
 if(data.refreshFailed)warnings.push('Importação gravada, mas não foi possível atualizar a carteira na tela. Atualize a carteira antes de distribuir.');
 const at=dateFmt(data.at);
 const cards=[[conversion?.format==='CSV bruto'?'Linhas do CSV':'Linhas da planilha',data.total,'Linhas lidas após o cabeçalho'],['Protocolos elegíveis',data.unique,'Únicos, sem conflitos de origem'],['Novos protocolos',data.newCount,'Incluídos nesta importação'],['Protocolos atualizados',data.updatedCount,'Já existentes na base']];
 const checks=[['Linhas com motivos elegíveis',data.eligible],['Linhas fora dos motivos elegíveis',Math.max(0,data.total-data.eligible)],['Protocolos com conflito de informações',data.conflicts.length],['Protocolos gravados (novos + atualizados)',imported]];
 if(conversion)checks.push(['Repetições idênticas ignoradas',conversion.duplicates],['Linhas retidas por dados inválidos',conversion.invalid],['Assunto de Reanálise com motivo divergente',conversion.ambiguous]);
 const extraction=data.incomplete?'Possivelmente incompleta':'Sem indícios de incompletude';
 const dialog=document.createElement('dialog');dialog.id='ra-import-summary';dialog.className='v58-dialog';dialog.setAttribute('aria-labelledby','ra-import-summary-title');
 dialog.innerHTML='<div class="v58-head"><div><div class="v58-kicker">CONFERÊNCIA AUTOMÁTICA · SAC REANÁLISE</div><h2 id="ra-import-summary-title">Resumo da importação</h2><p>Confira os quantitativos e possíveis pendências antes de iniciar a distribuição. Os dados abaixo representam a rodada importada, sem filtros da tela.</p></div><button class="v58-x" type="button" data-ra-summary-close aria-label="Fechar conferência da importação">×</button></div>'+
 '<div class="v58-content"><div class="v58-title">Resumo do processamento</div><div class="v58-top">'+cards.map(([label,value,sub],i)=>'<div class="v58-card'+(i===1?' main':'')+'"><span>'+esc(label)+'</span><b>'+esc(number(value))+'</b><small>'+esc(sub)+'</small></div>').join('')+'</div>'+
 '<div class="v58-title">Conferência e integridade da base</div><div class="v58-compact">'+checks.map(([label,value],i)=>'<div class="v58-mini'+(i===2&&value?' warning':'')+'"><strong>'+esc(number(value))+'</strong><span>'+esc(label)+'</span></div>').join('')+'</div>'+
 '<p class="v58-note">Linhas e protocolos únicos são unidades diferentes: um mesmo protocolo pode aparecer em várias linhas.</p>'+
 '<div class="v58-status'+(warnings.length?' warning':'')+'" role="status"><b>'+(warnings.length?'Importação concluída com ressalvas:':'Conferência concluída:')+'</b> '+esc(warnings.length?warnings.join(' · '):'Não foram identificadas pendências nas verificações desta importação.')+'</div>'+
 '<div class="v58-files"><strong>Arquivo:</strong> '+esc(data.fileName)+'<br><strong>Conferência gerada:</strong> '+esc(at)+'<br><strong>Extração:</strong> '+esc(extraction)+'</div>'+(conversion?'<div class="v58-files"><strong>Conversão do CSV bruto</strong><br>'+esc(conversionText)+'</div>':'')+
 '<details id="ra-import-summary-details" hidden><summary>Detalhes da conferência</summary><p>Motivos elegíveis: '+esc([...reasons].join(' · '))+'.</p><p>'+esc(data.conflicts.length?'Protocolos excluídos por conflito: '+data.conflicts.join(', '):'Nenhum protocolo excluído por conflito de origem.')+'</p>'+(conversion?.issueRows?.length?'<p><strong>Pendências da conversão (até 50 linhas):</strong></p><ul>'+conversion.issueRows.map(r=>'<li>Linha '+esc(r.line)+(r.protocol?' · Registro '+esc(r.protocol):'')+' · '+esc(r.reason)+'</li>').join('')+'</ul>':'')+'</details></div>'+
 '<div class="v58-actions"><button type="button" class="v58-btn" data-ra-summary-export>Exportar conferência CSV</button><div class="v58-actions-right"><button type="button" class="v58-btn" data-ra-summary-details aria-expanded="false" aria-controls="ra-import-summary-details">Ver detalhes</button><button type="button" class="v58-btn primary" data-ra-summary-close autofocus>Concluir conferência</button></div></div>';
 // Reutiliza o padrão SAC + ATIVO; tokens de tema aplicados exclusivamente a este diálogo.
 const css=document.createElement('style');
 css.textContent='#ra-import-summary{box-sizing:border-box;border:1px solid var(--ds-border,#dce5ef);background:var(--ds-surface,#fff);color:var(--ds-text,#17314e);margin:auto;font-family:var(--ds-font,Arial,sans-serif)}#ra-import-summary::backdrop{background:rgba(4,22,51,.72)}#ra-import-summary .v58-card,#ra-import-summary .v58-mini,#ra-import-summary .v58-files{background:var(--ds-subtle,#f5f8fd);border-color:var(--ds-border,#dce5ef);overflow-wrap:anywhere}#ra-import-summary .v58-card.main{background:var(--ds-selected,#eaf2ff)}#ra-import-summary :is(.v58-card b,.v58-mini strong,.v58-title,.v58-files strong){color:var(--ds-link,#0b45b7)}#ra-import-summary :is(.v58-card span,.v58-card small,.v58-mini span,.v58-note,.v58-files){color:var(--ds-muted,#52677f)}#ra-import-summary .v58-status{background:var(--ds-success-bg,#e6f5ea);color:var(--ds-success,#137a38);border-color:var(--ds-success,#137a38)}#ra-import-summary :is(.v58-status.warning,.v58-mini.warning){background:var(--ds-warning-bg,#fff0df);color:var(--ds-warning,#a94d09);border-color:var(--ds-warning,#a94d09)}#ra-import-summary .v58-mini.warning strong{color:var(--ds-warning,#a94d09)}#ra-import-summary .v58-actions{border-color:var(--ds-border,#dce5ef)}#ra-import-summary .v58-btn:not(.primary){background:var(--ds-surface,#fff);color:var(--ds-link,#0b45b7);border-color:var(--ds-border,#dce5ef)}#ra-import-summary :is(button,summary):focus-visible{outline:3px solid var(--ds-focus,#0b45b7);outline-offset:2px}#ra-import-summary-details{margin-top:12px;padding:10px;border:1px solid var(--ds-border,#dce5ef);border-radius:9px;overflow-wrap:anywhere}#ra-import-summary-details summary{cursor:pointer;font-weight:600}#ra-import-summary-details p{font-size:12px;max-height:140px;overflow:auto}';
 dialog.append(css);
 dialog.querySelectorAll('[data-ra-summary-close]').forEach(b=>b.onclick=()=>dialog.close());
 const detail=dialog.querySelector('#ra-import-summary-details'),detailBtn=dialog.querySelector('[data-ra-summary-details]');
 detailBtn.onclick=()=>{detail.hidden=!detail.hidden;detail.open=!detail.hidden;detailBtn.setAttribute('aria-expanded',String(!detail.hidden));detailBtn.textContent=detail.hidden?'Ver detalhes':'Ocultar detalhes';if(!detail.hidden)detail.scrollIntoView({block:'nearest'});};
 dialog.querySelector('[data-ra-summary-export]').onclick=()=>{
  if(!canManage())return;
  // CSV agregado: não exporta identificadores de beneficiários ou protocolos. Neutraliza fórmulas.
  const cell=v=>{let t=String(v??'Não informado');if(/^[\s]*[=+\-@]/.test(t)||/^[\t\r\n]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';};
  const rows=[['Indicador','Valor'],...cards.map(([l,v])=>[l,v]),...checks,['Arquivo',data.fileName],['Conferência',at],['Extração',extraction],...(conversion?[['Conversão do CSV',conversionText]]:[]),['Ressalvas',warnings.join(' · ')||'Nenhuma nas verificações']];
  const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='conferencia-sac-reanalise.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 dialog.addEventListener('close',()=>{dialog.remove();const tab=$('sri-ic-tab-reanalise');if(canManage()&&tab&&!tab.hidden)tab.focus();},{once:true});
 document.body.append(dialog);
 try{dialog.showModal();}catch(e){dialog.remove();console.error('Conferência SAC Reanálise:',e);}
}

async function importFile(){
 if(!canManage()||state.busy)return;const file=$('ra-file')?.files?.[0];if(!file)throw Error('Selecione uma extração CSV ou XLSX.');
 const center=window.sriImportCenter;if(center&&!center.begin('reanalise'))return;
 const epoch=state.epoch,b=$('ra-import'),msg=$('ra-import-message');b.disabled=true;state.busy=true;
 const progress=window.sriRaProgress?.start('Importação diária',file.name);let submitted=false,committed=false,terminal=false;
 const live=()=>epoch===state.epoch&&canManage();
 try{
  await window.sriHourly.acquire('reanalise');if(!live())return;
  msg.textContent=/\.csv$/i.test(file.name)?'Lendo e convertendo o CSV bruto…':'Lendo planilha localmente…';
  progress?.phase(0,'Lendo o arquivo e identificando os registros…');
  const p=await parse(file,n=>{if(live()){msg.textContent=fmt(n)+' linhas verificadas…';progress?.phase(0,fmt(n)+' linhas verificadas…');}});
  if(!live())return;
  progress?.phase(1,fmt(p.rows.length)+' protocolos elegíveis identificados em '+fmt(p.total)+' linhas.');
  const conversionNote=p.conversion?window.sriRaDailyCsv.describe(p.conversion):'';
  const summary=(p.conversion?p.conversion.format+' convertido: '+fmt(p.total)+' linhas lidas. ':'')+fmt(p.rows.length)+' protocolos elegíveis únicos; '+fmt(p.conflicts.length)+' registros com conflito excluídos da atualização.'+(p.incomplete?' Extração possivelmente incompleta: nenhum registro ausente será encerrado.':'')+(conversionNote?' '+conversionNote:'');
  msg.textContent=summary;
  if(!p.rows.length){terminal=true;progress?.finish({kind:'error',message:'Nenhum protocolo elegível foi encontrado. Confira a estrutura e os motivos da extração.',metrics:[['Linhas lidas',p.total],['Protocolos elegíveis',0]]});return;}
  const preview=center?.compare(p.rows,state.lastUpdated?state.rows:null,'protocol');progress?.suspend();
  if(center?!(await center.confirmPreview('reanalise',{...preview,files:file.name,description:p.conversion?'Conversão automática da extração bruta de Reanálise. Confira os registros elegíveis antes de publicar.':'Protocolos elegíveis únicos da planilha, excluídos os conflitos de origem.',warning:summary})):!confirm(summary+'\nConfirmar importação?'))return;
  if(!live())return;
  progress?.phase(2,'Gravando '+fmt(p.rows.length)+' protocolos no banco de dados…');progress?.show();submitted=true;
  const r=await rpc('sri_ra_import_hourly',{p_name:file.name,p_rows:p.rows,p_incomplete:p.incomplete,p_conflicts:p.conflicts.length,p_token:window.sriHourly.token('reanalise')});
  committed=true;if(!live())return;
  progress?.phase(3,'Gravação confirmada. Atualizando carteira e indicadores…');
  let refreshFailed=false;try{refreshFailed=(await refresh())!==true;}catch(e){refreshFailed=true;console.error('Importação Reanálise gravada; atualização da tela falhou:',e)}
  if(!live())return;
  $('ra-file').value='';renderImportFileState();msg.textContent=summary+' Importados: '+fmt(r?.new)+' novos; '+fmt(r?.updated)+' atualizados.';if(p.conflicts.length)msg.textContent+=' Revisar registros: '+p.conflicts.join(', ');if(refreshFailed)msg.textContent+=' Atualize a carteira antes de distribuir.';
  const data={total:p.total,eligible:p.eligible,unique:p.rows.length,conflicts:p.conflicts.slice(),incomplete:p.incomplete,newCount:r?.new,updatedCount:r?.updated,fileName:file.name,at:Date.now(),refreshFailed,conversion:p.conversion};
  const imported=Number.isSafeInteger(r?.new)&&Number.isSafeInteger(r?.updated)?r.new+r.updated:null;
  const cv=p.conversion,warning=refreshFailed||p.incomplete||p.conflicts.length>0||imported!==p.rows.length||!!(cv?.ambiguous||cv?.invalid||cv?.noSector||cv?.noDeadline||cv?.statusUncertain||cv?.dayMismatch);
  const detail=()=>{if(live())raImportSummary(data);};
  terminal=true;if(progress)progress.finish({kind:warning?'warning':'success',refreshIssue:refreshFailed,message:refreshFailed?'Gravação confirmada no banco. Atualize a carteira e os indicadores antes de distribuir.':warning?'Gravação confirmada no banco. Confira as ressalvas no resumo da importação.':'Dados gravados e carteira atualizada. Confira o resultado desta importação.',metrics:[['Protocolos gravados',imported],['Novos protocolos',r?.new],['Protocolos atualizados',r?.updated],['Conflitos de origem',p.conflicts.length]],details:detail});else detail();
 }catch(e){
  if(!live())return;terminal=true;
  if(committed){msg.textContent='Gravação confirmada no banco. Atualize a carteira. '+String(e?.message||e);progress?.finish({kind:'warning',refreshIssue:true,message:msg.textContent});}
  else{msg.textContent=String(e?.message||e);progress?.finish({kind:'error',message:submitted?'Não foi possível confirmar a gravação. Consulte o histórico antes de tentar novamente. '+msg.textContent:'Importação não realizada. '+msg.textContent});}
 }finally{if(!terminal)progress?.dispose();if(epoch===state.epoch){state.busy=false;renderImportFileState();}await window.sriHourly.release('reanalise');center?.end('reanalise');}
}
function raNotice(message,kind='info'){
 const el=$('ra-message');if(!el)return;
 el.textContent=message;el.className=message?'ra-notice ra-notice-'+kind:'';
 window.dispatchEvent?.(new CustomEvent('sri:shared-ra-notice',{detail:{message,kind}}));
}
function updateRefreshButton(){
 const btn=$('ra-refresh');if(btn){btn.disabled=state.refreshing;btn.setAttribute('aria-busy',String(state.refreshing));btn.classList.toggle('ra-refreshing',state.refreshing);const label=btn.querySelector('.ra-refresh-label');if(label)label.textContent=state.refreshing?'Atualizando…':'Atualizar carteira';else btn.textContent=state.refreshing?'Atualizando…':'Atualizar carteira';}
 const stamp=$('ra-updated');if(stamp)stamp.textContent=state.lastUpdated?'Atualizado em '+dateFmt(state.lastUpdated):'Aguardando atualização';
}
async function manualRefresh(){try{await refresh();raNotice('Carteira atualizada.','success')}catch(e){raNotice('Não foi possível atualizar a carteira. '+String(e?.message||e),'error')}}
async function refresh(){
 const e=state.epoch;if(!state.profile||state.refreshing)return;
 manualRefreshRevision++;
 state.refreshing=true;updateRefreshButton();
 try{
  const result=await Promise.all([pageRows('sri_ra_protocols','protocol'),canManage()?rpc('sri_ra_candidates'):[],pageRows('sri_ra_areas','code'),canManage()?pageRows('sri_ra_imports','id'):[]]);
  if(e!==state.epoch)return;
  [state.rows,state.candidates,state.areas,state.imports]=result;state.rows=state.rows.map(historyMerge.effective);
  await qfLoad(state.rows);if(e!==state.epoch)return;
  state.selected=new Set([...state.selected].filter(id=>state.rows.some(r=>r.protocol===id&&isPending(r))));
  state.lastUpdated=Date.now();render();window.sriRefreshImportTicker?.();
  if(!own())raNotice('Atualizado em '+dateFmt(state.lastUpdated));return true;
 }finally{if(e===state.epoch){state.refreshing=false;updateRefreshButton()}}
}
function status(row){return isTreated(row)?'Tratado':isClosed(row)?'Concluído no SIGO':needsReview(row)?'A conferir':row.assigned_to?'Distribuído':'Não distribuído'}
// TMT: elapsed time in the final assignee's queue, not time from protocol opening.
function raTmtSeconds(r,now=Date.now()){
 if(r.history_treatment||!['Procedente','Improcedente'].includes(r.outcome)||!r.assigned_to||!r.treated_by||String(r.assigned_to)!==String(r.treated_by)||!r.assigned_at||!r.treated_at)return null;
 const a=Date.parse(r.assigned_at),b=Date.parse(r.treated_at);
 if(!Number.isFinite(a)||!Number.isFinite(b)||b<a||b>now)return null;
 return (b-a)/1000;
}
function raTmt(rows,now=Date.now()){
 let seconds=0,count=0;
 for(const r of rows){const t=raTmtSeconds(r,now);if(t!==null){seconds+=t;count++}}
 return {minutes:count?Math.round(seconds/count/60):null,count};
}
function raTmtFormat(minutes){return minutes==null?'—':fmt(minutes)+' min'}
function metrics(rows,now=Date.now()){const pend=rows.filter(r=>isPending(r));const tr=rows.filter(isTreated);const proc=tr.filter(r=>r.outcome==='Procedente').length;const tmt=raTmt(rows,now),timed=tr.filter(r=>Number.isFinite(elapsed(r,now)));return {review:rows.filter(needsReview).length,total:rows.length,distributed:rows.filter(r=>r.assigned_to).length,unassigned:pend.filter(r=>!r.assigned_to).length,treated:tr.length,pending:pend.length,proc,improc:tr.length-proc,closed:rows.filter(isClosed).length,percent:rows.length?Math.round(tr.length*1000/rows.length)/10:0,avg:timed.length?Math.round(timed.reduce((a,r)=>a+elapsed(r,now)*60,0)/timed.length):0,tmt:tmt.minutes,tmtCount:tmt.count,late:pend.filter(r=>r.deadline_at&&Date.parse(r.deadline_at)<now).length}}
function kpis(rows){let m=metrics(rows);return '<div class="ra-kpis">'+[['Total de demandas',m.total,''],['Distribuídas',m.distributed,'Distribuído'],['Não distribuídas',m.unassigned,'Não distribuído'],['Tratadas',m.treated,'Tratado'],['Pendentes',m.pending,'Pendente'],['A conferir',m.review,'A conferir'],['Taxa de tratativa',m.percent+'%',''],['Procedentes',m.proc,'Procedente'],['Improcedentes',m.improc,'Improcedente'],['Concluídas no SIGO',m.closed,'Concluído no SIGO'],['Pendentes vencidas',m.late,'Vencido'],['Tempo médio por tratativa',raTmtFormat(m.tmt),'__tmt']].map(([l,v,f])=>'<button type="button" class="ra-kpi" data-ra-kpi="'+esc(f)+'"'+(f==='__tmt'?' title="'+esc('Distribuição ao operador → tratativa · '+fmt(m.tmtCount)+' registros válidos')+'"'+(m.tmtCount===0?' disabled':''):'')+'>'+esc(l)+'<b>'+esc(v)+'</b></button>').join('')+'</div>'}
function breakdown(title,rows,key){const map=new Map();for(const r of rows){const k=key(r)||'Não informado';map.set(k,(map.get(k)||0)+1)}const entries=[...map].sort((a,b)=>b[1]-a[1]);return '<details open><summary>'+esc(title)+'</summary><div class="table-scroll"><table class="v20-table"><tbody>'+entries.map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+fmt(v)+'</td></tr>').join('')+'</tbody></table></div></details>'}

/* Gráficos reais a partir da carteira autorizada. Cliques abrem recorte operacional. */
const raColors=['#0b45b7','#17a39e','#ec9a38','#c64d66','#805bb8','#6f8bac','#3865a1','#a9bcd2'];
const raColorForCritical={Baixo:'#17a39e',Médio:'#f0ab42',Alto:'#e3753a','Crítico':'#bb354d'};
function raGroup(rows,keyFn){
 const groups=new Map();
 for(const row of rows){
  const key=String(keyFn(row)||'Não informado').trim()||'Não informado';
  groups.set(key,(groups.get(key)||0)+1);
 }
 return [...groups].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR'));
}
function raGraphCard(title,description,content,detail=''){
 return '<section class="ra-graph-card" aria-label="'+esc(title)+'"><h4>'+esc(title)+'</h4><p class="ra-graph-description">'+esc(description)+'</p>'+content+detail+'</section>';
}
function raGraphEmpty(){return '<div class="ra-chart-empty">Nenhum registro encontrado para este indicador.</div>'}
function raDetailTable(rows,kind,labels){
 if(!rows.length)return '';
 return '<details class="ra-chart-detail"><summary>Consultar tabela de dados ('+fmt(rows.length)+' categorias)</summary>'+
 '<div class="table-scroll"><table class="v20-table"><thead><tr><th>Categoria</th><th>Quantidade</th><th>Consulta</th></tr></thead><tbody>'+
 rows.map(([key,n])=>'<tr><td>'+esc(labels?.get(key)||key)+'</td><td>'+fmt(n)+'</td>'+
 '<td><button type="button" class="dist-btn" data-ra-chart-kind="'+esc(kind)+'" data-ra-chart-key="'+esc(key)+'">Ver protocolos</button></td></tr>').join('')+
 '</tbody></table></div></details>';
}
function raBarChart(rows,kind,labels,limit=8,style=''){
 if(!rows.length)return raGraphEmpty();
 const max=Math.max(1,rows[0][1]);
 const bars=rows.slice(0,limit).map(([key,n],i)=>{
  const label=labels?.get(key)||key;
  return '<button type="button" class="ra-bar-row" data-ra-chart-kind="'+esc(kind)+'" data-ra-chart-key="'+esc(key)+'" title="Consultar '+esc(label)+': '+fmt(n)+' protocolos">'+
   '<span class="ra-bar-name">'+esc(label)+'</span><span class="ra-bar-value">'+fmt(n)+'</span>'+
   '<span class="ra-bar-track"><span class="ra-bar-fill '+style+'" style="width:'+Math.max(0,100*n/max)+'%;background:'+raColors[i%raColors.length]+'"></span></span></button>';
 }).join('');
 return '<div class="ra-bars">'+bars+'</div>'+(rows.length>limit?'<p class="ra-graph-callout">Exibindo '+fmt(limit)+' de '+fmt(rows.length)+' categorias. Consulte a tabela para ver todas.</p>':'');
}
// Daily activity is distinct from the opening date and from the current stock.
// Credit the actual treatment author, including carry-over from prior days.
function raActivityDay(value){
 if(!value||!Number.isFinite(Date.parse(value)))return '';
 return dayKey(value);
}
function raOperatorDayEntry(row,day){
 const treatedDay=raActivityDay(row.treated_at);
 if(treatedDay===day){
  const actor=row.treated_by||row.assigned_to;
  return actor?{key:String(actor),status:'treated'}:null;
 }
 if(!row.assigned_to||raActivityDay(row.assigned_at)!==day||(treatedDay&&treatedDay<day))return null;
 let closedDay='';
 if(row.source?.['Data Conclusão']){
  try{closedDay=excelDate(row.source['Data Conclusão']).slice(0,10)}catch{}
 }
 const closedByDay=isClosed(row)&&(closedDay?closedDay<=day:day===dayKey(Date.now()));
 return {key:String(row.assigned_to),status:closedByDay?'closed':'pending'};
}
function raOperatorChart(rows,operators,day,entryFn=raOperatorDayEntry){
 const all=new Map();
 for(const row of rows){
  const entry=entryFn(row,day);
  if(!entry)continue;
  const {key,status}=entry;
  if(!all.has(key))all.set(key,{key,total:0,treated:0,pending:0,closed:0});
  const item=all.get(key);item.total++;item[status]++;
 }
 const data=[...all.values()].sort((a,b)=>b.treated-a.treated||b.total-a.total);
 if(!data.length)return raGraphEmpty();
 const max=Math.max(1,...data.map(x=>x.total));
 const bars='<div class="ra-graph-legend"><span><i style="background:#0b45b7"></i>Tratadas</span>'+
  '<span><i style="background:#e9a340"></i>Pendentes</span><span><i style="background:#bdcadc"></i>Concluídas no SIGO</span></div>'+
  '<div class="ra-bars">'+data.slice(0,8).map(item=>{
   const label=operators.get(item.key)||'Operador fora da lista atual';
   return '<button class="ra-bar-row" type="button" data-ra-chart-kind="operator" data-ra-chart-key="'+esc(item.key)+'" title="Ver carteira de '+esc(label)+'">'+
    '<span class="ra-bar-name">'+esc(label)+'</span><span class="ra-bar-value">'+fmt(item.treated)+' tratadas · '+fmt(item.total)+' na carteira</span>'+
    '<span class="ra-bar-track ra-bar-stack" style="width:100%">'+
    '<span style="width:'+(item.treated/max*100)+'%;background:#0b45b7"></span>'+
    '<span style="width:'+(item.pending/max*100)+'%;background:#e9a340"></span>'+
    '<span style="width:'+(item.closed/max*100)+'%;background:#bdcadc"></span>'+
    '</span></button>';
  }).join('')+'</div>';
 const table='<details class="ra-chart-detail"><summary>Ver tabela de desempenho por operador</summary><div class="table-scroll"><table class="v20-table">'+
  '<thead><tr><th>Operador</th><th>Carteira</th><th>Tratadas</th><th>Pendentes</th><th>Concl. SIGO</th><th>% tratada</th><th>Consulta</th></tr></thead><tbody>'+
  data.map(item=>'<tr><td>'+esc(operators.get(item.key)||'Operador fora da lista atual')+'</td><td>'+fmt(item.total)+'</td>'+
   '<td>'+fmt(item.treated)+'</td><td>'+fmt(item.pending)+'</td><td>'+fmt(item.closed)+'</td>'+
   '<td>'+((100*item.treated/item.total).toFixed(1).replace('.',','))+'%</td>'+
   '<td><button type="button" class="dist-btn" data-ra-chart-kind="operator" data-ra-chart-key="'+esc(item.key)+'">Consultar</button></td></tr>').join('')+
  '</tbody></table></div></details>';
 return bars+(data.length>8?'<p class="ra-graph-callout">Exibindo os oito primeiros operadores. Consulte a tabela para a relação completa.</p>':'')+table;
}

function raDonut(ordered,kind){
 const data=ordered.filter(([,count])=>count>0);const total=data.reduce((sum,x)=>sum+x[1],0);
 if(!total)return raGraphEmpty();
 const radius=66,circ=2*Math.PI*radius;let progress=0;
 const rings=data.map(([key,count])=>{
  const fraction=count/total,stroke=raColorForCritical[key]||raColors[0],mark='<circle cx="83" cy="83" r="'+radius+'" fill="none" stroke="'+stroke+'" stroke-width="19" stroke-dasharray="'+(fraction*circ).toFixed(3)+' '+circ.toFixed(3)+'" stroke-dashoffset="'+(-progress*circ).toFixed(3)+'"><title>'+esc(key)+': '+fmt(count)+'</title></circle>';
  progress+=fraction;return mark;
 }).join('');
 return '<div class="ra-donut-layout"><div class="ra-donut-figure"><svg viewBox="0 0 166 166" role="img" aria-label="Distribuição da criticidade em '+fmt(total)+' demandas">'+rings+'</svg>'+
  '<div class="ra-donut-center"><strong>'+fmt(total)+'</strong><span>pendências</span></div></div>'+
  '<div class="ra-donut-legend">'+ordered.map(([key,count])=>
   '<button class="ra-legend-button" type="button" data-ra-chart-kind="'+esc(kind)+'" data-ra-chart-key="'+esc(key)+'">'+
   '<span><span class="ra-legend-color" style="background:'+(raColorForCritical[key]||'#6179a0')+'"></span>'+esc(key)+'</span>'+
   '<b>'+fmt(count)+'</b></button>').join('')+'</div></div>';
}
function raHourChart(day,opened,treated){
 const max=Math.max(1,...opened,...treated),width=620,height=190,left=35,right=13,top=20,bottom=37;
 const xx=i=>left+(width-left-right)*i/23, yy=v=>height-bottom-(height-top-bottom)*v/max;
 const poly=arr=>arr.map((v,i)=>xx(i).toFixed(2)+','+yy(v).toFixed(2)).join(' ');
 const grid=[0,.5,1].map(t=>{
  const y=height-bottom-(height-top-bottom)*t;
  return '<line class="ra-axis" x1="'+left+'" x2="'+(width-right)+'" y1="'+y+'" y2="'+y+'"></line>'+
   '<text x="3" y="'+(y+4)+'" font-size="11" fill="#6b829c">'+fmt(Math.round(max*t))+'</text>';
 }).join('');
 const marks=[0,4,8,12,16,20,23].map(h=>'<text x="'+xx(h)+'" y="'+(height-12)+'" font-size="10" text-anchor="middle" fill="#7186a0">'+String(h).padStart(2,'0')+'h</text>').join('');
 const points=(arr,type,colour)=>arr.map((v,h)=>
  '<circle cx="'+xx(h).toFixed(2)+'" cy="'+yy(v).toFixed(2)+'" r="'+(v?4.2:2.3)+'" class="ra-line-dot" fill="'+colour+'" '+
  'tabindex="0" role="button" data-ra-chart-kind="hour" data-ra-chart-key="'+type+':'+String(h).padStart(2,'0')+'" aria-label="'+
  (type==='opened'?'Aberturas':'Tratativas')+' às '+String(h).padStart(2,'0')+' horas: '+v+'"></circle>').join('');
 const svg='<div class="ra-line-wrap"><svg class="ra-line-svg" viewBox="0 0 620 190" role="group" aria-label="Aberturas e tratativas por hora em '+esc(day)+'">'+
  grid+'<polyline fill="none" class="ra-series-open" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="'+poly(opened)+'"></polyline>'+
  '<polyline fill="none" class="ra-series-treated" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="'+poly(treated)+'"></polyline>'+
  points(opened,'opened','#0b45b7')+points(treated,'treated','#17a39e')+marks+'</svg></div>';
 const legend='<div class="ra-graph-legend"><span><i style="background:#0b45b7"></i>Aberturas</span><span><i style="background:#17a39e"></i>Tratativas</span></div>';
 const table='<details class="ra-chart-detail"><summary>Ver produção por hora em tabela</summary><div class="table-scroll"><table class="v20-table">'+
  '<thead><tr><th>Hora</th><th>Aberturas</th><th>Tratativas</th></tr></thead><tbody>'+
  opened.map((n,h)=>'<tr><td>'+String(h).padStart(2,'0')+'h</td><td>'+fmt(n)+'</td><td>'+fmt(treated[h])+'</td></tr>').join('')+'</tbody></table></div></details>';
 return legend+svg+table;
}
function raOpenDrill(label,test){
 state.chartDrill={label,test};state.filters={};state.query='';state.page=0;
 window.switchTab('v20-reanalise');renderControls();renderTable();
}
function raGraphAction(kind,key){
 const all=raCohortRows(state.rows),pending=r=>isPending(r);
 const date=state.period;
 const sameHour=(value,h)=>!!value&&dayKey(value)===date&&new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',hourCycle:'h23'}).format(new Date(value))===h;
 let predicate,label;
 if(kind==='critical'){predicate=r=>pending(r)&&critical(r)===key;label='Criticidade: '+key;}
 else if(kind==='management'){const ids=managementIds(all,false,dayKey(Date.now()),key);predicate=r=>ids.has(String(r.protocol));const [name,date]=JSON.parse(key);label='Improcedências · '+name+(date?' · '+raDashDayLabel(date):'');}
 else if(kind==='reason'){predicate=r=>r.outcome==='Improcedente'&&(r.reason_code||'legacy')===key;label='Improcedência · '+(window.sriRaReasons.get(key)?.name||'Histórico sem motivo padronizado');}
 else if(kind==='area'){predicate=r=>r.outcome==='Procedente'&&String(r.area_code||'Não informado')===key;label='Procedente · área: '+(state.areas.find(a=>a.code===key)?.name||key);}
 else if(kind==='operadora'){predicate=r=>String(r.source.Operadora||'Não informado')===key;label='Operadora: '+key;}
 else if(kind==='portfolio-operator'){predicate=r=>historyMerge.portfolioKey(r)===key;label='Carteira de '+(state.rows.find(predicate)?filterValues('Operador atribuído',state.rows.find(predicate)):'operador');}
 else if(kind==='operator'){const activityDay=state.operatorPeriod;predicate=r=>raOperatorDayEntry(r,activityDay)?.key===key;label='Operador: '+(state.candidates.find(o=>o.id===key)?.full_name||'Fora da lista de elegíveis')+' · '+activityDay.split('-').reverse().join('/');}
 else if(kind==='qf-login'){const ids=new Set(all.filter(r=>raQf.eligible(r)&&raQf.lookup(r,qfContext(false).index).key===key).map(r=>r.protocol));predicate=r=>ids.has(r.protocol);label='Improcedência · login SIGO: '+JSON.parse(key)[0];}
 else if(kind==='login'||kind.startsWith('daily-')){predicate=r=>raDashKey(r,kind,kind==='daily-operator'?state.performancePeriod:state.operatorPeriod)===key&&(!['daily-result','daily-operator'].includes(kind)||!!raResult(r));label=kind+': '+key;}
 else if(kind==='hour'){
  const [type,h]=key.split(':');
  if(!/^\d{2}$/.test(h)||Number(h)>23||!['opened','treated'].includes(type))return;
  predicate=type==='opened'?r=>sameHour(r.opened_at,h):r=>sameHour(r.treated_at,h);
  label=(type==='opened'?'Aberturas':'Tratativas')+' · '+h+'h de '+date;
 }else return;
 const cohortIds=new Set(all.map(r=>String(r.protocol))),original=predicate;
 raOpenDrill(label,r=>cohortIds.has(String(r.protocol))&&original(r));
}


/* Quadro Funcional: vínculo exato por login e competência da tratativa. */
const raQf=window.sriQfHierarchy;
const qfContexts=[{index:new Map(),errors:[],available:[],selected:{},seq:0},{index:new Map(),errors:[],available:[],selected:{},seq:0}];
const qfContext=history=>qfContexts[history?1:0];
function qfReset(){managementUnmount(false);managementUnmount(true);managementFilters[0]={};managementFilters[1]={};for(const c of qfContexts){c.seq++;c.index=new Map();c.errors=[];c.available=[];c.selected={};}}
async function qfLoad(rows,history=false){
 if(!canManage()||!raQf)return;
 const c=qfContext(history),seq=++c.seq,epoch=state.epoch;
 const data=await raQf.load(state.client,rows);
 if(seq===c.seq&&epoch===state.epoch)Object.assign(c,data);
}
function qfGroups(rows,history=false){return raQf.group(rows,qfContext(history).index);}
function qfVisible(rows,history=false){return raQf.filter(qfGroups(rows,history),qfContext(history).selected);}
function qfTable(rows,history=false){
 const c=qfContext(history),groups=qfGroups(rows,history),labels={gerente:'Gerente',coordenador_operacoes:'Coordenador',responsavel_direto:'Supervisor',colaborador:'Operador'};
 for(const k of raQf.fields){if(c.selected[k]&&!raQf.options(groups,c.selected,k).includes(c.selected[k]))delete c.selected[k];}
 const filtered=raQf.filter(groups,c.selected),sum=a=>a.reduce((n,g)=>n+g.total,0),linked=filtered.reduce((n,g)=>n+g.linkedCount,0);
 const controls='<div class="ra-filter-grid" aria-label="Filtros hierárquicos">'+raQf.fields.map(k=>'<label class="v20-field">'+labels[k]+'<select data-ra-qf-filter="'+k+'"><option value="">Todos</option>'+raQf.options(groups,c.selected,k).map(v=>'<option value="'+esc(v)+'"'+(c.selected[k]===v?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>').join('')+'</div>';
 const note='<p class="v20-muted" role="status">'+fmt(sum(filtered))+' de '+fmt(sum(groups))+' improcedências · '+fmt(linked)+' vinculadas ao quadro funcional · '+fmt(sum(filtered)-linked)+' sem vínculo. '+(c.errors.length?'Consulta indisponível para '+esc(c.errors.map(m=>m.slice(0,7)).join(', '))+'. ':'')+'Históricos sem data de tratativa usam a competência da abertura, que não comprova a data da tratativa nem a liderança naquele dia. Competências sem base importada não utilizam a hierarquia de outro mês.</p>';
 const data=filtered.map(g=>[esc(g.login),esc(g.colaborador),esc(g.responsavel_direto),esc(g.coordenador_operacoes),esc(g.gerente),esc(g.referenceMonth?g.referenceMonth.slice(0,7):'—'),esc(g.referenceBasis),fmt(g.total),raDashLink('qf-login',g.key,'Ver protocolos')]);
 return controls+'<div class="ra-actions"><button type="button" class="dist-btn" data-ra-dash-export="login">Exportar Excel</button><button type="button" class="dist-btn" data-ra-qf-clear>Limpar filtros</button></div>'+note+raDashTable(['Login SIGO','Nome do operador','Supervisor','Coordenador','Gerente','Competência','Referência','Improcedências','Consulta'],data.concat([['<b>Total</b>','—','—','—','—','—','—','<b>'+fmt(sum(filtered))+'</b>','—']]));
}
function qfChange(e,history=false){
 const k=e.target.dataset.raQfFilter;if(!raQf.fields.includes(k))return;
 const c=qfContext(history);c.selected[k]=e.target.value;
 for(const child of raQf.fields.slice(raQf.fields.indexOf(k)+1))delete c.selected[child];
 if(history){hist.chart=null;hist.page=0;historyRender();}else renderCharts();
}
window.addEventListener('sri-quadro-funcional-imported',async()=>{
 if(!canManage())return;const epoch=state.epoch;
 await qfLoad(state.rows);if(epoch!==state.epoch)return;renderCharts();
 if(hist.rows){await qfLoad(hist.rows,true);if(epoch===state.epoch)historyRender();}
});

/* Dashboard: current stock or one immutable extraction; never add snapshots. */
function raResult(row){
 if(isTreated(row)&&row.outcome==='Procedente')return 'proc';
 if(isTreated(row)&&row.outcome==='Improcedente')return 'improc';
 if(isPending(row))return 'pending';
 return '';
}
function raDashKey(row,kind,day){
 if(kind==='daily-open'||kind==='daily-result')return raActivityDay(row.opened_at);
 if(kind==='daily-productivity')return raActivityDay(row.treated_at)===day&&row.treated_by?String(row.treated_by):'';
 if(kind==='daily-operator')return (raActivityDay(row.treated_at)===day&&row.treated_by)?String(row.treated_by):
  (isPending(row)&&raActivityDay(row.assigned_at)===day&&row.assigned_to?String(row.assigned_to):'');
 if(kind==='login')return raResult(row)==='improc'?String(row.origin_login||'Não informado').trim()||'Não informado':'';
 return '';
}
function raDashGroup(rows,kind,day){
 const map=new Map();
 for(const r of rows){
  const key=raDashKey(r,kind,day);if(!key)continue;
  const result=raResult(r);
  if((kind==='daily-result'||kind==='daily-operator')&&!result)continue;
  if(!map.has(key))map.set(key,{key,total:0,proc:0,improc:0,pending:0});
  const g=map.get(key);g.total++;if(result)g[result]++;
 }
 return [...map.values()].sort((a,b)=>kind.startsWith('daily-')&&['daily-open','daily-result'].includes(kind)?a.key.localeCompare(b.key):b.total-a.total||a.key.localeCompare(b.key));
}
function raDashDayLabel(key){return key.split('-').reverse().join('/')}
function raDashLink(kind,key,label){
 return '<button type="button" class="dist-btn" data-ra-chart-kind="'+esc(kind)+'" data-ra-chart-key="'+esc(key)+'">'+esc(label)+'</button>';
}
function raDashTable(headers,data){
 const variant=headers[0]==='Login SIGO'?'hierarchy':headers[0]==='Data'?'daily':'operator';
 const numeric=new Set(['Procedentes','Improcedentes','Pendentes','Total','Taxa de tratativa','Improcedências']);
 const classes=h=>numeric.has(h)?'ra-dash-number'+(h==='Procedentes'?' ra-dash-good':h==='Improcedentes'?' ra-dash-bad':h==='Pendentes'?' ra-dash-pending':h==='Total'?' ra-dash-total-value':''):h==='Consulta'?'ra-dash-action':'';
 const total=data.length&&String(data[data.length-1][0]).startsWith('<b>Total</b>');
 const detailRows=total?data.slice(0,-1):data;
 const row=r=>'<tr>'+r.map((c,k)=>'<td class="'+classes(headers[k])+'">'+c+'</td>').join('')+'</tr>';
 return '<div class="table-scroll ra-dash-table-wrap ra-dash-table-'+variant+'"><table class="v20-table ra-dash-table"><thead><tr>'+headers.map(h=>'<th scope="col" class="'+classes(h)+'">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+detailRows.map(row).join('')+'</tbody>'+(total?'<tfoot>'+row(data[data.length-1])+'</tfoot>':'')+'</table></div>';
}

function raDashDailyBars(groups,kind,stack=false){
 if(!groups.length)return raGraphEmpty();
 const peak=Math.max(1,...groups.map(g=>g.total));
 const scale=Math.pow(10,Math.floor(Math.log10(peak)));
 const step=Math.max(1,Math.ceil(peak/4/scale*4)*scale/4);
 const max=Math.ceil(peak/step)*step;
 const ticks=Array.from({length:5},(_,i)=>max*i/4);
 const palette=['#23865e','#d45868','#e3a046'];
 const grid=ticks.map(n=>'<div class="ra-dash-gridline" style="bottom:'+(n/max*100)+'%"><span>'+fmt(Math.round(n))+'</span></div>').join('');
 const columns=groups.map(g=>{
  const label=raDashDayLabel(g.key),details=stack?label+' · Procedentes: '+fmt(g.proc)+' · Improcedentes: '+fmt(g.improc)+' · Pendentes: '+fmt(g.pending)+' · Total: '+fmt(g.total):label+' · '+fmt(g.total)+' demandas';
  const parts=(stack?['proc','improc','pending'].map((k,i)=>[g[k],palette[i]]):[[g.total,'#2863bd']]).filter(([n])=>n>0).map(([n,color])=>'<span class="ra-dash-segment" style="flex:'+n+';background:'+color+'"></span>').join('');
  return '<button type="button" class="ra-dash-column" data-ra-chart-kind="'+kind+'" data-ra-chart-key="'+esc(g.key)+'" title="'+esc(details)+'" aria-label="'+esc(details)+'"><span class="ra-dash-column-bar" style="height:'+(g.total/max*100)+'%">'+parts+'<span class="ra-dash-column-total">'+fmt(g.total)+'</span></span><span class="ra-dash-column-day">'+esc(label.slice(0,5))+'</span></button>';
 }).join('');
 return '<div class="ra-dash-chart-scroll"><div class="ra-dash-plot-shell'+(stack?' ra-dash-plot-wide':'')+'" style="min-width:'+Math.max(260,groups.length*(stack?43:30)+46)+'px"><div class="ra-dash-plot" style="--ra-dash-count:'+groups.length+'">'+grid+columns+'</div></div></div>';
}
function raDashProductivity(groups,names){
 if(!groups.length)return raGraphEmpty();
 const max=Math.max(1,...groups.map(g=>g.total));
 return '<div class="ra-dash-productivity">'+groups.map(g=>{
  const name=names.get(g.key)||'Operador não identificado';
  return '<button type="button" class="ra-dash-productivity-row" data-ra-chart-kind="daily-productivity" data-ra-chart-key="'+esc(g.key)+'" title="'+esc(name+': '+fmt(g.total)+' tratativas')+'" aria-label="'+esc(name+': '+fmt(g.total)+' tratativas')+'"><span class="ra-dash-person">'+esc(name)+'</span><span class="ra-dash-productivity-track"><span style="width:'+(g.total/max*100)+'%"></span></span><b>'+fmt(g.total)+'</b></button>';
 }).join('')+'</div>';
}

/* Visão de gerência: filtros independentes em carteira e fotografia. */
const managementFilters=[{},{}],managementPlots=[null,null];
function managementUnmount(history){const slot=history?1:0;managementPlots[slot]?.();managementPlots[slot]=null;}
function managementMount(root,rows,history=false,maxDay=dayKey(Date.now())){managementUnmount(history);const host=root?.querySelector('[data-ra-management-plot]');if(host&&window.sriRaManagement)managementPlots[history?1:0]=window.sriRaManagement.mount(host,managementModel(rows,history,maxDay));}
function managementFilter(history){return managementFilters[history?1:0]}
function managementModel(rows,history=false,maxDay=dayKey(Date.now())){
 return window.sriRaManagement.build(rows,qfContext(history).index,raQf,managementFilter(history),maxDay);
}
function managementCard(rows,history,maxDay){
 const api=window.sriRaManagement,m=managementModel(rows,history,maxDay),f=managementFilter(history);
 const option=(v,label,selected)=>'<option value="'+esc(v)+'"'+(selected===v?' selected':'')+'>'+esc(label)+'</option>';
 const controls='<div class="ra-filter-grid" aria-label="Filtros de improcedências por gerência"><label class="v20-field">Data inicial<input type="date" data-ra-management-filter="from" value="'+esc(m.from)+'" max="'+esc(maxDay)+'"></label><label class="v20-field">Data final<input type="date" data-ra-management-filter="to" value="'+esc(m.to)+'" max="'+esc(maxDay)+'"></label><label class="v20-field">Gerência<select data-ra-management-filter="manager">'+option('','Todas',f.manager)+(f.manager&&!m.options.includes(f.manager)?option(f.manager,f.manager,f.manager):'')+m.options.map(v=>option(v,v,f.manager)).join('')+'</select></label><label class="v20-field">Motivo de improcedência<select data-ra-management-filter="reason"'+(history?' disabled title="Motivo não armazenado na fotografia histórica"':'')+'>'+option('','Todos',f.reason)+(!history?window.sriRaReasons.catalog.map(r=>option(r.code,r.code+' - '+r.name,f.reason)).join('')+option('legacy','Histórico sem motivo padronizado',f.reason):'')+'</select></label></div>';
 const top=m.leader,share=top&&m.total?(100*top.total/m.total).toFixed(1).replace('.',',')+'%':'—';
 const tied=top?m.series.filter(s=>s.total===top.total):[],leader=tied.length>1?'Empate ('+tied.length+' gerências)':top?.name||'—';
 const kpis='<div class="dist-kpis ra-top-kpis" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">'+[['Total de improcedências',fmt(m.total)],['Maior concentração',leader],['Participação da líder',share]].map(([k,v])=>'<div class="dist-kpi"><span>'+esc(k)+'</span><strong style="font-size:20px;overflow-wrap:anywhere">'+esc(v)+'</strong></div>').join('')+'</div>';
 const actions='<div class="ra-actions"><button class="dist-btn" type="button" data-ra-management-export="excel"'+(m.invalid?' disabled':'')+'>Exportar Excel</button><button class="dist-btn" type="button" data-ra-management-export="pdf"'+(m.invalid?' disabled':'')+'>Exportar PDF</button><button class="dist-btn" type="button" data-ra-management-clear>Limpar filtros</button></div>';
 if(m.invalid)return controls+actions+'<p role="alert">Informe um período válido de até 366 dias, dentro da data de referência.</p>';
 const chart='<div data-ra-management-plot class="ra-dash-chart-scroll" style="width:100%;min-width:0;max-width:100%;overflow-x:auto;overflow-y:hidden" aria-label="Gráfico adaptável de improcedências por gerência"></div>'+api.legend(m);
 const rank=m.series.map((s,i)=>[fmt(i+1),esc(s.name),fmt(s.total),m.total?(100*s.total/m.total).toFixed(1).replace('.',',')+'%':'—',raDashLink('management',JSON.stringify([s.name,'']),'Ver protocolos')]);
 return controls+actions+kpis+chart+'<h4>Ranking de improcedências por gerência</h4>'+raDashTable(['Posição','Gerência','Quantidade','Participação','Consulta'],rank)+(history?'<p class="v20-muted">Motivos não disponíveis nas fotografias históricas. A classificação por gerência usa o mês da tratativa.</p>':'')+'<p class="v20-muted">Volume absoluto de aberturas improcedentes, não taxa de erro. Gerências sem vínculo são identificadas separadamente.</p>';
}
function managementChange(e,history,maxDay){
 const k=e.target.dataset.raManagementFilter;if(!['from','to','manager','reason'].includes(k))return false;
 if(history&&k==='reason')return true;
 managementFilter(history)[k]=e.target.value;
 if(history){hist.chart=null;hist.page=0;historyRender();}else renderCharts();
 const root=history?$('ra-history-view'):$('ra-overview-charts');root?.querySelector('[data-ra-management-filter="'+k+'"]')?.focus();return true;
}
function managementClear(history){managementFilters[history?1:0]={};if(history){hist.chart=null;hist.page=0;historyRender();}else renderCharts();}
function managementExport(kind,rows,history,maxDay){
 const m=managementModel(rows,history,maxDay);if(m.invalid)return;
 const f=managementFilter(history),context=m.from+' a '+m.to+' · Gerência: '+(f.manager||'Todas')+' · Motivo: '+(window.sriRaReasons.get(f.reason)?.name||(f.reason==='legacy'?'Histórico sem motivo padronizado':'Todos'))+(history?' · Fotografia histórica':' · Carteira atual');
 const report=window.sriRaManagement.report(m,context);
 if(kind==='excel')window.sriReportDocument.excel(report,'SAC_REANALISE_GERENCIAS_'+m.to+'.xlsx');
 else if(kind==='pdf')window.sriReportDocument.print(report);
}
function managementIds(rows,history,maxDay,key){
 const [name,date]=JSON.parse(key);return new Set(managementModel(rows,history,maxDay).selected.filter(r=>r.gerencia===name&&(!date||r.date===date)).map(r=>r.protocol));
}

function raDashCards(rows,day,history=false,performanceDay=day,maxDay=dayKey(Date.now())){
 const names=new Map(state.candidates.map(o=>[String(o.id),o.full_name]));
 for(const r of rows)if(r.history_treatment&&r.treated_by)names.set(String(r.treated_by),r.historical.auditor_name);
 const label=k=>names.get(k)||'Operador não identificado ('+k+')';
 const open=raDashGroup(rows,'daily-open',day),prod=raDashGroup(rows,'daily-productivity',day),logins=raDashGroup(rows,'login',day),results=raDashGroup(rows,'daily-result',day),ops=raDashGroup(rows,'daily-operator',performanceDay);
 const total=a=>a.reduce((acc,g)=>acc+g.total,0);
 const sum=(a,k)=>a.reduce((acc,g)=>acc+g[k],0);
 const fmtRate=(p,i,t)=>t?((p+i)*100/t).toFixed(1).replace('.',',')+'%':'—';
 const exp=kind=>'<button type="button" class="dist-btn" data-ra-dash-export="'+kind+'">Exportar Excel</button>';
 const wrap=(title,desc,html,wide=false)=>'<div style="'+(wide?'grid-column:1/-1;':'')+'min-width:0">'+raGraphCard(title,desc,html)+'</div>';
 const dayControl='<div class="ra-graph-day"><label for="'+(history?'ra-history-operator-day':'ra-operator-day')+'">Dia de atuação</label><input type="date" id="'+(history?'ra-history-operator-day':'ra-operator-day')+'" max="'+esc(maxDay)+'" value="'+esc(day)+'"></div>';
 const openCard=wrap('Volumetria SAC por dia','Data de abertura · '+fmt(total(open))+' protocolos únicos na base selecionada.',raDashDailyBars(open,'daily-open')+raDetailTable(open.map(g=>[g.key,g.total]),'daily-open'));
 const prodCard=wrap('Produtividade diária por colaborador','Tratativas efetivamente registradas no dia '+raDashDayLabel(day)+'; crédito ao autor da tratativa.',dayControl+raDashProductivity(prod,names)+raDetailTable(prod.map(g=>[g.key,g.total]),'daily-productivity',names));
 const loginCard=wrap('Improcedências — Visão hierárquica','Login SIGO vinculado ao mês da tratativa; históricos sem data usam o mês de abertura. Mudanças de liderança podem separar o mesmo login em linhas distintas.',qfTable(rows,history),true);
 const resultCard=wrap('Resultado das reanálises por dia','Coortes por data de abertura: status na carteira atual ou fotografia escolhida, não produção histórica. Concluídas no SIGO sem tratativa e resultados desconhecidos ficam fora.', 
 '<div class="ra-graph-legend"><span><i style="background:#23865e"></i>Procedentes</span><span><i style="background:#d45868"></i>Improcedentes</span><span><i style="background:#e3a046"></i>Pendentes</span></div>'+
 raDashDailyBars(results,'daily-result',true)+exp('daily-result')+raDashTable(['Data','Procedentes','Improcedentes','Pendentes','Total','Consulta'],results.map(g=>[esc(raDashDayLabel(g.key)),fmt(g.proc),fmt(g.improc),fmt(g.pending),fmt(g.total),raDashLink('daily-result',g.key,'Ver protocolos')]).concat([['<b>Total</b>',fmt(sum(results,'proc')),fmt(sum(results,'improc')),fmt(sum(results,'pending')),fmt(total(results)),'—']])));
 const performanceControl='<div class="ra-graph-day"><label for="'+(history?'ra-history-performance-day':'ra-performance-day')+'">Dia de atuação</label><input type="date" id="'+(history?'ra-history-performance-day':'ra-performance-day')+'" max="'+esc(maxDay)+'" value="'+esc(performanceDay)+'"></div>';
 const opCard=wrap('Desempenho operacional por colaborador','Dia de atuação '+raDashDayLabel(performanceDay)+': tratativas pelo autor e pendências ainda abertas atribuídas no dia. Taxa = (procedentes + improcedentes) / total. Não reconstrói pendências históricas.',performanceControl+exp('daily-operator')+raDashTable(['Colaborador','Procedentes','Improcedentes','Pendentes','Total','Taxa de tratativa','Consulta'],ops.map(g=>[esc(label(g.key)),fmt(g.proc),fmt(g.improc),fmt(g.pending),fmt(g.total),fmtRate(g.proc,g.improc,g.total),raDashLink('daily-operator',g.key,'Ver protocolos')]).concat([['<b>Total</b>',fmt(sum(ops,'proc')),fmt(sum(ops,'improc')),fmt(sum(ops,'pending')),fmt(total(ops)),fmtRate(sum(ops,'proc'),sum(ops,'improc'),total(ops)),'—']])));
 const reasonRows=raGroup(rows.filter(r=>isTreated(r)&&r.outcome==='Improcedente'),r=>r.reason_code||'legacy');
 const reasonTotal=reasonRows.reduce((n,g)=>n+g[1],0);
 const reasonCard=history?'':wrap('Improcedências por motivo','Carteira atual · motivos padronizados; justificativas antigas preservadas separadamente.',raDashTable(['Motivo','Quantidade','% das improcedências','Consulta'],reasonRows.map(([k,n])=>[esc(window.sriRaReasons.get(k)?k+' - '+window.sriRaReasons.get(k).name:'Histórico sem motivo padronizado'),fmt(n),reasonTotal?(n*100/reasonTotal).toFixed(1).replace('.',',')+'%':'—',raDashLink('reason',k,'Ver protocolos')])),true);
 const management=window.sriRaManagement?wrap('Evolução de improcedências por gerência','Data de abertura · login SIGO vinculado ao mês da tratativa; históricos sem data usam o mês da abertura.',managementCard(rows,history,maxDay),true):'';
 const portfolio=new Map();
 for(const r of rows){const k=historyMerge.portfolioKey(r),g=portfolio.get(k)||{key:k,name:filterValues('Operador atribuído',r),total:0,treated:0,proc:0,improc:0,pending:0,undated:0};g.total++;if(isTreated(r)){g.treated++;if(r.outcome==='Procedente')g.proc++;if(r.outcome==='Improcedente')g.improc++;if(!r.treated_at)g.undated++;}if(isPending(r))g.pending++;portfolio.set(k,g);}
 const auditCard=history?'':wrap('Carteira consolidada por operador','Base diária e histórica, por responsável. Tratativas sem data contam na carteira, mas não na produção diária.',raDashTable(['Operador atribuído','Carteira','Tratadas','Procedentes','Improcedentes','Pendentes','% tratativa','Sem data da tratativa','Consulta'],[...portfolio.values()].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'pt-BR')).map(g=>[esc(g.name),fmt(g.total),fmt(g.treated),fmt(g.proc),fmt(g.improc),fmt(g.pending),fmtRate(g.proc,g.improc,g.total),fmt(g.undated),raDashLink('portfolio-operator',g.key,'Ver carteira')])),true);
 return openCard+prodCard+auditCard+management+loginCard+reasonCard+resultCard+opCard;
}
function raDashExport(kind,rows,day,history=false){
 if(!canManage()||typeof window.v195MakeXlsx!=='function')return;
 const groups=raDashGroup(rows,kind,day),names=new Map(state.candidates.map(o=>[String(o.id),o.full_name]));
 let data;
 if(kind==='login'){const g=qfVisible(rows,history);data=[['Login SIGO','Nome do operador','Supervisor','Coordenador','Gerente','Competência','Referência','Improcedências'],...g.map(r=>[r.login,r.colaborador,r.responsavel_direto,r.coordenador_operacoes,r.gerente,r.referenceMonth,r.referenceBasis,r.total]),['Total','','','','','','',g.reduce((n,r)=>n+r.total,0)]];}
 else if(['daily-result','daily-operator'].includes(kind))data=[[kind==='daily-result'?'Data de abertura':'Colaborador','Procedentes','Improcedentes','Pendentes','Total','Taxa de tratativa (%)'],...groups.map(g=>[kind==='daily-result'?g.key:names.get(g.key)||g.key,g.proc,g.improc,g.pending,g.total,g.total?Math.round(1000*(g.proc+g.improc)/g.total)/10:0])];
 else return;
 window.v195MakeXlsx([['INDICADORES',data]],'SAC_REANALISE_'+kind+'_'+day+'.xlsx',{report:true});
}

function renderCharts(){
 const root=$('ra-overview-charts');if(!root||!canManage())return;
 if(!$('overview')?.classList.contains('active')){overviewDirty=true;return;}
 const rows=raCohortRows(state.rows);
 const headline='<div class="ra-graph-head"><div><h3>Análise visual da Reanálise</h3><p>Dados da carteira atual acessível ao seu perfil, conforme os filtros selecionados. Clique em uma categoria para consultar os protocolos.</p></div>'+
  '<button id="ra-graph-to-distribution" class="dist-btn" type="button">Ir para Distribuição</button></div>';
 root.innerHTML='<div class="ra-graph-board">'+headline+'<div class="ra-graph-grid">'+raDashCards(rows,state.operatorPeriod,false,state.performancePeriod)+'</div><p class="ra-graph-callout">Tempo médio por tratativa: distribuição ao último operador → conclusão da tratativa; somente registros válidos. Dados da carteira autorizada, sem soma de fotografias.</p></div>';
 managementMount(root,rows,false);
 root.onchange=e=>{if(!managementChange(e,false,dayKey(Date.now())))qfChange(e,false);};
 root.onclick=e=>{const me=e.target.closest('[data-ra-management-export]');if(me){managementExport(me.dataset.raManagementExport,rows,false,dayKey(Date.now()));return;}if(e.target.closest('[data-ra-management-clear]')){managementClear(false);return;}if(e.target.closest('[data-ra-qf-clear]')){qfContext(false).selected={};renderCharts();return;}const ex=e.target.closest('[data-ra-dash-export]');if(ex){raDashExport(ex.dataset.raDashExport,rows,ex.dataset.raDashExport==='daily-operator'?state.performancePeriod:state.operatorPeriod);return;}const target=e.target.closest('[data-ra-chart-kind]');if(target&&root.contains(target))raGraphAction(target.dataset.raChartKind,target.dataset.raChartKey)};
 root.onkeydown=e=>{if(!['Enter',' '].includes(e.key))return;const target=e.target.closest('svg [data-ra-chart-kind]');if(target&&root.contains(target)){e.preventDefault();raGraphAction(target.dataset.raChartKind,target.dataset.raChartKey)}};

 $('ra-operator-day').onchange=e=>{const value=e.target.value;if(/^\d{4}-\d{2}-\d{2}$/.test(value)&&value<=dayKey(Date.now())){state.operatorPeriod=value;renderCharts();$('ra-operator-day')?.focus()}else e.target.value=state.operatorPeriod;};
 const performanceInput=$('ra-performance-day');if(performanceInput)performanceInput.onchange=e=>{const value=e.target.value;if(/^\d{4}-\d{2}-\d{2}$/.test(value)&&value<=dayKey(Date.now())){state.performancePeriod=value;renderCharts();$('ra-performance-day')?.focus()}else e.target.value=state.performancePeriod;};
 $('ra-graph-to-distribution').onclick=()=>window.switchTab('v20-reanalise');
}


/* Histórico independente da carteira viva. Nunca utiliza last_import_id para simular o passado. */
const raOverviewFilters=window.sriRaOverviewFilters;
const raCohort={type:'opened',day:''};
function raCohortDay(row,type=raCohort.type){const value=type==='treated'?row.treated_at:row.opened_at;return value?dayKey(value):'';}
function raCohortRows(rows){return raCohort.day?rows.filter(r=>raCohortDay(r)===raCohort.day):rows;}
function raCohortDays(rows,type=raCohort.type){return [...new Set(rows.map(r=>raCohortDay(r,type)).filter(Boolean))].sort().reverse();}
const hist={day:'',id:'',operatorDay:'',performanceDay:'',rows:null,key:'',error:'',seq:0,filter:'',chart:null,page:0,pending:false};
function historyReset(){hist.seq++;Object.assign(hist,{day:'',id:'',operatorDay:'',performanceDay:'',rows:null,key:'',error:'',filter:'',chart:null,page:0,pending:false});}
function historySetFilter(day,id=''){if(day===hist.day&&id===hist.id)return;managementFilters[1]={};historyReset();hist.day=day;hist.id=day?id:'';const q=qfContext(true);q.seq++;q.index=new Map();q.errors=[];q.available=[];q.selected={};historyRender();}
const histItems=[
 ['total','Total de demandas',r=>true],['distributed','Distribuídas',r=>!!r.assigned_to],['unassigned','Não distribuídas',r=>!r.assigned_to&&isPending(r)],
 ['treated','Tratadas',r=>isTreated(r)],['pending','Pendentes',r=>isPending(r)],['percent','Taxa de tratativa',r=>isTreated(r)],
 ['proc','Procedentes',r=>isTreated(r)&&r.outcome==='Procedente'],['improc','Improcedentes',r=>isTreated(r)&&r.outcome!=='Procedente'],
 ['closed','Concluídas no SIGO',r=>isClosed(r)],['late','Pendentes vencidas',(r,now)=>isPending(r)&&!!r.deadline_at&&Date.parse(r.deadline_at)<now],
 ['tmt','Tempo médio por tratativa',(r,now)=>raTmtSeconds(r,now)!==null]
];
function historyImports(){return state.imports.filter(i=>!i.archived_at&&i.imported_at).slice().sort((a,b)=>Date.parse(b.imported_at)-Date.parse(a.imported_at)||Number(b.id)-Number(a.id))}
function historySelected(){return raOverviewFilters.select(state.imports,hist.day,hist.id,dayKey)}
function historyRow(r){return {...r,source:{'Status Fechamento':r.source_status,'Data Conclusão':r.source_closed_at,Operadora:r.operadora}}}
function historyFormat(key,value){return key==='percent'?Number(value).toLocaleString('pt-BR')+'%':key==='tmt'?raTmtFormat(value):fmt(value)}
function historyEligible(item){return Number(item?.snapshot_version)===1}
function historyDetails(item){
 const now=Date.parse(item.imported_at),chosen=histItems.find(x=>x[0]===hist.filter)||histItems[0];
 return raCohortRows(hist.rows||[]).filter(r=>hist.chart?historyChartMatch(r,hist.chart.kind,hist.chart.key,item):chosen[2](r,now));
}
async function historyLoad(item){
 const key=String(item.id),seq=++hist.seq,epoch=state.epoch;
 Object.assign(hist,{key,rows:null,error:'',pending:true,filter:'',chart:null,page:0,operatorDay:dayKey(item.imported_at),performanceDay:dayKey(item.imported_at)});historyRender();
 try{
  const rows=[];
  for(let start=0;;start+=500){
   const {data,error}=await state.client.from('sri_ra_extraction_snapshots').select('protocol,opened_at,deadline_at,assigned_to,assigned_at,treated_by,treated_at,treated_age_seconds,outcome,area_code,origin_login,source_status,source_closed_at,operadora').eq('import_id',item.id).order('protocol',{ascending:true}).range(start,start+499);
   if(error)throw Error(error.message);
   if(seq!==hist.seq||epoch!==state.epoch)return;
   for(const row of data||[])rows.push(historyRow(row));if((data||[]).length<500)break;
  }
  if(seq!==hist.seq||epoch!==state.epoch)return;
  hist.rows=rows;
  await qfLoad(hist.rows,true);if(seq!==hist.seq||epoch!==state.epoch)return;
  // Administradores/gestores têm acesso ao lote completo; uma divergência não é uma fotografia válida.
  if(['admin','manager'].includes(state.profile.role)&&hist.rows.length!==Number(item.eligible_count)){hist.rows=null;hist.error='Fotografia incompleta. Indicadores históricos indisponíveis.';}
 }catch(e){if(seq!==hist.seq||epoch!==state.epoch)return;hist.rows=null;hist.error='Não foi possível consultar a fotografia. Verifique a implantação da estrutura histórica.';}
 finally{if(seq===hist.seq&&epoch===state.epoch){hist.pending=false;historyRender()}}
}
function historyExport(item){
 if(!canManage()||!hist.rows||!item)return;
 const m=metrics(raCohortRows(hist.rows),Date.parse(item.imported_at)),rows=historyDetails(item);
 const sheet=[['Protocolo','Operadora','Abertura','Prazo','Distribuição','Tratativa','Procedência','Status SIGO','Tempo distribuição → tratativa (min)'],...rows.map(r=>[r.protocol,r.operadora||'',dateFmt(r.opened_at),dateFmt(r.deadline_at),dateFmt(r.assigned_at),dateFmt(r.treated_at),r.outcome||'',r.source_status||'',raTmtSeconds(r,Date.parse(item.imported_at))===null?'':Math.round(raTmtSeconds(r,Date.parse(item.imported_at))/6)/10])];
 if(typeof window.v195MakeXlsx!=='function'){hist.error='Exportação Excel indisponível nesta versão.';historyRender();return;}
 window.v195MakeXlsx([['RESUMO',[['Extração',dateFmt(item.imported_at)],['Recorte','Fotografia no momento da importação'],...histItems.map(([k,l])=>[l,historyFormat(k,m[k])])]],['PROTOCOLOS',sheet]],'SAC_REANALISE_'+hist.day+'_extracao_'+item.id+'.xlsx',{report:true});
}

function historyKpis(m=null){
 return '<div class="ra-kpis ra-history-kpis">'+histItems.map(([k,l])=>{
  const value=m?historyFormat(k,m[k]):'—';
  return '<button type="button" class="ra-kpi" data-ra-history-filter="'+k+'" aria-pressed="'+(!!m&&!hist.chart&&hist.filter===k)+'"'+(!m?' disabled title="Indicador histórico indisponível"':k==='tmt'?' title="'+esc('Distribuição ao operador → tratativa · '+fmt(m.tmtCount)+' registros válidos')+'"'+(m.tmtCount===0?' disabled':''):'')+'>'+esc(l)+'<b>'+esc(value)+'</b></button>';
 }).join('')+'</div>';
}
function historyHour(value,day){return value&&dayKey(value)===day?new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',hourCycle:'h23'}).format(new Date(value)):null;}
function historyOperatorEntry(row,day){
 const treatedDay=raActivityDay(row.treated_at);
 if(treatedDay===day){const actor=row.treated_by||row.assigned_to;return actor?{key:String(actor),status:'treated'}:null;}
 if(!row.assigned_to||raActivityDay(row.assigned_at)!==day||(treatedDay&&treatedDay<day))return null;
 return {key:String(row.assigned_to),status:isClosed(row)?'closed':'pending'};
}
function historyChartMatch(r,kind,key,item){
 const day=dayKey(item.imported_at),now=Date.parse(item.imported_at),group=v=>String(v||'Não informado').trim()||'Não informado';
 if(kind==='critical')return isPending(r)&&critical(r,now)===key;
 if(kind==='area')return r.outcome==='Procedente'&&group(r.area_code)===key;
 if(kind==='operadora')return group(r.source.Operadora)===key;
 if(kind==='management'){const [name,date]=JSON.parse(key),f=managementFilter(true),api=window.sriRaManagement;if(!raQf.eligible(r))return false;const d=api.day(r.opened_at),link=raQf.lookup(r,qfContext(true).index),manager=link.linked&&link.gerente!=='Não identificado'?link.gerente:api.unknown;return manager===name&&(!date||d===date)&&d>=(f.from||new Date(Date.parse(day+'T12:00:00Z')-13*86400000).toISOString().slice(0,10))&&d<=(f.to||day)&&(!f.manager||manager===f.manager);}
 if(kind==='qf-login')return raQf.eligible(r)&&raQf.lookup(r,qfContext(true).index).key===key;
 if(kind==='login'||kind.startsWith('daily-'))return raDashKey(r,kind,kind==='daily-operator'?(hist.performanceDay||day):kind==='daily-productivity'?(hist.operatorDay||day):day)===key&&(!['daily-result','daily-operator'].includes(kind)||!!raResult(r));
 if(kind==='operator')return historyOperatorEntry(r,day)?.key===key;
 if(kind==='hour'){const [type,h]=key.split(':');return ['opened','treated'].includes(type)&&historyHour(type==='opened'?r.opened_at:r.treated_at,day)===h;}
 return false;
}
function historyChartLabel(chart){
 const {kind,key}=chart;
 if(kind==='management'){const [name,date]=JSON.parse(key);return 'Improcedências · '+name+(date?' · '+raDashDayLabel(date):'');}
 if(kind==='qf-login')return 'Improcedência · login SIGO: '+JSON.parse(key)[0];
 if(kind==='operator')return 'Operador: '+(state.candidates.find(o=>o.id===key)?.full_name||'Operador fora da lista atual');
 if(kind==='area')return 'Procedência · '+(state.areas.find(a=>a.code===key)?.name||key);
 if(kind==='hour'){const [type,h]=key.split(':');return (type==='opened'?'Aberturas':'Tratativas')+' · '+h+'h';}
 return ({critical:'Criticidade',operadora:'Operadora',login:'Improcedência · login SIGO'}[kind]||'Categoria')+': '+key;
}
function historyCharts(item){
 return '<div class="ra-graph-board"><div class="ra-graph-head"><div><h3>Análise visual da Reanálise</h3><p>Indicadores limitados à fotografia selecionada. Tempo médio por tratativa: distribuição ao último operador até a conclusão.</p></div></div><div class="ra-graph-grid">'+raDashCards(raCohortRows(hist.rows||[]),hist.operatorDay||dayKey(item.imported_at),true,hist.performanceDay||dayKey(item.imported_at),dayKey(item.imported_at))+'</div></div>';
}

function historyRender(){
 const panel=$('ra-overview-panel');if(!panel||!canManage())return;
 if(!$('overview')?.classList.contains('active')){overviewDirty=true;return;}
 let controls=$('ra-history-controls'),root=$('ra-history-view');
 if(!controls){
  controls=document.createElement('div');controls.id='ra-history-controls';controls.className='ra-history-controls';
  root=document.createElement('section');root.id='ra-history-view';root.className='ra-history-view';
  $('ra-overview-kpis').before(controls,root);
 }
 const {days,day,item,mode}=historySelected();
 const historical=mode!=='all';
 managementUnmount(true);
 root.onclick=null;root.onchange=null;root.onkeydown=null;
 $('ra-overview-kpis').hidden=historical;$('ra-overview-charts').hidden=historical;root.hidden=!historical;
 const sourceRows=historical?(hist.rows||[]):state.rows,cohortDays=raCohortDays(sourceRows),unavailableCohort=raCohort.day&&!cohortDays.includes(raCohort.day);
 const unavailableDay=hist.day&&!days.includes(hist.day),unavailableId=hist.id&&!day.some(i=>String(i.id)===hist.id);
 const option=(v,l,selected)=>'<option value="'+esc(v)+'"'+(selected?' selected':'')+'>'+esc(l)+'</option>';
 controls.innerHTML='<div style="display:flex;flex-wrap:wrap;align-items:end;gap:12px;width:100%"><label class="dist-field" style="flex:1 1 200px;min-width:0"><span>Filtrar protocolos por</span><select id="ra-cohort-type">'+option('opened','Data de abertura',raCohort.type==='opened')+option('treated','Data de tratativa',raCohort.type==='treated')+'</select></label><label class="dist-field" style="flex:1 1 200px;min-width:0"><span>Data do protocolo</span><select id="ra-cohort-day">'+option('','Todas as datas',!raCohort.day)+(unavailableCohort?option(raCohort.day,raCohort.day.split('-').reverse().join('/')+' · sem registros',true):'')+cohortDays.map(d=>option(d,d.split('-').reverse().join('/'),d===raCohort.day)).join('')+'</select></label><label class="dist-field" style="flex:1 1 220px;min-width:0"><span>Data da extração</span><select id="ra-history-day">'+option('','Todas as datas',!hist.day)+(unavailableDay?option(hist.day,hist.day.split('-').reverse().join('/')+' · indisponível',true):'')+days.map(d=>option(d,d.split('-').reverse().join('/'),d===hist.day)).join('')+'</select></label>'+
 '<label class="dist-field" style="flex:1 1 250px;min-width:0"><span>Horário da extração</span><select id="ra-history-id"'+(!hist.day?' disabled':'')+'>'+option('',hist.day?'Última extração do dia':'Selecione uma data',!hist.id)+(unavailableId?option(hist.id,'Extração indisponível',true):'')+day.map(i=>option(String(i.id),dateFmt(i.imported_at)+' · '+fmt(i.eligible_count)+' registros',String(i.id)===hist.id)).join('')+'</select></label>'+
 '<button type="button" class="dist-btn" data-ra-history-clear'+(!historical&&!raCohort.day?' disabled':'')+'>Limpar filtros</button></div>'+
 '<p class="v20-muted" role="status" style="width:100%;margin:2px 0 0">'+esc(!historical?'Visão consolidada · carteira atual completa':!item?'Recorte histórico indisponível':(mode==='day'?'Visão diária · última extração: ':'Extração selecionada: ')+dateFmt(item.imported_at))+'</p>';
 controls.onclick=e=>{if(e.target.closest('[data-ra-history-clear]')){raCohort.day='';raCohort.type='opened';historySetFilter('');if(!hist.day){dashboard();}}};
 controls.onchange=e=>{if(e.target.id==='ra-cohort-type'||e.target.id==='ra-cohort-day'){if(e.target.id==='ra-cohort-type'){raCohort.type=e.target.value;raCohort.day='';}else raCohort.day=e.target.value;hist.chart=null;hist.page=0;if(historical)historyRender();else dashboard();$(e.target.id)?.focus();return;}if(e.target.id==='ra-history-day')historySetFilter(e.target.value);else if(e.target.id==='ra-history-id')historySetFilter(hist.day,e.target.value);};

 if(!historical){root.replaceChildren();return;}
 if(!item){root.innerHTML='<p role="status">Extração indisponível para consulta. Selecione outra data ou limpe os filtros.</p>'+historyKpis();return}
 if(historyEligible(item)&&hist.key!==String(item.id)){void historyLoad(item);return}
 const summary='<div class="ra-history-heading"><div><h3>Referência dos indicadores</h3><p>'+esc(mode==='day'?'Última extração do dia (sem somar importações recorrentes).':'Fotografia individual da extração selecionada.')+'</p></div><strong>'+esc(dateFmt(item.imported_at))+'</strong></div>'+
 '<div class="ra-history-summary"><div>Registros da extração<strong>'+fmt(item.eligible_count)+'</strong></div><div>Novos<strong>'+fmt(item.new_count)+'</strong></div><div>Atualizados<strong>'+fmt(item.updated_count)+'</strong></div><div>Extrações no dia<strong>'+fmt(day.length)+'</strong></div></div>'+
 (item.incomplete?'<p class="ra-history-alert">Extração identificada como incompleta na origem.</p>':'');
 let detail='';
 if(!historyEligible(item))detail='<p class="ra-history-alert"><b>Histórico anterior à captura de fotografias.</b> Os volumes foram preservados, mas não existe a lista integral dos protocolos e o estado histórico dos indicadores. Não será usado o consolidado atual para preencher esta lacuna.</p>'+historyKpis();
 else if(hist.pending)detail='<p role="status">Consultando fotografia da extração...</p>'+historyKpis();
 else if(hist.error&&!hist.rows)detail='<p class="ra-history-alert">'+esc(hist.error)+'</p><button type="button" class="v20-button secondary" data-ra-history-retry>Consultar novamente</button>'+historyKpis();
 else if(hist.rows){
  const m=metrics(raCohortRows(hist.rows),Date.parse(item.imported_at)),rows=historyDetails(item),start=hist.page*50;
  detail='<p class="ra-history-alert">Fotografia no instante da importação · '+fmt(raCohortRows(hist.rows).length)+' protocolos no filtro selecionado. As tratativas posteriores não alteram estes indicadores.</p>'+
   historyKpis(m)+historyCharts(item)+((hist.filter||hist.chart)?
   '<div class="ra-history-heading ra-history-detail-heading"><h3>Protocolos: '+esc(hist.chart?historyChartLabel(hist.chart):(histItems.find(x=>x[0]===hist.filter)?.[1]||'Total'))+' ('+fmt(rows.length)+')</h3><button type="button" class="v20-button secondary" data-ra-history-export>Exportar Excel</button><button type="button" class="v20-button secondary" data-ra-history-close>Fechar consulta</button></div>'+
   '<div class="table-scroll"><table class="v20-table"><thead><tr><th>Protocolo</th><th>Operadora</th><th>Situação histórica</th><th>Abertura</th><th>Distribuição</th><th>Tratativa</th><th>TMT (min)</th></tr></thead><tbody>'+rows.slice(start,start+50).map(r=>'<tr><td>'+esc(r.protocol)+'</td><td>'+esc(r.operadora||'—')+'</td><td>'+esc(status(r))+'</td><td>'+esc(dateFmt(r.opened_at))+'</td><td>'+esc(dateFmt(r.assigned_at))+'</td><td>'+esc(dateFmt(r.treated_at))+'</td><td>'+esc(raTmtSeconds(r,Date.parse(item.imported_at))===null?'—':(raTmtSeconds(r,Date.parse(item.imported_at))/60).toLocaleString('pt-BR',{maximumFractionDigits:1}))+'</td></tr>').join('')+'</tbody></table></div>'+
   '<div class="ra-history-pagination"><button type="button" class="v20-button secondary" data-ra-history-page="-1" '+(hist.page===0?'disabled':'')+'>Anterior</button><span>'+fmt(rows.length?start+1:0)+'–'+fmt(Math.min(start+50,rows.length))+' de '+fmt(rows.length)+'</span><button type="button" class="v20-button secondary" data-ra-history-page="1" '+(start+50>=rows.length?'disabled':'')+'>Próxima</button></div>'+
   (hist.error?'<p role="alert">'+esc(hist.error)+'</p>':''):'');
 }
 root.innerHTML=summary+detail;
 managementMount(root,raCohortRows(hist.rows||[]),true,dayKey(item.imported_at));
 root.onkeydown=e=>{if(!['Enter',' '].includes(e.key))return;const chart=e.target.closest('svg [data-ra-chart-kind]');if(chart){e.preventDefault();hist.chart={kind:chart.dataset.raChartKind,key:chart.dataset.raChartKey};hist.page=0;historyRender();$('ra-history-view')?.querySelector('.ra-history-detail-heading')?.scrollIntoView({block:'nearest'});}};
 root.onchange=e=>{
  const id=e.target.id,maxDay=dayKey(item.imported_at);
  if(id==='ra-history-operator-day'||id==='ra-history-performance-day'){
   const field=id==='ra-history-operator-day'?'operatorDay':'performanceDay';
   if(!raOverviewFilters.validActivityDay(e.target.value,maxDay)){e.target.value=hist[field]||maxDay;return;}
   hist[field]=e.target.value;hist.chart=null;hist.page=0;historyRender();$(id)?.focus();return;
  }if(!managementChange(e,true,maxDay))qfChange(e,true);
 };
 root.onclick=e=>{
  const me=e.target.closest('[data-ra-management-export]');if(me){managementExport(me.dataset.raManagementExport,raCohortRows(hist.rows||[]),true,dayKey(item.imported_at));return;}if(e.target.closest('[data-ra-management-clear]')){managementClear(true);return;}
  if(e.target.closest('[data-ra-qf-clear]')){qfContext(true).selected={};hist.chart=null;hist.page=0;historyRender();return;}
  const ex=e.target.closest('[data-ra-dash-export]');if(ex){raDashExport(ex.dataset.raDashExport,raCohortRows(hist.rows||[]),ex.dataset.raDashExport==='daily-operator'?hist.performanceDay||dayKey(item.imported_at):hist.operatorDay||dayKey(item.imported_at),true);return;}
  const chart=e.target.closest('[data-ra-chart-kind]');if(chart&&hist.rows){hist.chart={kind:chart.dataset.raChartKind,key:chart.dataset.raChartKey};hist.page=0;historyRender();$('ra-history-view')?.querySelector('.ra-history-detail-heading')?.scrollIntoView({block:'nearest'});return;}
  const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.hasAttribute('data-ra-history-retry')){void historyLoad(item);return}
  if(b.hasAttribute('data-ra-history-export')){historyExport(item);return}
  if(b.hasAttribute('data-ra-history-close')){hist.filter='';hist.chart=null;hist.page=0;historyRender();return}
  if(b.dataset.raHistoryFilter){hist.filter=b.dataset.raHistoryFilter;hist.chart=null;hist.page=0;historyRender();$('ra-history-view')?.querySelector('.ra-history-detail-heading')?.scrollIntoView({block:'nearest'});return}
  if(b.dataset.raHistoryPage){hist.page=Math.max(0,hist.page+Number(b.dataset.raHistoryPage));historyRender();return}
 };
}

let overviewDirty=true;
function renderOverviewIfActive(){
 if(!overviewDirty||document.hidden||!canManage()||!$('overview')?.classList.contains('active')||!$('ra-overview-panel'))return;
 overviewDirty=false;renderCharts();historyRender();
}
function dashboard(){
 const rows=state.rows,root=$('ra-dashboard');if(!root)return;
 const m=metrics(rows);
 const stats=own()?[
  ['Total da minha carteira',m.total,'','Protocolos atribuídos'],
  ['Pendentes de tratativa',m.pending,'Pendente','Aguardando atendimento'],
  ['Tratativas realizadas',m.treated,'Tratado','Base histórica e diária'],
  ['Procedentes',m.proc,'Procedente','Tratativas da minha carteira'],
  ['Improcedentes',m.improc,'Improcedente','Tratativas da minha carteira'],
  ['Percentual de tratativa',m.percent,'Tratado','Progresso da carteira individual']
 ]:[
  ['Protocolos na carteira',m.total,'','Base consolidada'],
  ['Já distribuídos',m.distributed,'Distribuído','Atribuídos à equipe'],
  ['Sem responsável',m.unassigned,'Não distribuído','Aguardando distribuição'],
  ['A conferir',m.review,'A conferir','Histórico sem situação confirmada'],
  ['Tratativas realizadas',m.treated,'Tratado',m.percent.toLocaleString('pt-BR')+'% da carteira']
 ];
 root.innerHTML='<div class="dist-kpis ra-top-kpis">'+stats.map(([label,value,filter,note])=>
  '<button type="button" class="dist-kpi '+(own()?(filter==='Pendente'?'ra-kpi-pending':label==='Tratativas realizadas'?'ra-kpi-treated':'ra-kpi-neutral'):'')+'" data-ra-kpi="'+esc(filter)+'"><span>'+esc(label)+'</span><strong>'+fmt(value)+(own()&&label==='Percentual de tratativa'?'%':'')+'</strong>'+(own()&&label==='Percentual de tratativa'?'<div class="ra-progress-track"><i style="width:'+Math.min(100,Math.max(0,m.percent))+'%"></i></div>':'')+'<small class="ra-kpi-note">'+esc(note)+'</small></button>').join('')+'</div>';
 const overview=$('ra-overview-kpis');if(overview)overview.innerHTML=kpis(raCohortRows(rows));
 window.sriOverviewSetReanaliseSummary?.(canManage()?m:null);
 window.dispatchEvent?.(new CustomEvent('sri:shared-ra-update'));
 // The consolidated metrics remain current; heavy charts and history are built when the overview opens.
 overviewDirty=true;renderOverviewIfActive();
 for(const el of document.querySelectorAll('[data-ra-kpi]'))el.onclick=()=>{
  const scoped=!!el.closest('#ra-overview-kpis')&&!!raCohort.day,ids=scoped?new Set(raCohortRows(state.rows).map(r=>String(r.protocol))):null;
  if(el.dataset.raKpi==='__tmt'){const now=Date.now();raOpenDrill('Tempo médio por tratativa · registros válidos',r=>(!ids||ids.has(String(r.protocol)))&&raTmtSeconds(r,now)!==null);return;}
  state.filters={};state.query='';state.chartDrill=ids?{label:(raCohort.type==='treated'?'Tratativas':'Aberturas')+' · '+raDashDayLabel(raCohort.day),test:r=>ids.has(String(r.protocol))}:null;
  if(el.dataset.raKpi)state.filters['Situação']=el.dataset.raKpi;
  state.page=0;window.switchTab('v20-reanalise');renderControls();renderTable();
 };
}
function filterValues(key,row){if(key==='Criticidade')return critical(row);if(key==='Situação')return status(row);if(key==='Operador atribuído')return historyMerge.portfolioLabel(row)||state.candidates.find(x=>x.id===historyMerge.portfolioOwner(row))?.full_name||(historyMerge.portfolioOwner(row)?'Operador não identificado':'Não distribuído');return String(row.source[key]||'');}
function matches(r){if(state.chartDrill&&!state.chartDrill.test(r))return false;if(state.query&&!norm(allFields.map(k=>r.source[k]).join(' ')).includes(norm(state.query)))return false;return Object.entries(state.filters).every(([k,v])=>!v||(k==='Situação'&&v==='Pendente'?(isPending(r)):k==='Situação'&&v==='Vencido'?(isPending(r)&&r.deadline_at&&Date.parse(r.deadline_at)<Date.now()):k==='Situação'&&v==='Distribuído'?!!r.assigned_to:k==='Situação'&&v==='Concluído no SIGO'?isClosed(r):k==='Situação'&&v==='A conferir'?needsReview(r):k==='Situação'&&['Procedente','Improcedente'].includes(v)?r.outcome===v:filterValues(k,r)===v))}
function filterMarkup(key){
 const options=key==='Situação'?['Pendente','Não distribuído','Distribuído','Tratado','Concluído no SIGO','A conferir','Procedente','Improcedente','Vencido']:
  Array.from(new Set(state.rows.map(r=>filterValues(key,r)).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'pt-BR'));
 if(options.length>300)return '<label class="dist-field"><span>'+esc(key)+'</span><input type="text" data-ra-key="'+esc(key)+'" value="'+esc(state.filters[key]||'')+'" placeholder="Valor exato"></label>';
 return '<label class="dist-field"><span>'+esc(key)+'</span><select data-ra-key="'+esc(key)+'"><option value="">Todos</option>'+
   options.map(v=>'<option value="'+esc(v)+'" '+(state.filters[key]===v?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
}
function filterSummary(){
 const count=Object.values(state.filters).filter(Boolean).length+(state.query?1:0)+(state.chartDrill?1:0);
 const target=$('ra-filter-summary');if(target)target.textContent=count?count+' filtro(s) ativo(s)':'Nenhum filtro aplicado';
}
function renderControls(){
 const root=$('ra-controls');if(!root)return;
 const quick=['Situação','Operadora','UF','Criticidade'];
 const full=[...fields,...(canManage()?extra:[]),'Criticidade','Situação',...(canManage()?['Operador atribuído']:[])];
 const additional=full.filter(x=>!quick.includes(x));
 root.innerHTML=(state.chartDrill?'<div class="v20-notice ra-drill-notice">Gráfico selecionado: <b>'+esc(state.chartDrill.label)+'</b> <button type="button" class="dist-btn" id="ra-drill-clear">Remover filtro do gráfico</button></div>':'')+'<div class="ra-panel-heading"><div><h3>'+(own()?'Filtros da minha carteira':'Protocolos disponíveis')+'</h3><p>'+(own()?'Localize protocolos e acompanhe as suas tratativas.':'Filtre pela base de origem, selecione os registros e defina os responsáveis.')+'</p></div>'+
  '<div class="ra-panel-actions"><button class="dist-btn" id="ra-clear" type="button">Limpar filtros</button>'+
  (canManage()?'<button class="dist-btn" id="ra-export" type="button">Exportar carteira XLSX</button>':'')+'</div></div>'+
  '<div class="ra-quick-filters"><label class="dist-field"><span>Buscar protocolo ou assunto</span><input id="ra-query" type="search" placeholder="Número, motivo ou assunto..." value="'+esc(state.query)+'"></label>'+
  quick.map(filterMarkup).join('')+'</div>'+
  '<div class="ra-filter-actions"><details class="ra-more-filters" id="ra-more"><summary>Mostrar todos os filtros da planilha</summary>'+
  '<div class="ra-filter-grid">'+additional.map(filterMarkup).join('')+'</div></details>'+
  '<span class="ra-active-filter-count" id="ra-filter-summary">Nenhum filtro aplicado</span></div>'+
  (canManage()?'<div class="v199-entry v110-entry ra-distribution-entry"><div><strong>Distribuição de protocolos</strong>'+
   '<p>Escolha as demandas e distribua igualmente entre operadores SAC Reanálise.</p></div>'+
   '<div class="v110-entry-buttons"><span class="ra-selected-pill" id="ra-selected">0 selecionados</span>'+
   '<button class="dist-btn" id="ra-select-all" type="button">Selecionar todos filtrados</button>'+
   '<button class="dist-btn" id="ra-unselect" type="button">Desmarcar</button>'+
   '<button class="dist-btn primary" id="ra-open-distribution" type="button" disabled>Distribuição</button></div></div>'+(!state.candidates.length?'<div class="ra-no-operators" role="status"><strong>Não há operadores elegíveis para receber SAC Reanálise.</strong> Os registros podem ser selecionados, mas a atribuição requer usuários com perfil <b>Operador - SAC Reanálise</b>, situação Ativo/Promovido e, quando aplicável, vínculo com a equipe. Clique em <b>Distribuição</b> para ver como habilitar.</div>':'')+
   '<dialog id="ra-distribution-modal" class="ra-modal" aria-labelledby="ra-dist-title">'+
   '<div class="ra-modal-heading"><div><h3 id="ra-dist-title">Distribuição SAC Reanálise</h3><p>Confirme a seleção antes de atribuir protocolos.</p></div>'+
   '<button class="dist-btn" type="button" id="ra-close-distribution">Fechar</button></div>'+
   '<div class="ra-distribution-step"><strong><span class="ra-step-number">1</span> Protocolos selecionados</strong>'+
   '<div class="ra-selected-box" id="ra-modal-selected">Nenhum protocolo selecionado</div></div>'+
   '<div class="ra-distribution-step"><strong><span class="ra-step-number">2</span> Operadores responsáveis</strong>'+(!state.candidates.length?'<div class="ra-no-operators ra-no-operators-modal" role="alert"><strong>Nenhum operador SAC Reanálise disponível.</strong> Verifique em Configurações → Gestão de usuários o perfil <b>Operador - SAC Reanálise</b>, a situação <b>Ativo/Promovido</b> e a vinculação à equipe responsável. Após o cadastro ou ajuste, volte à Distribuição e clique em <b>Atualizar carteira</b>.</div>':'')+
   '<label class="v20-field">Pesquisar operador<input id="ra-operator-search" type="search" placeholder="Digite o nome do operador" '+(!state.candidates.length?'disabled':'')+'></label>'+
   '<div class="v20-field">Selecione um ou mais operadores<div id="ra-operator-checks" role="group" aria-label="Operadores responsáveis">'+(state.candidates.length?'<label><input type="checkbox" id="ra-check-all">Selecionar todos os filtrados</label>'+state.candidates.map(o=>'<label data-ra-check-row><input type="checkbox" data-ra-check value="'+esc(o.id)+'"><span>'+esc(o.full_name)+'</span></label>').join(''):'<span class="v20-muted">Nenhum operador elegível.</span>')+'</div><div id="ra-operator-count" aria-live="polite">0 operadores selecionados</div></div>'+
   '<span class="v20-muted">Os protocolos serão divididos em quantidades equivalentes.</span></div>'+
   '<div class="ra-distribution-step"><strong><span class="ra-step-number">3</span> Conferência da distribuição</strong>'+
   '<div id="ra-assign-preview" class="sri-assign-preview" aria-live="polite"></div><label class="ra-safeguard"><input type="checkbox" id="ra-redistribute"><span>Permitir redistribuição de demandas já atribuídas</span></label><p class="v20-muted">Desmarcado: protege protocolos que já possuem responsável. Tratados e concluídos na origem nunca podem ser redistribuídos.</p></div>'+
   '<div class="ra-modal-actions">'+(!state.candidates.length&&['admin','manager'].includes(state.profile.role)?'<button class="dist-btn" type="button" id="ra-go-users">Gestão de usuários</button>':'')+'<button class="dist-btn" type="button" id="ra-cancel-distribution">Cancelar</button>'+
   '<button class="dist-btn primary" id="ra-assign" type="button" disabled>Confirmar distribuição</button></div></dialog>':'');
 $('ra-query').oninput=e=>{state.query=e.target.value;state.page=0;filterSummary();renderTable()};
 $('ra-clear').onclick=()=>{state.filters={};state.query='';state.chartDrill=null;state.page=0;renderControls();renderTable()};if($('ra-drill-clear'))$('ra-drill-clear').onclick=()=>{state.chartDrill=null;state.page=0;renderControls();renderTable()};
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
  $('ra-select-all').onclick=()=>{state.rows.filter(matches).filter(r=>isPending(r)).forEach(r=>state.selected.add(r.protocol));renderTable()};
  $('ra-unselect').onclick=()=>{state.selected.clear();renderTable()};
  $('ra-open-distribution').onclick=()=>{if(!state.selected.size)return;const d=$('ra-distribution-modal');$('ra-modal-selected').textContent=fmt(state.selected.size)+' protocolos selecionados para atribuição';$('ra-redistribute').checked=false;updateSelectionUI();d.showModal()};
  $('ra-close-distribution').onclick=()=>{if(!state.assigning)$('ra-distribution-modal')?.close()};
  $('ra-cancel-distribution').onclick=()=>{if(!state.assigning)$('ra-distribution-modal')?.close()};
  $('ra-distribution-modal').oncancel=e=>{if(state.assigning)e.preventDefault()};
  if($('ra-go-users'))$('ra-go-users').onclick=()=>{$('ra-distribution-modal')?.close();window.switchTab('v20-settings');document.querySelector('[data-v20="settingsUsers"]')?.click()};
  $('ra-assign').onclick=()=>assign();
  $('ra-operator-search').oninput=e=>{const term=norm(e.target.value);for(const row of $('ra-operator-checks').querySelectorAll('[data-ra-check-row]'))row.hidden=!norm(row.textContent).includes(term);updateSelectionUI();};
  $('ra-operator-checks').onchange=e=>{if(e.target.id==='ra-check-all'){for(const row of $('ra-operator-checks').querySelectorAll('[data-ra-check-row]:not([hidden])'))row.querySelector('input').checked=e.target.checked;}updateSelectionUI();};
  $('ra-redistribute').onchange=updateSelectionUI;
  updateSelectionUI();
 }
}
function updateSelectionUI(){
 const number=state.selected.size;
 if($('ra-selected'))$('ra-selected').textContent=fmt(number)+(number===1?' selecionado':' selecionados');
 if($('ra-open-distribution'))$('ra-open-distribution').disabled=!number;
 if($('ra-assign'))renderAssignPreview();
 if($('ra-modal-selected'))$('ra-modal-selected').textContent=fmt(number)+(number===1?' protocolo selecionado':' protocolos selecionados')+' para atribuição';
}
function selectedOperators(){return [...($('ra-operator-checks')?.querySelectorAll('[data-ra-check]:checked')||[])].map(e=>e.value)}
function assignmentPreview(){
 const ids=[...state.selected],ops=selectedOperators(),byId=new Map(state.rows.map(r=>[r.protocol,r])),rows=ids.map(id=>byId.get(id)).filter(Boolean),allow=!!$('ra-redistribute')?.checked;
 const blocked=ids.length-rows.length+rows.filter(r=>!isPending(r)||(!allow&&r.assigned_to)).length;
 const fresh=rows.filter(r=>!r.assigned_to&&isPending(r)).length;
 const reassigned=rows.filter(r=>r.assigned_to&&isPending(r)).length;
 const ordered=rows.slice().sort((a,b)=>String(a.opened_at||'').localeCompare(String(b.opened_at||''))||String(a.protocol).localeCompare(String(b.protocol),'en',{numeric:false}));
 const load=new Map(),delta=new Map(),incoming=new Map();
 for(const r of state.rows)if(r.assigned_to&&isPending(r))load.set(r.assigned_to,(load.get(r.assigned_to)||0)+1);
 if(!blocked&&ops.length)ordered.forEach((r,i)=>{const target=ops[i%ops.length];incoming.set(target,(incoming.get(target)||0)+1);if(r.assigned_to)delta.set(r.assigned_to,(delta.get(r.assigned_to)||0)-1);delta.set(target,(delta.get(target)||0)+1)});
 return {ids,ops,blocked,fresh,reassigned,load,delta,incoming,allow};
}
function renderAssignPreview(){
 const p=assignmentPreview(),container=$('ra-assign-preview'),all=$('ra-check-all');if(all){const visible=[...$('ra-operator-checks').querySelectorAll('[data-ra-check-row]:not([hidden]) input')];all.checked=visible.length>0&&visible.every(e=>e.checked);all.indeterminate=visible.some(e=>e.checked)&&!all.checked;all.disabled=!visible.length;}
 if($('ra-operator-count'))$('ra-operator-count').textContent=p.ops.length+' de '+state.candidates.length+' operadores selecionados';
 $('ra-assign').disabled=state.assigning||!p.ids.length||!p.ops.length||!!p.blocked;
 if(!container)return;
 const metric=(label,n)=>'<div>'+label+'<strong>'+fmt(n)+'</strong></div>';
 let html='<div class="sri-assign-metrics">'+metric('Selecionados',p.ids.length)+metric('Novas atribuições',p.fresh)+metric('Já atribuídos',p.reassigned)+metric('Bloqueados',p.blocked)+'</div>';
 if(p.blocked)html+='<div class="sri-assign-alert">A seleção contém protocolos bloqueados. Remova os protegidos ou habilite a redistribuição somente para pendentes já atribuídos. A seleção inteira não será enviada enquanto houver bloqueio.</div>';
 if(p.ops.length&&!p.blocked){html+='<div class="sri-assign-table"><table><thead><tr><th>Operador</th><th>Atual</th><th>A receber</th><th>Final estimada</th></tr></thead><tbody>'+p.ops.map(id=>'<tr><td>'+esc(state.candidates.find(o=>o.id===id)?.full_name||id)+'</td><td>'+fmt(p.load.get(id)||0)+'</td><td>'+fmt(p.incoming.get(id)||0)+'</td><td>'+fmt((p.load.get(id)||0)+(p.delta.get(id)||0))+'</td></tr>').join('')+'</tbody></table></div><small>Estimativa de pendências na carteira carregada. A confirmação revalida os protocolos e a elegibilidade no servidor.</small>';}
 if(p.allow)html+='<div class="sri-assign-alert">Redistribuição habilitada: pendências já atribuídas poderão mudar de responsável.</div>';
 container.innerHTML=html;
}
function sourceDisplay(row,key){
 const value=String(row.source[key]??'');
 if(!value)return '—';
 if(dates.has(key)&&/^\d{4}-\d{2}-\d{2}/.test(value)){
  return value.slice(8,10)+'/'+value.slice(5,7)+'/'+value.slice(0,4)+(value.length>10&&key!=='Data Abertura'?' '+value.slice(11,16):'');
 }
 return value;
}
function raStatus(row){return isTreated(row)?'Tratado':isClosed(row)?'Concluído no SIGO':needsReview(row)?'A conferir':own()?'Pendente':status(row)}
function raStatusBadge(row){
 const label=raStatus(row),tone=isTreated(row)?'treated':isClosed(row)?'closed':'pending',symbol=isTreated(row)?'✓':isClosed(row)?'✓':'◷';
 return '<span class="ra-status ra-status-'+tone+'"><span aria-hidden="true">'+symbol+'</span>'+esc(label)+'</span>';
}
function raQuickTabs(){
 const m=metrics(state.rows),value=state.filters['Situação']||'';
 return '<div class="ra-quick-tabs" role="group" aria-label="Filtrar minha carteira">'+[['','Todos',m.total],['Pendente','Pendentes',m.pending],['Tratado','Tratados',m.treated]].map(([v,label,count])=>'<button type="button" class="ra-quick-tab '+(value===v?'active':'')+'" aria-pressed="'+(value===v)+'" data-ra-quick="'+esc(v)+'">'+label+' <b>'+fmt(count)+'</b></button>').join('')+'</div>';
}
function raRefreshMarkup(){return '<button type="button" id="ra-refresh" class="dist-btn ra-refresh-btn"><span class="ra-refresh-icon" aria-hidden="true">↻</span><span class="ra-refresh-label">Atualizar carteira</span></button>'}

function renderTable(){
 const root=$('ra-table');if(!root)return;
 const rr=state.rows.filter(matches).sort((a,b)=>Number(isTreated(a))-Number(isTreated(b))||+new Date(a.opened_at)-+new Date(b.opened_at));
 const max=Math.max(0,Math.ceil(rr.length/50)-1);
 state.page=Math.max(0,Math.min(max,state.page));
 const visible=rr.slice(state.page*50,state.page*50+50),mg=canManage(),full=state.showAllColumns;
 const compact=['Nº do Registro','Operadora','Motivo','Assunto','Data Hora Abertura','Data Limite Conclusão'];
 const columns=full?fields:compact;
 const selectable=visible.filter(r=>isPending(r));
 root.innerHTML='<div class="ra-table-heading"><div><strong>'+(own()?'Minha carteira de protocolos':'Carteira operacional')+'</strong><span>'+fmt(rr.length)+' registro(s) conforme os filtros • detalhes disponíveis em Consultar/Tratar</span></div>'+
  '<div class="ra-table-tools">'+(own()?'<span class="ra-updated" id="ra-updated" role="status"></span>'+raRefreshMarkup():'')+
  '<button type="button" class="dist-btn" id="ra-columns-toggle" aria-pressed="'+full+'">'+(full?'Mostrar colunas essenciais':'Mostrar todas as colunas')+'</button></div></div>'+
  (own()?raQuickTabs():'')+
  (rr.length?'<div class="ra-table-wrap" role="region" aria-label="Tabela de protocolos SAC Reanálise" tabindex="0">'+
   '<table class="v20-table"><thead><tr>'+
   (mg?'<th><input type="checkbox" id="ra-check-page" aria-label="Selecionar todos os protocolos da página"></th>':'')+
   columns.map(x=>'<th>'+esc(x)+'</th>').join('')+
   (mg?'<th>Operador atribuído</th>':'')+
   '<th>Criticidade</th>'+
   (full?'<th>Tempo</th>':'')+
   '<th>Situação</th>'+
   (full?'<th>Resultado</th>':'')+
   '<th>Ação</th></tr></thead><tbody>'+
   visible.map(r=>'<tr class="'+(isTreated(r)?'ra-row-treated':'')+'">'+
    (mg?'<td><input type="checkbox" aria-label="Selecionar '+esc(r.protocol)+'" data-ra-select="'+esc(r.protocol)+'" '+(state.selected.has(r.protocol)?'checked':'')+' '+(!isPending(r)?'disabled':'')+'></td>':'')+
    columns.map(key=>{
      const val=sourceDisplay(r,key);
      if(key==='Nº do Registro')return '<td class="ra-protocol">'+esc(val)+'</td>';
      if(key==='Assunto'&&!full)return '<td class="ra-subject">'+esc(val)+'<small>'+esc(sourceDisplay(r,'SubAssunto'))+'</small></td>';
      return '<td title="'+esc(val)+'">'+esc(val)+'</td>';
    }).join('')+
    (mg?'<td>'+esc(filterValues('Operador atribuído',r))+'</td>':'')+
    '<td>'+critHTML(r)+(full?'':'<small style="display:block;margin-top:4px;color:#7a90aa">'+esc(mins(r))+'</small>')+'</td>'+
    (full?'<td>'+esc(mins(r))+'</td>':'')+
    '<td>'+raStatusBadge(r)+'</td>'+
    (full?'<td>'+esc(r.outcome||'—')+'</td>':'')+
    '<td><button type="button" class="dist-btn '+(own()&&isPending(r)?'primary':'')+'" data-ra-open="'+esc(r.protocol)+'">'+(own()&&isPending(r)?'Tratar':'Consultar')+'</button></td></tr>').join('')+
   '</tbody></table></div>':
   '<div class="ra-empty-state"><strong>Nenhum protocolo encontrado</strong>'+(own()?'Revise os filtros ou atualize sua carteira.':'Revise os filtros ou importe uma extração SAC Reanálise para iniciar.')+'</div>')+
  '<div class="ra-table-footer"><span>Exibindo '+(rr.length?fmt(state.page*50+1)+'–'+fmt(Math.min(rr.length,(state.page+1)*50)):'0')+' de '+fmt(rr.length)+' protocolos</span>'+
  '<div class="ra-pagination"><button type="button" class="dist-btn" id="ra-prev" '+(!state.page?'disabled':'')+'>Anterior</button><span>Página '+(state.page+1)+' de '+(max+1)+'</span>'+
  '<button type="button" class="dist-btn" id="ra-next" '+(state.page>=max?'disabled':'')+'>Próxima</button></div></div>';
 $('ra-columns-toggle').onclick=()=>{state.showAllColumns=!state.showAllColumns;renderTable();$('ra-columns-toggle')?.focus()};
 if(own()){if($('ra-refresh'))$('ra-refresh').onclick=manualRefresh;root.querySelectorAll('[data-ra-quick]').forEach(btn=>btn.onclick=()=>{const value=btn.dataset.raQuick;state.filters['Situação']=value;state.page=0;renderControls();renderTable();[...root.querySelectorAll('[data-ra-quick]')].find(b=>b.dataset.raQuick===value)?.focus()})}updateRefreshButton();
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
// Revalida a seleção no banco antes de gravar, sem depender da fotografia da tela.
async function validateLiveAssignment(preview,client){
 const live=new Map(),before=new Map(state.rows.map(r=>[r.protocol,r]));
 for(let i=0;i<preview.ids.length;i+=100){
  const {data,error}=await client.from('sri_ra_protocols').select('protocol,assigned_to,assigned_at,treated_at,outcome,historical,last_import_id,source').in('protocol',preview.ids.slice(i,i+100));
  if(error)throw Error('Não foi possível conferir a situação atual dos protocolos. '+error.message);
  for(const r of data||[])live.set(r.protocol,r);
 }
 const problems=[];
 for(const id of preview.ids){
  const row=live.get(id),old=before.get(id);
  if(!row||!old)problems.push(id+' — não está mais disponível');
  else if(!isPending(row))problems.push(id+' — '+status(row));
  else if(row.assigned_to!==old.assigned_to||row.assigned_at!==old.assigned_at)problems.push(id+' — distribuição alterada por outro usuário');
  else if(row.assigned_to&&!preview.allow)problems.push(id+' — já distribuído');
 }
 if(problems.length){
  const shown=problems.slice(0,5).join('; '),extra=problems.length>5?' e mais '+fmt(problems.length-5):'';
  throw Error('A carteira foi alterada desde a última atualização. '+shown+extra+'. Nenhum protocolo foi redistribuído; revise a seleção atualizada.');
 }
}
async function assignmentResult(epoch,message,kind){
 if(epoch!==state.epoch)return;
 $('ra-distribution-modal')?.close();
 state.selected.clear();
 let refreshed=false;
 try{refreshed=await refresh()}catch(_){}
 if(epoch!==state.epoch)return;
 if(!refreshed){renderTable();message+=' Não foi possível atualizar a carteira; clique em Atualizar carteira antes de tentar novamente.';}
 raNotice(message,kind);
 $('ra-message')?.scrollIntoView?.({block:'nearest'});
}
async function assign(){
 if(state.assigning)return;
 const preview=assignmentPreview(),ids=preview.ids,ops=preview.ops;
 if(!ids.length||!ops.length||preview.blocked)return;
 if(!confirm('Distribuir '+ids.length+' protocolos igualmente entre '+ops.length+' operador(es)?'))return;
 const b=$('ra-assign'),e=state.epoch,client=state.client;
 const controls=[...($('ra-distribution-modal')?.querySelectorAll('button,input')||[])].map(el=>[el,el.disabled]);
 state.assigning=true;for(const [el] of controls)el.disabled=true;b.disabled=true;
 try{
  await validateLiveAssignment(preview,client);
  if(e!==state.epoch)return;
  const n=await rpc('sri_ra_assign',{p_protocols:ids,p_users:ops,p_redistribute:preview.allow});
  if(e!==state.epoch)return;
  await assignmentResult(e,fmt(n)+' protocolos distribuídos.','success');
 }catch(err){
  if(e!==state.epoch)return;
  // A operação pode ter sido recusada entre a conferência e a gravação.
  let detail=String(err?.message||err);
  if(/Registro indisponível|Registro concluído na origem/.test(detail)){
   try{await validateLiveAssignment(preview,client)}catch(latest){detail=String(latest?.message||latest);}
  }
  await assignmentResult(e,'Não foi possível confirmar a distribuição. '+detail,'error');
 }finally{
  if(e===state.epoch){state.assigning=false;for(const [el,disabled] of controls)if(el.isConnected)el.disabled=disabled;updateSelectionUI();}
 }
}
/* Seleção de área: consulta local, ordem pt-BR e código validado separadamente do texto. */
function raAreaOptions(areas,query=''){
 const q=norm(query).trim();
 return [...areas].filter(a=>a&&a.code!=null&&a.name!=null).filter(a=>!q||norm(a.name+' '+a.code).includes(q))
  .sort((a,b)=>String(a.name).localeCompare(String(b.name),'pt-BR',{sensitivity:'base'})||String(a.code).localeCompare(String(b.code),'pt-BR'));
}
function raAreaPicker(root,areas){
 root.innerHTML='<div class="ra-field"><label for="ra-area-search">Área responsável <span aria-hidden="true">*</span></label><div class="ra-combobox"><div class="ra-combo-input"><span aria-hidden="true">⌕</span><input id="ra-area-search" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ra-area-list" aria-describedby="ra-area-hint" autocomplete="off" placeholder="Pesquisar área por nome ou código..." required><button type="button" class="ra-combo-clear" id="ra-area-clear" aria-label="Limpar área">×</button></div><input id="ra-area" type="hidden" value=""><div id="ra-area-list" class="ra-area-list" role="listbox" aria-label="Áreas disponíveis" hidden></div></div><small id="ra-area-hint" class="ra-field-hint">Selecione uma área da lista.</small></div>';
 const input=$('ra-area-search'),list=$('ra-area-list'),hidden=$('ra-area'),hint=$('ra-area-hint'),clear=$('ra-area-clear');
 let visible=[],active=-1;
 function close(){list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');active=-1}
 function mark(index){
  active=index;
  const opts=list.querySelectorAll('[role="option"]');
  opts.forEach((el,i)=>{el.classList.toggle('active',i===index);el.setAttribute('aria-selected',String(i===index))});
  if(index>=0&&opts[index]){input.setAttribute('aria-activedescendant',opts[index].id);opts[index].scrollIntoView({block:'nearest'})}else input.removeAttribute('aria-activedescendant');
 }
 function choose(a){
  if(!a||!areas.some(x=>String(x.code)===String(a.code)))return;
  hidden.value=String(a.code);input.value=String(a.code)+' - '+String(a.name);input.setCustomValidity('');hint.textContent='Área selecionada: '+a.name+' ('+a.code+')';hint.classList.add('ra-field-valid');close();input.focus({preventScroll:true});
 }
 function paint(query){
  visible=raAreaOptions(areas,query);active=-1;input.removeAttribute('aria-activedescendant');
  list.innerHTML=visible.length?visible.map((a,i)=>'<div role="option" id="ra-area-option-'+i+'" aria-selected="false" data-ra-area-index="'+i+'" class="ra-area-option"><strong>'+esc(a.code)+' - '+esc(a.name)+'</strong></div>').join(''):'<div class="ra-area-empty">Nenhuma área encontrada.</div>';
  list.hidden=false;input.setAttribute('aria-expanded','true');
  hint.textContent=visible.length+' área(s) encontrada(s)';hint.classList.remove('ra-field-valid');
 }
 function invalidate(){hidden.value='';input.setCustomValidity(input.value.trim()?'Selecione uma área válida na lista.':'');hint.classList.remove('ra-field-valid')}
 input.addEventListener('input',()=>{invalidate();paint(input.value)});
 input.addEventListener('focus',()=>{if(!hidden.value)paint(input.value)});
 input.addEventListener('click',()=>{if(list.hidden)paint(hidden.value?'':input.value)});
 clear.onclick=()=>{input.value='';invalidate();paint('');input.focus()};
 list.addEventListener('pointerdown',e=>{if(e.target.closest('[data-ra-area-index]'))e.preventDefault()});
 list.addEventListener('click',e=>{const opt=e.target.closest('[data-ra-area-index]');if(opt)choose(visible[Number(opt.dataset.raAreaIndex)])});
 input.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();close();return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();if(list.hidden)paint(hidden.value?'':input.value);
   if(visible.length)mark(active<0?(e.key==='ArrowDown'?0:visible.length-1):(active+(e.key==='ArrowDown'?1:-1)+visible.length)%visible.length);
  }else if(e.key==='Enter'&&!list.hidden){
   e.preventDefault();if(active>=0)choose(visible[active]);else if(visible.length===1)choose(visible[0]);
  }else if(e.key==='Tab')close();
 });
 root.addEventListener('focusout',()=>{setTimeout(()=>{if(!root.contains(document.activeElement))close()},0)});
}
function raReasonPicker(root,areas){
 root.innerHTML='<div class="ra-field"><label for="ra-reason-search">Motivo da improcedência <span aria-hidden="true">*</span></label><div class="ra-combobox"><div class="ra-combo-input"><span aria-hidden="true">⌕</span><input id="ra-reason-search" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ra-reason-list" aria-describedby="ra-reason-hint" autocomplete="off" placeholder="Pesquisar motivo por palavras-chave ou código..." required><button type="button" class="ra-combo-clear" id="ra-reason-clear" aria-label="Limpar motivo">×</button></div><input id="ra-reason" type="hidden" value=""><div id="ra-reason-list" class="ra-area-list" role="listbox" aria-label="Motivos disponíveis" hidden></div></div><small id="ra-reason-hint" class="ra-field-hint">Selecione um motivo da lista.</small></div><div id="ra-other-field"></div>';
 const input=$('ra-reason-search'),list=$('ra-reason-list'),hidden=$('ra-reason'),hint=$('ra-reason-hint'),clear=$('ra-reason-clear');
 let visible=[],active=-1;
 function toggleOther(code){const target=$('ra-other-field');if(code!=='22'){target.replaceChildren();return;}if($('ra-observation'))return;target.innerHTML='<div class="ra-field"><label for="ra-observation">Observação / justificativa *</label><textarea id="ra-observation" required maxlength="4000" placeholder="Descreva a justificativa da improcedência..."></textarea><small id="ra-count" class="ra-field-hint">0 / 4000 caracteres</small></div>';$('ra-observation').oninput=()=>{$('ra-count').textContent=$('ra-observation').value.length+' / 4000 caracteres';};}

 function close(){list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');active=-1}
 function mark(index){
  active=index;
  const opts=list.querySelectorAll('[role="option"]');
  opts.forEach((el,i)=>{el.classList.toggle('active',i===index);el.setAttribute('aria-selected',String(i===index))});
  if(index>=0&&opts[index]){input.setAttribute('aria-activedescendant',opts[index].id);opts[index].scrollIntoView({block:'nearest'})}else input.removeAttribute('aria-activedescendant');
 }
 function choose(a){
  if(!a||!areas.some(x=>String(x.code)===String(a.code)))return;
  hidden.value=String(a.code);toggleOther(hidden.value);input.value=String(a.code)+' - '+String(a.name);input.setCustomValidity('');hint.textContent='Motivo selecionado: '+a.name+' ('+a.code+')';hint.classList.add('ra-field-valid');close();input.focus({preventScroll:true});
 }
 function paint(query){
  visible=window.sriRaReasons.search(query);active=-1;input.removeAttribute('aria-activedescendant');
  list.innerHTML=visible.length?visible.map((a,i)=>'<div role="option" id="ra-reason-option-'+i+'" aria-selected="false" data-ra-reason-index="'+i+'" class="ra-area-option"><strong>'+esc(a.code)+' - '+esc(a.name)+'</strong></div>').join(''):'<div class="ra-area-empty">Nenhum motivo encontrado.</div>';
  list.hidden=false;input.setAttribute('aria-expanded','true');
  hint.textContent=visible.length+' motivo(s) encontrado(s)';hint.classList.remove('ra-field-valid');
 }
 function invalidate(){hidden.value='';toggleOther('');input.setCustomValidity(input.value.trim()?'Selecione um motivo válido na lista.':'');hint.classList.remove('ra-field-valid')}
 input.addEventListener('input',()=>{invalidate();paint(input.value)});
 input.addEventListener('focus',()=>{if(!hidden.value)paint(input.value)});
 input.addEventListener('click',()=>{if(list.hidden)paint(hidden.value?'':input.value)});
 clear.onclick=()=>{input.value='';invalidate();paint('');input.focus()};
 list.addEventListener('pointerdown',e=>{if(e.target.closest('[data-ra-reason-index]'))e.preventDefault()});
 list.addEventListener('click',e=>{const opt=e.target.closest('[data-ra-reason-index]');if(opt)choose(visible[Number(opt.dataset.raReasonIndex)])});
 input.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();close();return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();if(list.hidden)paint(hidden.value?'':input.value);
   if(visible.length)mark(active<0?(e.key==='ArrowDown'?0:visible.length-1):(active+(e.key==='ArrowDown'?1:-1)+visible.length)%visible.length);
  }else if(e.key==='Enter'&&!list.hidden){
   e.preventDefault();if(active>=0)choose(visible[active]);else if(visible.length===1)choose(visible[0]);
  }else if(e.key==='Tab')close();
 });
 root.addEventListener('focusout',()=>{setTimeout(()=>{if(!root.contains(document.activeElement))close()},0)});
}
function raModalDate(value){return value?dateFmt(value).replace(',',''):'—'}
function raFieldData(row,keys){return '<dl class="ra-detail-grid">'+keys.map(k=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(sourceDisplay(row,k))+'</dd></div>').join('')+'</dl>'}
function openModal(id){
 const row=state.rows.find(r=>r.protocol===id);if(!row)return;
 $('ra-modal')?.remove();
 const d=document.createElement('dialog');d.className='ra-modal ra-modern-modal';d.id='ra-modal';d.setAttribute('aria-labelledby','ra-modal-title');
 const editable=own()&&isPending(row),epoch=state.epoch;let saving=false,closing=false;
 const activeTrigger=document.activeElement;
 const title=editable?'Nova tratativa':'Consulta de protocolo';
 const result=row.outcome||(needsReview(row)?'A conferir · situação histórica não confirmada':'Ainda não tratado');
 const overview='<section class="ra-modal-section"><div class="ra-section-label"><span>01</span><div><h3>Dados do protocolo</h3><p>Informações da extração de origem</p></div></div>'+
 raFieldData(row,['Nº do Registro','Status Fechamento','Operadora','UF','Cidade Endereço','Código Usuário'])+
 '<div class="ra-detail-subtitle">Classificação da demanda</div>'+raFieldData(row,['Setor','Motivo','Assunto','SubAssunto'])+
 '<div class="ra-detail-subtitle">Datas e prazos</div>'+raFieldData(row,['Data Abertura','Data Hora Abertura','Data Limite Conclusão','Data Conclusão'])+'</section>';
 const treatment=editable?'<section class="ra-modal-section ra-treatment-section"><div class="ra-section-label"><span>02</span><div><h3>Registro da tratativa</h3><p>Preencha os campos obrigatórios para concluir.</p></div></div><form id="ra-form"><div class="ra-field"><label for="ra-login">Login SIGO que realizou a abertura <span aria-hidden="true">*</span></label><input id="ra-login" required maxlength="100" placeholder="Informe o login SIGO" autocomplete="off"></div><fieldset class="ra-outcome-group"><legend>Resultado da análise *</legend><div class="ra-outcome-grid"><label class="ra-outcome-option ra-outcome-proc"><input type="radio" name="ra-outcome-choice" value="Procedente" required><span class="ra-outcome-symbol" aria-hidden="true">✓</span><span><strong>Procedente</strong><small>Indique a área responsável</small></span></label><label class="ra-outcome-option ra-outcome-improc"><input type="radio" name="ra-outcome-choice" value="Improcedente" required><span class="ra-outcome-symbol" aria-hidden="true">×</span><span><strong>Improcedente</strong><small>Selecione o motivo</small></span></label></div></fieldset><div id="ra-condition" class="ra-condition"></div><div id="ra-form-msg" class="ra-form-message" role="alert"></div></form></section>':
 '<section class="ra-modal-section ra-result-section"><div class="ra-section-label"><span>02</span><div><h3>Resultado da análise</h3><p>'+ (row.history_treatment?'Tratativa histórica importada':isTreated(row)?'Tratativa registrada no Intelligence':'Protocolo disponível apenas para consulta')+'</p></div></div>'+
 '<div class="ra-result-banner '+(row.outcome==='Procedente'?'ra-result-proc':row.outcome==='Improcedente'?'ra-result-improc':'')+'"><span aria-hidden="true">'+(isTreated(row)?'✓':'i')+'</span><div><small>Resultado registrado</small><strong>'+esc(result)+'</strong></div><small>'+esc(row.history_treatment&&!row.historical?.treatment_precise?(row.treated_at?dayKey(row.treated_at).split('-').reverse().join('/'):'Data da tratativa não informada'):raModalDate(row.treated_at))+'</small></div>'+
 '<dl class="ra-detail-grid ra-result-data">'+(row.history_treatment?'<div><dt>Auditor informado no histórico</dt><dd>'+esc(row.historical?.auditor_conflict?'Divergente entre versões':row.historical?.auditor||'—')+'</dd></div><div><dt>Operador atribuído</dt><dd>'+esc(filterValues('Operador atribuído',row))+'</dd></div>':'')+'<div><dt>Login SIGO de abertura</dt><dd>'+esc(row.origin_login||'—')+'</dd></div><div><dt>Área responsável</dt><dd>'+esc(state.areas.find(a=>a.code===row.area_code)?.name||row.area_code||row.historical?.sent_area||'—')+'</dd></div>'+(row.outcome==='Improcedente'?'<div class="ra-detail-wide"><dt>Motivo da improcedência</dt><dd>'+esc(row.reason_code?row.reason_code+' - '+window.sriRaReasons.label(row):(row.historical?.reason_text||'Histórico sem motivo padronizado'))+'</dd></div>':'')+'<div class="ra-detail-wide"><dt>Observação / justificativa</dt><dd>'+esc(window.sriRaReasons.observation(row)||'—')+'</dd></div></dl></section>';
 d.innerHTML='<header class="ra-modern-head"><div><span class="ra-modal-eyebrow">SAC REANÁLISE · '+esc(title.toUpperCase())+'</span><h2 id="ra-modal-title">Protocolo '+esc(row.protocol)+'</h2><div class="ra-modal-badges">'+critHTML(row)+raStatusBadge(row)+'<span class="ra-modal-time">'+esc(mins(row)==='—'?'Tempo não informado':mins(row)+' desde a abertura'+(isTreated(row)?' até a tratativa':''))+'</span></div></div><button type="button" class="ra-modal-close" id="ra-close" aria-label="Fechar modal">×</button></header>'+
 '<div class="ra-modal-body">'+overview+treatment+'<details class="ra-modal-section ra-history"><summary><span class="ra-section-label"><span>03</span><span><strong>Histórico de movimentações</strong><small>Acompanhe os eventos deste protocolo</small></span></span><span aria-hidden="true" class="ra-history-arrow">⌄</span></summary><div id="ra-event-list" role="status" class="ra-timeline">Carregando histórico…</div></details></div>'+
 '<footer class="ra-modern-footer"><span>'+ (editable?'* Campos obrigatórios':'Modo consulta · sem edição')+'</span><div><button type="button" class="dist-btn" id="ra-cancel">'+(editable?'Cancelar':'Fechar')+'</button>'+(editable?'<button type="submit" form="ra-form" class="dist-btn primary" id="ra-save">Concluir tratativa</button>':'')+'</div></footer>';
 document.body.append(d);
 function closeModal(){
  if(saving||closing)return;closing=true;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if(reduced){d.close();return}
  d.classList.add('ra-closing');setTimeout(()=>{if(d.isConnected&&d.open)d.close()},150);
 }
 d.showModal();$('ra-close').onclick=closeModal;$('ra-cancel').onclick=closeModal;
 d.addEventListener('cancel',e=>{e.preventDefault();closeModal()});
 d.addEventListener('close',()=>{d.remove();if(activeTrigger?.isConnected)activeTrigger.focus({preventScroll:true})});
 state.client.from('sri_ra_events').select('at,action,detail').eq('protocol',id).order('at').then(({data,error})=>{
  if(epoch!==state.epoch||!d.isConnected)return;
  $('ra-event-list').innerHTML=error?'<p>Não foi possível carregar o histórico.</p>':(data||[]).map(x=>'<div class="ra-timeline-item"><i aria-hidden="true"></i><div><strong>'+esc(({assigned:'Distribuição',reassigned:'Redistribuição',treated:'Tratativa concluída'}[x.action]||x.action))+'</strong><small>'+esc(raModalDate(x.at))+'</small>'+(x.detail?.outcome?'<span>'+esc(x.detail.outcome)+'</span>':'')+'</div></div>').join('')||'<p>Sem movimentações registradas.</p>';
 }).catch(()=>{if(epoch===state.epoch&&d.isConnected)$('ra-event-list').textContent='Não foi possível carregar o histórico.'});
 if(!editable)return;
 const form=$('ra-form'),btn=$('ra-save'),message=$('ra-form-msg');
 form.querySelectorAll('[name="ra-outcome-choice"]').forEach(el=>el.onchange=()=>{
  const root=$('ra-condition');message.textContent='';
  form.querySelectorAll('.ra-outcome-option').forEach(label=>label.classList.toggle('selected',label.querySelector('input').checked));
  if(el.value==='Procedente')raAreaPicker(root,state.areas);
  else{
   raReasonPicker(root,window.sriRaReasons.catalog);
  }
 });
 form.onsubmit=async e=>{
  e.preventDefault();if(saving||closing)return;
  const outcome=form.querySelector('[name="ra-outcome-choice"]:checked')?.value,login=$('ra-login').value.trim(),area=$('ra-area')?.value||null,reason=$('ra-reason')?.value||null,observation=$('ra-observation')?.value.trim()||null;
  if(!login){message.textContent='Informe o login SIGO.';$('ra-login').focus();return}
  if(!['Procedente','Improcedente'].includes(outcome)){message.textContent='Selecione o resultado da análise.';return}
  if(outcome==='Procedente'&&!state.areas.some(a=>String(a.code)===area)){message.textContent='Selecione uma área válida na lista.';$('ra-area-search')?.focus();return}
  if(outcome==='Improcedente'){const error=window.sriRaReasons.validate(reason,observation);if(error){message.textContent=error;(reason==='22'?$('ra-observation'):$('ra-reason-search'))?.focus();return}}
  saving=true;btn.disabled=true;btn.textContent='Salvando…';message.textContent='';$('ra-close').disabled=true;$('ra-cancel').disabled=true;d.setAttribute('aria-busy','true');
  try{
   await rpc('sri_ra_treat_v2',{p_protocol:id,p_login:login,p_outcome:outcome,p_area:outcome==='Procedente'?area:null,p_reason:outcome==='Improcedente'?reason:null,p_observation:outcome==='Improcedente'&&reason==='22'?observation:null});
  }catch(err){if(d.isConnected){message.textContent='Não foi possível concluir: '+String(err?.message||err);saving=false;btn.disabled=false;btn.textContent='Concluir tratativa';$('ra-close').disabled=false;$('ra-cancel').disabled=false;d.removeAttribute('aria-busy')}return}
  if(epoch!==state.epoch)return;
  saving=false;d.close();
  try{await refresh();raNotice('Tratativa registrada com sucesso.','success')}catch(err){raNotice('Tratativa registrada. Atualize a carteira para conferir a situação.','info')}
 };
}

function canDeleteOldImport(){return Boolean(['admin','manager'].includes(state.profile?.role));}
async function deleteOldImport(id){
 if(!canDeleteOldImport()||state.busy||state.refreshing||window.sriImportCenter?.isBusy())return;
 const sorted=[...state.imports].sort((a,b)=>Date.parse(a.imported_at)-Date.parse(b.imported_at));
 const item=sorted.find(i=>String(i.id)===String(id));
 if(!item||String(id)===String(sorted.at(-1)?.id))return;
 if(!confirm('Excluir somente o registro histórico de '+dateFmt(item.imported_at)+'? A carteira atual, os protocolos, as tratativas e o controle de importações por hora serão preservados.'))return;
 const epoch=state.epoch;state.busy=true;renderImportFileState();importHistory();
 try{
  await rpc('sri_ra_archive_history',{p_id:id});
  if(epoch!==state.epoch)return;
  state.imports=state.imports.filter(i=>String(i.id)!==String(id));
  importHistory();window.sriRefreshImportTicker?.();raNotice('Registro histórico excluído. Carteira preservada.','success');
 }catch(e){if(epoch===state.epoch)reportError(e);}
 finally{if(epoch===state.epoch){state.busy=false;renderImportFileState();importHistory();}}
}
function importHistory(){
 const root=$('ra-import-history');if(!root)return;
 const sorted=[...state.imports].sort((a,b)=>Date.parse(a.imported_at)-Date.parse(b.imported_at)),last=sorted.at(-1);
 const canDelete=canDeleteOldImport(),wasOpen=root.querySelector('details')?.open??false,disabled=state.busy||state.refreshing||window.sriImportCenter?.isBusy();
 const entries=canDelete?sorted:sorted.slice(-30);
 root.innerHTML='<p>Última atualização: <b>'+esc(last?dateFmt(last.imported_at):'Nenhuma')+'</b> · Consulte a disponibilidade no controle por hora.</p><details '+(wasOpen?'open':'')+'><summary>Histórico de importações ('+fmt(sorted.length)+')</summary>'+(canDelete?'<p>Exclua registros antigos individualmente. A extração mais recente e a carteira atual são preservadas.</p>':'')+'<div class="table-scroll"><table class="v20-table"><thead><tr><th>Horário</th><th>Arquivo</th><th>Novos</th><th>Atualizados</th><th>Aviso</th>'+(canDelete?'<th>Ações</th>':'')+'</tr></thead><tbody>'+entries.reverse().map(i=>'<tr><td>'+esc(dateFmt(i.imported_at))+'</td><td>'+esc(i.source_name)+'</td><td>'+fmt(i.new_count)+'</td><td>'+fmt(i.updated_count)+'</td><td>'+esc(i.incomplete?'Extração parcial':'')+' '+fmt(i.conflict_count)+' conflitos</td>'+(canDelete?'<td>'+(i.id===last?.id?'<span class="mini-pill">Mais recente</span>':'<button type="button" class="delete-single-snapshot" data-ra-delete-history="'+esc(String(i.id))+'" '+(disabled?'disabled':'')+'>Excluir</button>')+'</td>':'')+'</tr>').join('')+(!entries.length?'<tr><td colspan="'+(canDelete?6:5)+'">Nenhuma importação registrada.</td></tr>':'')+'</tbody></table></div><p id="ra-history-action-message" role="status"></p></details>';
 root.onclick=e=>{const b=e.target.closest('[data-ra-delete-history]');if(b&&!b.disabled)deleteOldImport(b.dataset.raDeleteHistory);};
}
function render(){if($('ra-title'))$('ra-title').textContent=own()?'Minha carteira — SAC Reanálise':'Distribuição SAC Reanálise';dashboard();renderControls();renderTable();importHistory();}
window.sriReanaliseRefreshHistorical=async()=>{if(state.profile&&!state.refreshing)return await refresh();return false;};
window.sriReanaliseReset=clear;
window.sriReanaliseAfterAuth=async(verified=null)=>{clear();const epoch=state.epoch;const c=await window.sriGetSupabaseClient();let profile=null;
 const identity=window.sriLocalIdentity;
 if(verified?.id&&verified.id===identity?.id&&verified.role===identity.role)profile={id:verified.id,role:verified.role};
 else{const {data,error}=await c.auth.getUser();if(error||!data.user||epoch!==state.epoch)return false;const p=await c.from('profiles').select('id,role').eq('id',data.user.id).single();if(p.error||epoch!==state.epoch)return false;profile=p.data;}
 if(epoch!==state.epoch)return false;if(!managers.has(profile.role)&&profile.role!=='operator_reanalise')return true;
 state.client=c;state.profile=profile;install();try{await refresh()}catch(err){reportError(err);return false}if(epoch!==state.epoch)return false;if(own())window.switchTab('v20-reanalise');return true;};
// Atualização automática da carteira do operador; não interfere na gestão ou na edição.
const RA_WALLET_REFRESH_MS=15000;
let manualRefreshRevision=0,autoWalletRequest=null;
function canAutoRefreshWallet(){
 const root=$('v20-reanalise'),focused=document.activeElement;
 return own()&&!!state.client&&!!root?.classList.contains('active')&&!document.hidden&&!state.busy&&!state.refreshing
  &&!document.querySelector('#ra-modal[open],#ra-distribution-modal[open]')
  &&!(focused&&root.contains(focused)&&focused.matches('input,select,textarea,[contenteditable=true]'));
}
function sameWalletRows(previous,next){
 if(previous===next)return true;
 if(previous.length!==next.length)return false;
 for(let i=0;i<previous.length;i++){
  if(previous[i]!==next[i]&&JSON.stringify(previous[i])!==JSON.stringify(next[i]))return false;
 }
 return true;
}
async function autoRefreshWallet(){
 if(!canAutoRefreshWallet()||autoWalletRequest?.epoch===state.epoch)return false;
 const request={epoch:state.epoch,revision:manualRefreshRevision,client:state.client,user:state.profile.id};autoWalletRequest=request;
 const stillCurrent=()=>request.epoch===state.epoch&&request.revision===manualRefreshRevision&&request.client===state.client&&request.user===state.profile?.id&&canAutoRefreshWallet();
 try{
  const rows=[];
  for(let start=0;;start+=500){
   const {data,error}=await request.client.from('sri_ra_protocols').select('*').eq('portfolio_operator_id',request.user).order('protocol',{ascending:true}).range(start,start+499);
   if(!stillCurrent())return false;
   if(error)throw Error(error.message);
   rows.push(...(data||[]).map(historyMerge.effective));if((data||[]).length<500)break;
  }
  if(!stillCurrent())return false;
  const changed=!sameWalletRows(state.rows,rows);
  state.lastUpdated=Date.now();
  if(changed){
   state.rows=rows;
   state.selected=new Set([...state.selected].filter(id=>rows.some(r=>r.protocol===id&&isPending(r))));
   render();
  }
  updateRefreshButton();
  return true;
 }catch(err){if(stillCurrent())console.warn('[SRI Reanálise] Atualização automática indisponível.',err?.message||String(err));return false;}
 finally{if(autoWalletRequest===request)autoWalletRequest=null;}
}
window.sriAutoRefresh.register('reanalysis-wallet',{interval:RA_WALLET_REFRESH_MS,priority:0,enabled:canAutoRefreshWallet,run:autoRefreshWallet});
// Na distribuição gerencial, atualizar periodicamente o estado real quando a tela estiver ociosa.
// Não recriar controles nem invalidar uma seleção/modal que esteja em uso.
let managerWalletRequest=null;
function canAutoRefreshManager(){
 const primary=$('v20-reanalise'),root=primary?.classList.contains('active')?primary:window.sriSharedOpsManagerRoot?.(),focused=document.activeElement;
 return canManage()&&!!state.client&&!!root?.classList.contains('active')&&!document.hidden&&!state.busy&&!state.refreshing&&!state.assigning&&!state.selected.size
  &&!document.querySelector('#ra-modal[open],#ra-distribution-modal[open]')
  &&!(focused&&root.contains(focused)&&focused.matches('input,select,textarea,button,[contenteditable=true]'));
}
// Compare only current operational assignments (narrow columns, no source payload).
// Historical projection may have an apparent owner/treatment different from the raw assignment.
function operationalOwner(row){return row.history_treatment?row.operational_assigned_to:row.assigned_to;}
function pendingAssignmentKey(row){
 return JSON.stringify([operationalOwner(row)||null,row.assigned_at||null,row.last_import_id??null,row.historical||null]);
}
function cachedPendingAssignments(rows){
 return new Map(rows.filter(r=>operationalOwner(r)&&(r.history_treatment||!r.treated_at)).map(r=>[r.protocol,pendingAssignmentKey(r)]));
}
async function readPendingAssignments(client,stillCurrent){
 const result=new Map();
 for(let start=0;;start+=500){
  const {data,error}=await client.from('sri_ra_protocols').select('protocol,assigned_to,assigned_at,last_import_id,historical').not('assigned_to','is',null).is('treated_at',null).order('protocol',{ascending:true}).range(start,start+499);
  if(!stillCurrent())return null;
  if(error)throw Error(error.message);
  for(const r of data||[])result.set(r.protocol,pendingAssignmentKey(r));
  if((data||[]).length<500)return result;
 }
}
async function latestActiveImport(client){
 const {data,error}=await client.from('sri_ra_imports').select('id').is('archived_at',null).order('id',{ascending:false}).limit(1);
 if(error)throw Error(error.message);
 return data?.[0]?.id==null?'':String(data[0].id);
}
function loadedImportId(imports){
 return imports.reduce((latest,row)=>String(row.id).localeCompare(latest,'en',{numeric:true})>0?String(row.id):latest,'');
}
async function readChangedManagerRows(client,ids,stillCurrent){
 const rows=[];
 for(let i=0;i<ids.length;i+=100){
  const {data,error}=await client.from('sri_ra_protocols').select('*').in('protocol',ids.slice(i,i+100));
  if(!stillCurrent())return null;
  if(error)throw Error(error.message);
  rows.push(...(data||[]).map(historyMerge.effective));
 }
 return rows;
}
async function autoRefreshManager(){
 if(!canAutoRefreshManager()||managerWalletRequest?.epoch===state.epoch)return false;
 const request={epoch:state.epoch,revision:manualRefreshRevision,client:state.client,user:state.profile.id};managerWalletRequest=request;
 const stillCurrent=()=>request.epoch===state.epoch&&request.revision===manualRefreshRevision&&request.client===state.client&&request.user===state.profile?.id&&canAutoRefreshManager();
 try{
  const cached=cachedPendingAssignments(state.rows);
  const [current,importId]=await Promise.all([readPendingAssignments(request.client,stillCurrent),latestActiveImport(request.client)]);
  if(!current||!stillCurrent())return false;
  // A new daily extraction can alter source fields for many protocols. Reload once per new extraction, not once per minute.
  if(importId!==loadedImportId(state.imports)){
   const imports=await pageRows('sri_ra_imports','id');
   if(!stillCurrent())return false;
   const rows=(await pageRows('sri_ra_protocols','protocol')).map(historyMerge.effective);
   if(!stillCurrent())return false;
   state.rows=rows;state.imports=imports;state.lastUpdated=Date.now();
   renderControls();renderTable();dashboard();importHistory();window.sriRefreshImportTicker?.();
   return true;
  }
  const changedIds=[...new Set([...cached.keys(),...current.keys()])].filter(id=>cached.get(id)!==current.get(id));
  if(!changedIds.length){state.lastUpdated=Date.now();return true;}
  const changedRows=await readChangedManagerRows(request.client,changedIds,stillCurrent);
  if(!changedRows||!stillCurrent())return false;
  const affected=new Set(changedIds);
  // If a reassignment moves a protocol outside the manager's RLS scope, it is absent in the scoped read.
  state.rows=[...state.rows.filter(r=>!affected.has(r.protocol)),...changedRows].sort((a,b)=>String(a.protocol).localeCompare(String(b.protocol),'en',{numeric:false}));
  state.lastUpdated=Date.now();renderControls();renderTable();dashboard();
  return true;
 }catch(err){if(stillCurrent())console.warn('[SRI Reanálise] Atualização gerencial indisponível.',err?.message||String(err));return false;}
 finally{if(managerWalletRequest===request)managerWalletRequest=null;}
}
window.sriAutoRefresh.register('reanalysis-manager-wallet',{interval:60000,priority:1,enabled:canAutoRefreshManager,run:autoRefreshManager});
function refreshVisibleReanalysis(){
 if(!state.profile||document.hidden)return;
 const active=$('v20-reanalise')?.classList.contains('active');
 if(active&&!state.refreshing&&!document.querySelector('#ra-modal[open],#ra-distribution-modal[open]')&&!$('ra-table')?.contains(document.activeElement)){renderTable();dashboard();}
 if($('import')?.classList.contains('active'))importHistory();
 renderOverviewIfActive();
}
window.sriAutoRefresh.register('reanalysis-visible-render',{interval:60000,priority:3,enabled:()=>Boolean(state.profile)&&['v20-reanalise','overview','import'].some(id=>$(id)?.classList.contains('active')),run:refreshVisibleReanalysis});
function releaseHiddenOverview(){
 if($('overview')?.classList.contains('active'))return;
 managementUnmount(false);managementUnmount(true);
 for(const id of ['ra-overview-charts','ra-history-view']){
  const root=$(id);if(!root)continue;
  root.onclick=null;root.onchange=null;root.onkeydown=null;root.replaceChildren();
 }
 overviewDirty=true;
}
const overviewRoot=$('overview');if(overviewRoot)new MutationObserver(()=>{if(overviewRoot.classList.contains('active'))renderOverviewIfActive();else releaseHiddenOverview();}).observe(overviewRoot,{attributes:true,attributeFilter:['class']});
/* Integração de leitura e reutilização do modal nativo. Sem escrever diretamente no banco. */
function sharedProjection(row,now=Date.now(),historical=false){
 const src=row.source||{},h=elapsed(row,now),tmt=raTmtSeconds(row,now),owner=historyMerge.portfolioOwner(row),candidate=state.candidates.find(o=>String(o.id)===String(owner)),actor=state.candidates.find(o=>String(o.id)===String(row.treated_by));
 const sentArea=state.areas.find(a=>String(a.code)===String(row.area_code))?.name||row.area_code||row.historical?.sent_area||'';
 const reason=historical?'':row.reason_code&&window.sriRaReasons.get(row.reason_code)?String(row.reason_code)+' - '+window.sriRaReasons.get(row.reason_code).name:'Histórico sem motivo padronizado';
 return {id:String(row.protocol||''),company:String(src.Operadora||row.operadora||'Não informado'),sourceArea:String(src.Setor||'Não informado'),sentArea:String(sentArea||'Não informado'),motivo:String(src.Motivo||'Não informado'),openDay:dayKey(row.opened_at),treatDay:dayKey(row.treated_at),openedAt:historyMerge.preciseOpening(row)?row.opened_at:null,treatedAt:row.treated_at||null,elapsedMinutes:Number.isFinite(h)&&h>=0?h*60:null,tmtMinutes:tmt===null?null:tmt/60,severity:critical(row,now),pending:isPending(row),treated:isTreated(row),review:needsReview(row),closed:isClosed(row),outcome:row.outcome||'',assigned:!!row.assigned_to,operator:filterValues('Operador atribuído',row),supervisor:String(candidate?.supervisor_name||(typeof candidate?.supervisor==='string'?candidate.supervisor:'')||''),actor:String(row.history_treatment?row.historical?.auditor_name||'Operador não identificado':actor?.full_name||'Operador não identificado'),reason:row.outcome==='Improcedente'?reason:'',status:status(row)};
}
window.sriSharedRa=Object.freeze({
 get(){if(!canManage())return null;const now=Date.now();return {ready:state.lastUpdated!==null,updatedAt:state.lastUpdated,refreshing:state.refreshing,rows:state.rows.map(r=>sharedProjection(r,now)),imports:historyImports().map(i=>({id:String(i.id),date:dayKey(i.imported_at),at:i.imported_at,source:i.source_name||'',available:historyEligible(i)}))};},
 async refresh(){if(!canManage())throw Error('Acesso restrito à gestão.');if(state.refreshing||state.assigning||state.busy)return false;return refresh();},
 async snapshot(id){
  if(!canManage())throw Error('Acesso restrito à gestão.');const item=historyImports().find(i=>String(i.id)===String(id));if(!item||!historyEligible(item))throw Error('Fotografia histórica indisponível para esta extração.');
  const epoch=state.epoch,client=state.client,now=Date.parse(item.imported_at),rows=[];for(let start=0;;start+=500){const {data,error}=await client.from('sri_ra_extraction_snapshots').select('protocol,opened_at,deadline_at,assigned_to,assigned_at,treated_by,treated_at,treated_age_seconds,outcome,area_code,origin_login,source_status,source_closed_at,operadora').eq('import_id',item.id).order('protocol',{ascending:true}).range(start,start+499);if(epoch!==state.epoch||client!==state.client||!canManage())throw Error('A sessão mudou.');if(error)throw Error('Não foi possível consultar a fotografia histórica.');for(const row of data||[])rows.push(historyRow(row));if((data||[]).length<500)break;}
  if(['admin','manager'].includes(state.profile.role)&&rows.length!==Number(item.eligible_count))throw Error('Fotografia histórica incompleta.');
  return {id:String(item.id),at:item.imported_at,date:dayKey(item.imported_at),rows:rows.map(r=>sharedProjection(r,now,true))};
 },
 consult(id){if(!canManage())throw Error('Acesso restrito à gestão.');const row=state.rows.find(r=>String(r.protocol)===String(id));if(row)openModal(row.protocol);},
 distribute(ids){
  if(!canManage()||state.assigning||state.refreshing||state.busy||document.querySelector('#ra-distribution-modal[open],#ra-modal[open]'))throw Error('Aguarde a operação em andamento ou confira a permissão de gestão.');
  const selected=[...new Set(ids.map(String))],available=new Set(state.rows.filter(isPending).map(r=>String(r.protocol)));if(!selected.length||selected.some(id=>!available.has(id)))throw Error('A seleção contém protocolos indisponíveis. Atualize a carteira antes de distribuir.');
  state.selected=new Set(state.rows.filter(r=>selected.includes(String(r.protocol))).map(r=>r.protocol));renderControls();renderTable();const modal=$('ra-distribution-modal'),launch=$('ra-open-distribution');if(!modal||!launch)throw Error('Fluxo nativo de distribuição indisponível.');
  // A distribuição utiliza o mesmo modal, candidatos, confirmação explícita, bloqueios e RPC da Reanálise.
  const trigger=document.activeElement;document.body.append(modal);modal.addEventListener('close',()=>{modal.remove();if(!state.assigning&&canManage()){state.selected.clear();renderControls();renderTable();}window.dispatchEvent(new CustomEvent('sri:shared-ra-update'));if(trigger?.isConnected)trigger.focus({preventScroll:true});},{once:true});launch.click();
 }
});


window.sriReanaliseCore={critical,excelDate,cellValues,parse};
})();
