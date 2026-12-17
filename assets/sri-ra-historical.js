/* SAC Reanálise | Importação histórica complementar, com auditoria da origem. */
(function(root){
'use strict';
const headers=['Nº do Registro','Status Fechamento','Setor','Motivo','Assunto','SubAssunto','Data Abertura','Data Hora Abertura','Data Limite Conclusão','Data Conclusão','Código Usuário','Operadora','UF','Cidade Endereço','AUDITOR SAC RETORNO','LOGIN SIGO QUE FEZ ABERTURA SAC REANALISE','STATUS','ÁREA QUE FINALIZOU A DEMANDA','ÁREA ENVIADA PARA TRATATIVAS','MOTIVO DE IMPROCEDENCIA','DATA DA TRATATIVA'];
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[–—]/g,'-').trim().replace(/\s+/g,' ').toUpperCase();
const decode=s=>s.replace(/&(#x[\da-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g,(_,k)=>k[0]==='#'?String.fromCodePoint(k[1]==='x'?parseInt(k.slice(2),16):Number(k.slice(1))):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[k]));
function attributes(tag){
 return Object.fromEntries(Array.from(tag.matchAll(/([\w:.-]+)\s*=\s*(["'])(.*?)\2/g),m=>[m[1],decode(m[3])]));
}
function sheetPath(book,rels){
 const sheets=Array.from(book.matchAll(/<(?:[\w.-]+:)?sheet\b[^>]*>/g),m=>attributes(m[0])).filter(a=>norm(a.name)==='BASE ATUAL');
 if(sheets.length!==1||!['visible',undefined].includes(sheets[0].state))throw Error('A planilha precisa de uma aba visível chamada BASE ATUAL.');
 const id=sheets[0]['r:id'];
 const link=Array.from(rels.matchAll(/<(?:[\w.-]+:)?Relationship\b[^>]*>/g),m=>attributes(m[0])).find(a=>id&&a.Id===id);
 const path=link?.Target?.replace(/^\/?xl\//,'').replace(/^\.\//,'');
 if(!path||link.TargetMode==='External'||!/^worksheets\/[\w.-]+\.xml$/.test(path))throw Error('Referência inválida para a aba BASE ATUAL.');
 return 'xl/'+path;
}
function day(v){
 if(!v)return '';
 if(/^\d+(\.\d+)?$/.test(v))return +v>=61&&+v<2958466?new Date((Math.floor(+v)-25569)*86400000).toISOString().slice(0,10):'';
 let m=v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d\d)(?::(\d\d))?\s*(AM|PM)?)?$/i);
 let y,mo,d;
 if(m){
  y=+m[3];mo=+m[2];d=+m[1];if(m[7]||mo>12)[d,mo]=[mo,d];
 }else{
  m=v.match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?)?$/);
  if(!m)return '';y=+m[1];mo=+m[2];d=+m[3];
 }
 if(y<1900||m[4]>23||m[5]>59||m[6]>59||(m[7]&&(+m[4]<1||m[4]>12)))return '';
 const dt=new Date(Date.UTC(y,mo-1,d));
 return dt.getUTCMonth()===mo-1&&dt.getUTCDate()===d?dt.toISOString().slice(0,10):'';
}
function classify(rows,catalog){
 const reasons=new Map(catalog.map(r=>[norm(r.name),r]));
 const groups=new Map();
 for(const r of rows){
  const v=r.v;r.id=v[0];r.date=day(v[6])||day(v[7]);r.status=norm(v[16]);r.tag='';r.issues=[];r.excluded=false;r.conflict=false;r.duplicate=false;r.reconciled=false;
  if(!/^\d{1,40}$/.test(r.id)){r.issues.push('Registro inválido ou ausente');r.excluded=true;}
  else{if(!groups.has(r.id))groups.set(r.id,[]);groups.get(r.id).push(r);}
  if(!/^REANALISE DE SAC( NDI| PPO)?$/.test(norm(v[3]||v[4])))r.issues.push('Origem diferente de SAC Reanálise');
  if(!day(v[6]))r.issues.push('Abertura inválida ou ausente (G)'+(r.date?'; utilizada H':'; data não informada'));
  if(v[7]&&(!day(v[7])||day(v[7])!==r.date))r.issues.push('Conferir abertura (G e H)');
  if(v[20]&&!day(v[20]))r.issues.push('Data da tratativa inválida (U)');
  if(r.status==='IMPROCEDENTE'){
   const reason=reasons.get(norm(v[19]));
   if(reason&&reason.code!=='22')r.tag=reason.code;
   else r.issues.push(reason?'OUTROS sem justificativa':!v[19]?'TAG ausente':norm(v[19])==='PENDENTE DE VALIDACAO'?'TAG pendente de validação':'TAG fora do catálogo');
   if(!v[20])r.issues.push('Sem data da tratativa (U)');
  }else{
   if(r.status!=='PROCEDENTE')r.issues.push(r.status?'Status desconhecido (Q)':'Sem status (Q)');
   if(v[19])r.issues.push('Texto em T sem improcedência');
  }
 }
 let conflicts=0,duplicates=0,recovered=0;
 for(const group of groups.values()){
  if(group.length<2)continue;
  const preferred=group.slice().sort((a,b)=>Number(!!b.date)-Number(!!a.date)||Number(/^REANALISE DE SAC( NDI| PPO)?$/.test(norm(b.v[3]||b.v[4])))-Number(/^REANALISE DE SAC( NDI| PPO)?$/.test(norm(a.v[3]||a.v[4]))))[0];
  const first=JSON.stringify(group[0].v);
  if(group.some(r=>JSON.stringify(r.v)!==first)){
   const valid=preferred,consistent=group.every(r=>r.status===group[0].status)&&['PROCEDENTE','IMPROCEDENTE'].includes(group[0].status);
   if(consistent&&valid){
    recovered++;valid.reconciled=true;valid.issues.unshift('Classificação consistente; versões preservadas');
    if(new Set(group.map(r=>norm(r.v[14])).filter(Boolean)).size>1)valid.issues.unshift('Auditores divergentes: operador a conferir');
    if(new Set(group.map(r=>norm(r.v[19])).filter(Boolean)).size>1)valid.tag='';
    for(const r of group.filter(r=>r!==valid)){r.duplicate=true;r.issues.unshift('Versão complementar, sem duplicar protocolo');}
    continue;
   }
   conflicts++;
   for(const r of group){r.conflict=true;r.issues.unshift('Protocolo com versões diferentes; importado para conferência');if(r!==preferred)r.duplicate=true;}
   preferred.status='';preferred.tag='';
  }else for(const r of group.slice(1)){r.duplicate=true;r.issues.unshift('Repetição idêntica');duplicates++;}
 }
 const unique=rows.filter(r=>!r.excluded&&!r.duplicate);
 if(!rows.some(r=>!r.excluded))throw Error('Nenhum protocolo com número de registro identificável. Confira a origem.');
 return {rows,unique,protocols:groups.size,conflicts,duplicates,recovered};
}
async function parse(file,zip,values,catalog,onProgress=()=>{}){
 if(!file||!(/\.xlsx$/i.test(file.name))||!file.size||file.size>50*1024*1024)throw Error('Selecione um arquivo XLSX de até 50 MB.');
 if(!zip||!values||!catalog?.length)throw Error('Leitor Excel ou catálogo indisponível. Atualize a página.');
 const read=await zip(file),book=await read('xl/workbook.xml')||'';
 if(/date1904="(?:1|true)"/i.test(book))throw Error('Converta o calendário de 1904 para o calendário padrão do Excel.');
 const path=sheetPath(book,await read('xl/_rels/workbook.xml.rels')||'');
 const shared=await read('xl/sharedStrings.xml')||'';
 const ss=Array.from(shared.matchAll(/<(?:[\w.-]+:)?si\b[^>]*?\/>|<(?:[\w.-]+:)?si\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?si\s*>/g),m=>Array.from((m[1]||'').matchAll(/<(?:[\w.-]+:)?t\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?t\s*>/g),t=>decode(t[1])).join(''));
 const xml=await read(path)||'';
 let validated=false,index=0;const rows=[];
 for(const m of xml.matchAll(/<(?:[\w.-]+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[\w.-]+:)?row\s*>)/g)){
  index++;if(!m[2])continue;
  const raw=values(m[2],ss),v=headers.map((_,i)=>String(raw[i]??'').trim());
  if(!v.some(Boolean))continue;
  if(!validated){
   const bad=headers.map((h,i)=>norm(v[i])!==norm(h)?String.fromCharCode(65+i)+' · '+h:'').filter(Boolean);
   if(bad.length)throw Error('Confira os cabeçalhos de BASE ATUAL. Colunas esperadas em '+bad.join(', ')+'.');
   validated=true;continue;
  }
  if(rows.length>=50000)throw Error('Limite de 50.000 linhas por base histórica em homologação.');
  rows.push({line:Number(attributes(m[1]).r)||index,v});
  if(rows.length%2000===0){onProgress(rows.length);await new Promise(done=>setTimeout(done,0));}
 }
 if(!rows.length)throw Error('A aba BASE ATUAL está vazia ou sem registros.');
 return {...classify(rows,catalog),name:file.name};
}
if(typeof module!=='undefined'&&module.exports){module.exports={headers,parse,day,classify,sheetPath};return;}

const $=id=>document.getElementById(id);
const n=x=>x.toLocaleString('pt-BR');
const br=s=>s?s.split('-').reverse().join('/'):'—';
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
let owner='',saved=null,draft=null,file=null,epoch=0,revision=null,meta=null,loading=false;
const managerRoles=['admin','manager','assistant','supervisor'];
async function call(name,args={}){
 const client=root.sriHistoricalHmlClient?await root.sriHistoricalHmlClient():await root.sriGetSupabaseClient();
 const {data,error}=await client.rpc('sri_rah_'+name,args);
 if(error)throw Error(error.message||'Conexão com a base histórica indisponível.');
 return data;
}
function current(token){return token===epoch&&owner&&identity()===owner&&$('rah-panel');}
async function readSaved(token){
 const info=await call('state');if(!current(token))return;
 const rows=[];let after=0;
 while(rows.length<info.count){
  const page=await call('page',{p_revision:info.revision,p_after:after,p_limit:1000});
  if(!current(token))return;
  if(!Array.isArray(page)||!page.length||page.at(-1).id<=after)throw Error('Leitura incompleta. Atualize a consulta.');
  rows.push(...page.map(r=>({line:r.line,v:r.v})));after=page.at(-1).id;
 }
 if(rows.length!==info.count)throw Error('Leitura incompleta. Atualize a consulta.');
 const next=rows.length?{name:'Base histórica acumulada',at:info.last?.at,...classify(rows,root.sriRaReasons.catalog)}:null;
 if(!current(token))return;
 meta=info;revision=info.revision;saved=next;
}
async function refreshHistory(){
 if(loading||!owner||identity()!==owner)return;
 const token=epoch;loading=true;
 $('rah-refresh').disabled=true;$('rah-read').disabled=true;
 $('rah-note').textContent='Consultando a base histórica no banco…';
 try{await readSaved(token);if(current(token)){$('rah-note').textContent='';render();shortcut();}}
 catch(e){if(current(token)){$('rah-note').textContent='Não foi possível consultar o histórico. '+e.message;revision=null;}}
 finally{if(current(token)){loading=false;$('rah-refresh').disabled=false;$('rah-read').disabled=!file||revision===null;}}
}
function identity(){
 const p=root.sriLocalDemoIdentity?.()||root.sriLocalIdentity;
 return p&&managerRoles.includes(p.role)&&!document.body.classList.contains('v20-not-logged')?p.id:'';
}
function reset(){
 epoch++;
 owner='';saved=draft=file=meta=null;revision=null;loading=false;
 for(const id of ['rah-modes','rah-panel','rah-shortcut'])$(id)?.remove();
 $('sri-ic-reanalise')?.removeAttribute('data-historical');
}
function css(){
 if($('rah-css'))return;
 const style=document.createElement('style');style.id='rah-css';
 style.textContent=`
 #sri-ic-reanalise[data-historical=true] > :is(#ra-import-panel,#sri-ic-ra-update,#sri-ic-ra-check),#rah-panel[hidden],#rah-panel [hidden]{display:none!important}
 #rah-modes,.rah-actions,.rah-tools{display:flex;flex-wrap:wrap;gap:9px;align-items:center}
 #rah-modes button[aria-pressed=true]{background:var(--ds-primary,#124b9e)!important;color:white!important}
 #rah-panel,#rah-view,.rah-stack{display:grid;min-width:0;gap:14px}
 #rah-panel .rah-tools label{display:grid;gap:5px;font-size:12px;min-width:0;flex:1 1 150px}
 #rah-panel .rah-tools :is(select,input){box-sizing:border-box;width:100%;min-width:0;padding:9px;border:1px solid var(--line,#bbcce0);border-radius:7px;background:var(--surface,#fff);color:var(--ink,#183e7c)}
 #rah-panel .rah-kpis{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr))}
 #rah-panel .rah-kpis div{padding:13px;border-radius:12px;border:1px solid var(--line,#d7e3f6);font-size:12px}
 #rah-panel .rah-kpis b{display:block;font-size:22px;color:var(--navy,#124b9e);margin-top:5px}
 #rah-panel summary{cursor:pointer;font-weight:700;color:var(--navy,#124b9e)}
 #rah-panel td{vertical-align:top;min-width:80px}
 #rah-panel td:last-child{min-width:190px}
 #rah-panel .rah-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:12px;max-width:950px;padding:12px 0}
 #rah-panel .rah-fields b{display:block;margin-bottom:4px}
 #rah-panel .rah-warning{border-left:4px solid #d99427;padding-left:10px}
 #rah-panel #rah-note:empty,#rah-view:empty{display:none}
 #rah-shortcut{margin-top:12px}
 #rah-panel button:focus-visible,#rah-panel label:focus-visible,#rah-modes button:focus-visible{outline:3px solid #e38b15;outline-offset:2px}
 @media(max-width:600px){#rah-modes button{flex:1 1 100%}#rah-panel .rah-tools label{flex-basis:100%}}
 `;document.head.append(style);
}
function shortcut(){
 $('rah-shortcut')?.remove();
 const target=$('v20-reanalise')?.querySelector('.ra-intro');
 if(!target||!owner)return;
 const btn=document.createElement('button');btn.type='button';btn.className='dist-btn';btn.id='rah-shortcut';
 btn.textContent=saved?'Base histórica · '+n(saved.unique.length)+' protocolos':'Importação histórica';
 btn.onclick=()=>{
  if(!owner||identity()!==owner||root.sriImportCenter.isBusy())return;
  root.switchTab('import');$('sri-ic-tab-reanalise')?.click();$('rah-history')?.click();
  $('rah-history')?.focus();
 };target.append(btn);
}
function mount(pane,hasRA){
 const id=hasRA&&identity();
 if(!id||owner&&owner!==id){if(owner)reset();if(!id)return;}
 if($('rah-panel')?.parentElement===pane){if(!$('rah-shortcut')&&$('v20-reanalise')?.querySelector('.ra-intro'))shortcut();return;}
 owner=id;css();
 pane.querySelector('h3').insertAdjacentHTML('afterend',`
 <div id="rah-modes" class="sri-common-tabs" role="group" aria-label="Tipo de importação de SAC Reanálise">
 <button type="button" class="v20-button" id="rah-daily" aria-pressed="true" aria-controls="ra-import-panel">Importação diária</button>
 <button type="button" class="v20-button secondary" id="rah-history" aria-pressed="false" aria-controls="rah-panel">Importação histórica</button></div>
 <section id="rah-panel" hidden aria-label="Importação histórica">
 <div class="sri-ic-update"><strong>Base histórica</strong><span id="rah-saved"></span><button type="button" class="v20-button secondary" id="rah-refresh">Atualizar base</button></div>
 <div class="source-upload ra-source-upload">
 <label class="dropzone" id="rah-drop" for="rah-file" tabindex="0" role="button">
 <strong>Base histórica SAC Reanálise</strong><small id="rah-name">Selecione ou arraste a planilha</small><span class="sri-ic-format">XLSX</span>
 <input type="file" id="rah-file" hidden accept=".xlsx"></label>
 <button type="button" class="remove-file-action" id="rah-remove" disabled>Remover arquivo</button>
 <div class="ra-upload-footer"><p class="ra-upload-footnote">Aba BASE ATUAL · colunas A a U · até 50 MB e 50.000 linhas</p>
 <button type="button" id="rah-read" class="btn btn-primary" disabled>Conferir base histórica</button></div></div>
 <p class="v20-muted">Base acumulada e compartilhada entre perfis autorizados. Os protocolos elegíveis complementam a carteira, o dashboard e os relatórios do SAC Reanálise. A base diária continua preservada.</p>
 <p role="status" id="rah-note" aria-live="polite"></p><div id="rah-view"></div></section>`);
 const icon=$('ra-drop')?.querySelector('svg')?.cloneNode(true);if(icon)$('rah-drop').prepend(icon);
 function mode(historical){
  pane.dataset.historical=String(historical);$('rah-panel').hidden=!historical;
  for(const [id,on] of [['rah-daily',!historical],['rah-history',historical]]){
   $(id).setAttribute('aria-pressed',String(on));$(id).classList.toggle('secondary',!on);
  }
 }
 $('rah-daily').onclick=()=>mode(false);$('rah-history').onclick=()=>{mode(true);if(!draft)refreshHistory();};
 $('rah-file').onchange=e=>select(e.target.files[0]);
 $('rah-drop').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('rah-file').click();}};
 $('rah-drop').ondragover=e=>e.preventDefault();
 $('rah-drop').ondrop=e=>{e.preventDefault();e.stopPropagation();select(e.dataTransfer.files[0]);};
 $('rah-remove').onclick=()=>select(null);
 $('rah-read').onclick=()=>processFile(false);
 $('rah-refresh').onclick=()=>{draft=null;refreshHistory();};mode(false);render();shortcut();
}
function select(next){
 file=next||null;draft=null;
 $('rah-file').value='';$('rah-name').textContent=file?file.name:'Selecione ou arraste a planilha';
 $('rah-drop').classList.toggle('file-ok',!!file);
 $('rah-remove').disabled=!file;$('rah-read').disabled=!file||loading||revision===null;
 $('rah-note').textContent='';render();
}
async function processFile(confirming){
 const ic=root.sriImportCenter,token=epoch;
 if(!file||!owner||identity()!==owner||loading||revision===null||!ic.begin('reanalise'))return;
 const live=()=>token===epoch&&owner&&identity()===owner&&$('rah-panel');
 let progress,submitted=false,committed=false,terminal=false;
 try{
  if(!confirming){
   progress=root.sriRaProgress?.start('Importação histórica',file.name);
   progress?.phase(0,'Consultando a referência histórica e lendo a planilha…');
   $('rah-note').textContent='Conferindo a estrutura, as datas e as TAGs…';
   draft=null;await readSaved(token);if(!live())return;
   const data=await parse(file,root.distZipRead,root.sriReanaliseCore?.cellValues,root.sriRaReasons?.catalog,count=>{if(live())progress?.phase(0,n(count)+' linhas históricas verificadas…');});
   if(!live())return;
   progress?.phase(1,n(data.unique.length)+' protocolos identificados. Prévia pronta para conferência.');
   progress?.dispose();draft=data;render();$('rah-note').textContent='Prévia pronta. Confira os protocolos antes de confirmar.';
   $('rah-view').scrollIntoView({block:'start'});return;
  }
  if(!draft)return;
  const combined=classify([...(saved?.rows||[]).map(r=>({line:r.line,v:r.v})),...draft.rows.map(r=>({line:r.line,v:r.v}))],root.sriRaReasons.catalog);
  const compare=ic.compare(draft.unique,saved?.unique||[],'id');
  const ok=await ic.confirmPreview('reanalise',{...compare,files:draft.name,description:'Carga histórica complementar. Registros operacionais e tratativas existentes são preservados. Protocolos históricos únicos previstos: '+n(combined.unique.length)+'.',warning:'Todos os protocolos identificáveis serão incluídos. Divergências e dados ausentes ficam sinalizados para conferência; registros sem situação confirmada não serão distribuídos até validação. Repetições idênticas são ignoradas.'});
  if(!ok||!live())return;
  progress=root.sriRaProgress?.start('Importação histórica',draft.name);
  progress?.phase(2,'Gravando '+n(draft.rows.length)+' versões de origem e consolidando os protocolos…');submitted=true;
  const result=await call('ingest',{p_filename:draft.name,p_rows:draft.rows.map(r=>({line:r.line,v:r.v})),p_revision:revision});
  committed=true;if(!live())return;
  const issues=draft.rows.filter(r=>r.issues.length).length;
  progress?.phase(3,'Gravação confirmada. Atualizando carteira, indicadores e histórico…');
  draft=null;file=null;revision=null;select(null);
  let refreshed=true;try{refreshed=(await root.sriReanaliseRefreshHistorical?.())===true;}catch(e){refreshed=false;}
  if(!live())return;
  let readFailed=false;
  try{await readSaved(token);if(!live())return;render();shortcut();}
  catch(e){readFailed=true;if(live())$('rah-note').textContent='Carga confirmada no banco. Atualize a consulta para visualizar os dados. '+e.message;}
  if(!live())return;
  const i=result.integration;
  const detail=i?' Integração da carteira: '+n(i.new)+' novos protocolos, '+n(i.enriched)+' complementados, '+n(i.preserved)+' preservados; '+n(i.conflicts)+' conflitos importados, '+n(i.invalid)+' registros sem identificação válida e '+n(i.review)+' registros aguardando confirmação da situação. '+n(i.without_treatment_date)+' tratativas sem data informada.':'';
  if(!readFailed)$('rah-note').textContent=(result.already_imported?'Arquivo já importado. Nenhum registro duplicado.':'Importação histórica concluída. '+n(result.inserted)+' novas versões salvas e '+n(result.submitted-result.inserted)+' repetições ignoradas.')+detail+(refreshed?'':' Atualize a carteira para visualizar a integração.');
  const refreshIssue=!refreshed||readFailed,warning=refreshIssue||issues>0||!i||!!(i.conflicts||i.invalid||i.review||i.without_treatment_date);
  terminal=true;progress?.finish({kind:warning?'warning':'success',refreshIssue,message:refreshIssue?'Gravação confirmada no banco. Atualize a carteira ou a consulta histórica para visualizar os dados.':result.already_imported?'Arquivo já importado. Nenhum registro duplicado; a consolidação foi conferida.':warning?'Gravação confirmada no banco. Os protocolos foram incluídos; consulte as ressalvas da base histórica.':'Dados gravados e carteira e consulta histórica atualizadas.',metrics:[['Versões novas salvas',result.inserted],['Novos protocolos',i?.new],['Protocolos complementados',i?.enriched],['Protocolos no histórico',i?.eligible],['Conflitos sinalizados',i?.conflicts],['A conferir',i?.review]],details:()=>{if(live())$('rah-view')?.scrollIntoView({block:'start'});}});
 }catch(e){if(live()){terminal=true;const message=String(e?.message||e);if(committed){$('rah-note').textContent='Carga confirmada no banco. Atualize a consulta. '+message;progress?.finish({kind:'warning',refreshIssue:true,message:$('rah-note').textContent});}else{$('rah-note').textContent=(submitted?'Não foi possível confirmar a gravação. Consulte o histórico antes de tentar novamente. ':'Importação não realizada. ')+message;progress?.finish({kind:'error',message:$('rah-note').textContent});}}}
 finally{if(!terminal)progress?.dispose();ic.end('reanalise');if(current(token))$('rah-read').disabled=!file||revision===null;}
}
function issuesCSV(rows){
 const safe=s=>'"'+String(s).replace(/^[\s]*[=+@-]/,"'$&").replace(/"/g,'""')+'"';
 const lines=[['Linha','Protocolo','Conferência'],...rows.filter(r=>r.issues.length).map(r=>[r.line,/^\d+$/.test(r.id)?r.id:'',r.issues.join(' | ')])];
 const href=URL.createObjectURL(new Blob(['\uFEFF',lines.map(line=>line.map(safe).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=href;a.download='SAC_Reanalise_Conferencia_Historica.csv';a.click();setTimeout(()=>URL.revokeObjectURL(href),30000);
}
function kpis(items){
 return '<div class="rah-kpis">'+items.map(([label,value])=>'<div>'+label+'<b>'+n(value)+'</b></div>').join('')+'</div>';
}
function render(){
 const data=draft||saved,host=$('rah-view');
 $('rah-saved').textContent=saved?n(saved.unique.length)+' protocolos consolidados · '+n(meta?.batches||0)+' cargas · Última importação '+new Date(saved.at).toLocaleString('pt-BR'):revision===null?'Aguardando consulta ao banco':'Nenhuma base histórica confirmada';
 if(!data){host.replaceChildren();return;}
 const {rows,unique,protocols,conflicts,duplicates,recovered}=data;
 const excluded=rows.filter(r=>r.excluded).length,alerts=rows.filter(r=>r.issues.length);
 const dates=unique.map(r=>r.date).filter(Boolean).sort();
 const range=dates.length?' · Aberturas de '+br(dates[0])+' a '+br(dates.at(-1)):'';
 const catalog=root.sriRaReasons.catalog;
 host.innerHTML=`
 <h3>${draft?'Prévia da importação histórica':'Consulta da base histórica'}</h3>
 <p>${esc(data.name)}${draft?' · BASE ATUAL':''}${range}</p>
 ${kpis([[draft?'Linhas lidas':'Versões armazenadas',rows.length],['Protocolos distintos',protocols],['Consolidados',unique.length],['Linhas fora do consolidado',rows.length-unique.length]])}
 <div class="sri-ic-checklist"><strong>Conferência da base</strong>
 <ul><li>${n(recovered||0)} protocolos recuperados por classificação consistente; ${n(conflicts)} com conflito não resolvido foram incluídos para conferência. Todas as versões estão disponíveis para revisão.</li>
 <li>${draft?n(duplicates)+' repetições idênticas no arquivo. ':''}${n(excluded)} linhas sem identificação de protocolo válida. Repetições idênticas são ignoradas na gravação.</li>
 <li>A abertura segue G ou H quando G estiver inválida. Datas ausentes, divergências e TAGs pendentes ficam sinalizadas sem excluir protocolos.</li>
 <li>O status vem de Q. Somente improcedências com motivo reconhecido em T recebem uma TAG. As demais mantêm o texto original.</li></ul></div>
 ${draft&&saved?'<p class="rah-warning">A carga será acumulada com a base existente. Versões com resultado consistente contam uma vez; divergências de resultado ou auditor ficam sinalizadas para revisão.</p>':''}
 <div class="rah-actions">
 ${draft?'<button type="button" class="btn btn-primary" id="rah-save">Confirmar base histórica</button><button type="button" class="v20-button secondary" id="rah-cancel">Cancelar prévia</button>':meta?.can_archive?'<button type="button" class="v20-button secondary" id="rah-clear">Arquivar base histórica</button>':''}
 <button type="button" class="v20-button secondary" id="rah-csv" ${alerts.length?'':'disabled'}>Exportar conferência CSV (${n(alerts.length)})</button></div>
 <h3>Indicadores históricos</h3><p class="v20-muted">Os filtros abaixo afetam apenas esta consulta de origem. O dashboard e a distribuição utilizam a carteira consolidada.</p>
 <div class="rah-tools">
 <label>Exibir<select id="rah-scope"><option value="unique">Consolidado</option><option value="all">Todas as linhas</option><option value="outside">Fora do consolidado</option><option value="alerts">Com alertas</option><option value="conflicts">Conflitos</option></select></label>
 <label>Protocolo ou auditor<input type="search" id="rah-query" placeholder="Pesquisar"></label>
 <label>Abertura<input type="date" id="rah-date"></label>
 <label>Status<select id="rah-status"><option value="">Todos</option><option>PROCEDENTE</option><option>IMPROCEDENTE</option><option value="other">Sem classificação válida</option></select></label>
 <label>TAG de improcedência<select id="rah-tag"><option value="">Todas</option><option value="pending">Sem TAG validada</option>${catalog.map(r=>'<option value="'+esc(r.code)+'">'+esc(r.code+' · '+r.name)+'</option>').join('')}</select></label>
 <button type="button" class="v20-button secondary" id="rah-reset">Limpar filtros</button>
 </div>
 <div class="rah-stack" id="rah-stats" aria-live="polite"></div>
 <div id="rah-table" class="sri-ic-scroll"></div>
 <div class="rah-actions"><button type="button" class="v20-button secondary" id="rah-prev">Anterior</button><span id="rah-page"></span><button type="button" class="v20-button secondary" id="rah-next">Próxima</button></div>`;
 if(draft){
  $('rah-save').onclick=()=>processFile(true);
  $('rah-cancel').onclick=()=>select(null);
 }else if($('rah-clear'))$('rah-clear').onclick=async()=>{
  if(!owner||owner!==identity()||loading||revision===null||root.sriImportCenter.isBusy()||!root.confirm('Arquivar a consulta histórica? As versões de origem serão arquivadas, mas os protocolos já consolidados na carteira e nos indicadores operacionais serão preservados.'))return;
  const token=epoch,ic=root.sriImportCenter;if(!ic.begin('reanalise'))return;
  try{await call('archive',{p_revision:revision});if(!current(token))return;revision=null;saved=null;await readSaved(token);if(current(token)){render();shortcut();$('rah-note').textContent='Consulta histórica arquivada. Os protocolos consolidados e as informações operacionais foram preservados.';}}
  catch(e){if(current(token))$('rah-note').textContent='Não foi possível concluir a consulta ou o arquivamento. '+e.message;}
  finally{ic.end('reanalise');}
 };
 $('rah-csv').onclick=()=>issuesCSV(alerts);
 let page=0,chosen=[];
 const inputs=['rah-scope','rah-query','rah-date','rah-status','rah-tag'].map($);
 function filter(){
  const [scope,query,date,status,tag]=inputs.map(el=>el.value),term=norm(query);
  const sample=scope==='unique'?unique:scope==='alerts'?alerts:scope==='outside'?rows.filter(r=>r.duplicate||r.excluded):scope==='conflicts'?rows.filter(r=>r.conflict):rows;
  chosen=sample.filter(r=>
   (!term||norm(r.id+' '+r.v[14]).includes(term))&&(!date||date===r.date)&&
   (!status||(status==='other'?!['PROCEDENTE','IMPROCEDENTE'].includes(r.status):r.status===status))&&
   (!tag||(tag==='pending'?r.status==='IMPROCEDENTE'&&!r.tag:r.tag===tag)));
  const imp=chosen.filter(r=>r.status==='IMPROCEDENTE').length,proc=chosen.filter(r=>r.status==='PROCEDENTE').length;
  $('rah-stats').innerHTML=kpis([[scope==='unique'?'Protocolos':'Linhas',chosen.length],['Procedentes',proc],['Improcedentes',imp],['Sem classificação válida',chosen.length-proc-imp],['TAGs validadas',chosen.filter(r=>r.tag).length]]);
  page=0;table();
 }
 function table(){
  const count=Math.max(1,Math.ceil(chosen.length/20));
  $('rah-page').textContent='Página '+n(page+1)+' de '+n(count);
  $('rah-prev').disabled=!page;$('rah-next').disabled=page+1>=count;
  $('rah-table').innerHTML=chosen.length?'<table><thead><tr><th>Linha</th><th>Protocolo</th><th>Abertura</th><th>Auditor</th><th>Status</th><th>TAG</th><th>Conferência</th></tr></thead><tbody>'+
   chosen.slice(page*20,page*20+20).map((r,i)=>'<tr><td>'+esc(r.line)+'</td><td><button class="light-button" type="button" data-row="'+i+'" aria-expanded="false">'+esc(r.id||'Ver linha')+'</button></td><td>'+br(r.date)+'</td><td>'+esc(r.v[14]||'—')+'</td><td>'+esc(r.conflict&&!r.status?'A conferir':r.v[16]||'Sem status')+'</td><td>'+esc(r.tag?r.tag+' · '+r.v[19]:r.status==='IMPROCEDENTE'?'Pendente':'—')+'</td><td>'+esc(r.issues.join(' · ')||'OK')+'</td></tr>').join('')+'</tbody></table>':'<p>Nenhum registro encontrado com esses filtros.</p>';
 }
 $('rah-table').onclick=e=>{
  const btn=e.target.closest('button[data-row]');if(!btn)return;
  const tr=btn.closest('tr'),r=chosen[page*20+Number(btn.dataset.row)];
  if(btn.getAttribute('aria-expanded')==='true'){tr.nextElementSibling.remove();btn.setAttribute('aria-expanded','false');return;}
  const fields=headers.map((h,i)=>{
   const raw=r.v[i],date=[6,7,8,9,20].includes(i)&&day(raw);
   return '<div><b>'+String.fromCharCode(i+65)+' · '+h+'</b>'+esc(date&&/^\d+(\.\d+)?$/.test(raw)?br(date)+' ('+raw+')':raw||'—')+'</div>';
  });
  tr.insertAdjacentHTML('afterend','<tr><td colspan="7"><div class="rah-fields">'+fields.join('')+'</div></td></tr>');btn.setAttribute('aria-expanded','true');
 };
 for(const el of inputs)el.oninput=filter;
 $('rah-prev').onclick=()=>{if(page>0){page--;table();}};
 $('rah-next').onclick=()=>{if((page+1)*20<chosen.length){page++;table();}};
 $('rah-reset').onclick=()=>{inputs.forEach(el=>el.value='');inputs[0].value='unique';filter();};
 filter();
}
root.sriRaHistorical={mount,reset};
})(globalThis);
