/* Quadro Funcional — importação mensal independente da apuração. */
(function(){
'use strict';
const fields={login_sigo:'NICE_SIGO',colaborador:'COLABORADOR',responsavel_direto:'RESPONSAVEL_DIRETO',coordenador_operacoes:'COORD_OPERACOES',gerente:'GERENTE'};
const clean=v=>String(v??'').trim();
const login=v=>clean(v).toUpperCase();
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function prepare(rows){
 const head=rows.findIndex(r=>Object.values(fields).every(f=>r.some(v=>clean(v).toUpperCase()===f)));
 if(head<0)throw Error('Não foram encontrados os cinco cabeçalhos obrigatórios do Quadro Funcional.');
 const cols=Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,rows[head].findIndex(v=>clean(v).toUpperCase()===f)]));
 const groups=new Map();let missing=0,invalid=0,total=0;
 for(const row of rows.slice(head+1)){
  if(!row.some(v=>clean(v)))continue;total++;
  const id=login(row[cols.login_sigo]),name=clean(row[cols.colaborador]);
  if(!id){missing++;continue;}
  if(!name||id.length>200||name.length>500||Object.keys(fields).slice(2).some(k=>clean(row[cols[k]]).length>500)){invalid++;continue;}
  const item={login_sigo:id,colaborador:name,responsavel_direto:clean(row[cols.responsavel_direto])||null,coordenador_operacoes:clean(row[cols.coordenador_operacoes])||null,gerente:clean(row[cols.gerente])||null};
  if(!groups.has(id))groups.set(id,[]);groups.get(id).push(item);
 }
 return {groups,missing,invalid,total,duplicates:[...groups].filter(([,r])=>r.length>1)};
}
function resolve(data,choices){
 const rows=[];for(const [id,items] of data.groups){
  if(items.length===1){rows.push(items[0]);continue;}
  if(!choices.has(id))throw Error('Resolva todas as duplicidades antes de confirmar.');
  const n=choices.get(id);if(n===-1)continue;
  if(!Number.isInteger(n)||!items[n])throw Error('Escolha inválida.');
  rows.push(items[n]);
 }return rows;
}
if(typeof module!=='undefined'&&module.exports){module.exports={prepare,resolve,summarize};return;}
const roles=new Set(['admin','manager','supervisor','assistant']);
const permitted=()=>roles.has(document.body.dataset.v20Role);
const $=id=>document.getElementById(id);
let epoch=0,busy=false;
const monthNow=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit'}).format(new Date());
const message=(s)=>{if($('qf-msg'))$('qf-msg').textContent=s};
function fileState(){const f=$('qf-file')?.files?.[0];if(!$('qf-drop'))return;$('qf-drop').classList.toggle('file-ok',!!f);$('qf-filename').textContent=f?.name||'Nenhum arquivo selecionado';$('qf-read').disabled=busy||!f;$('qf-read').textContent=busy?'Processando…':'Importar Quadro Funcional';$('qf-remove').disabled=busy||!f;const check=$('qf-check-file');check.dataset.ok=String(!!f);check.textContent=(f?'✓ ':'○ ')+'Planilha Excel selecionada';}
function reset(){
 closeDialog();epoch++;busy=false;
 if($('qf-file'))$('qf-file').value='';
 if($('qf-read'))$('qf-read').disabled=false;
 if($('qf-month'))$('qf-month').disabled=false;
 if($('qf-file'))$('qf-file').disabled=false;
 fileState();message('');
}
async function readRows(file){
 if(!/\.xlsx$/i.test(file.name))throw Error('Selecione um arquivo .xlsx.');
 if(file.size>45*1024*1024)throw Error('Arquivo maior que 45 MB.');
 const get=await distZipRead(file);
 const parse=x=>{const doc=new DOMParser().parseFromString(x,'application/xml');if(doc.querySelector('parsererror'))throw Error('Planilha XLSX inválida.');return doc;};
 const shared=await get('xl/sharedStrings.xml');
 const ss=shared?[...parse(shared).getElementsByTagName('si')].map(s=>[...s.getElementsByTagName('t')].map(t=>t.textContent).join('')):[];
 const wb=parse(await get('xl/workbook.xml')),rels=parse(await get('xl/_rels/workbook.xml.rels'));
 const sheets=[...wb.getElementsByTagName('sheet')];
 for(const s of sheets){
  const rid=s.getAttribute('r:id'),target=[...rels.getElementsByTagName('Relationship')].find(r=>r.getAttribute('Id')===rid)?.getAttribute('Target');
  if(!target)continue;
  const path=target.startsWith('/')?target.slice(1):'xl/'+target;
  if(!/^xl\/worksheets\/[^/]+\.xml$/.test(path))continue;
  const xml=await get(path);if(!xml)continue;
  const doc=parse(xml);const rows=[...doc.getElementsByTagName('row')].map(row=>{
   const out=[];for(const c of row.getElementsByTagName('c')){
    const letters=(c.getAttribute('r')||'').match(/^([A-Z]+)\d+$/)?.[1];if(!letters)continue;
    let idx=0;for(const ch of letters)idx=idx*26+ch.charCodeAt(0)-64;
    out[idx-1]=distXmlCellValue(c,ss);
   }return out;
  });
  if(rows.some(r=>Object.values(fields).every(f=>r.some(v=>clean(v).toUpperCase()===f))))return rows;
 }
 throw Error('Nenhuma aba contém os cinco campos autorizados.');
}
async function client(){if(!permitted())throw Error('Perfil sem autorização.');return window.sriGetSupabaseClient();}
async function latest(){
 const c=await client(),{data,error}=await c.from('sri_qf_imports').select('competencia,revisao,total,importado_em').order('competencia',{ascending:false}).order('revisao',{ascending:false}).limit(1);
 if(error)throw error;return data?.[0];
}
async function refreshLatest(){
 const e=epoch;try{const row=await latest();if(e!==epoch||!permitted())return;$('qf-last').textContent=row?'Última competência: '+row.competencia.slice(0,7)+' · '+row.total+' colaboradores · revisão '+row.revisao+' · '+new Date(row.importado_em).toLocaleString('pt-BR'):'Nenhuma competência importada.';return true;}catch(err){if(e===epoch&&$('qf-last'))$('qf-last').textContent='Histórico indisponível. Verifique a conexão e a estrutura do banco.';return false;}
}
function summarize(d,rows,choices){
 const before=new Map((d.baseline||[]).map(r=>[r.login_sigo,r]));let added=0,updated=0,unchanged=0;
 for(const r of rows){const old=before.get(r.login_sigo);if(!old)added++;else if(Object.keys(fields).some(k=>r[k]!==old[k]))updated++;else unchanged++;before.delete(r.login_sigo);}
 return {total:d.total,imported:rows.length,missing:d.missing,invalid:d.invalid,duplicates:d.duplicates.length,discardedDuplicates:d.total-d.missing-d.invalid-rows.length,added,updated,unchanged,absent:before.size};
}
let activeDialog=null;
function closeDialog(){if(activeDialog?.open)activeDialog.close('cancel');}
function modal(title,description,content,confirmLabel,configure){
 closeDialog();
 return new Promise(resolve=>{
  const d=document.createElement('dialog');activeDialog=d;d.id='qf-dialog';d.setAttribute('aria-labelledby','qf-dialog-title');
  d.style.cssText='width:min(780px,calc(100vw - 32px));max-height:85vh;overflow:auto;box-sizing:border-box;border:1px solid var(--line,#d7e3f6);border-radius:14px;padding:22px;background:#fff;color:var(--ink,#17355d);margin:auto';
  d.innerHTML='<h3 id="qf-dialog-title" style="margin:0 0 10px;color:var(--navy,#174578)">'+esc(title)+'</h3><p style="line-height:1.5">'+esc(description)+'</p><div id="qf-dialog-body">'+content+'</div><div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:18px">'+(configure?'<button type="button" class="btn btn-ghost" data-qf-cancel>Cancelar</button>':'')+'<button type="button" class="btn btn-primary" data-qf-ok>'+esc(confirmLabel)+'</button></div>';
  const style=document.createElement('style');style.textContent='#qf-dialog::backdrop{background:#122a4ca6}#qf-dialog .qf-summary-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin-top:12px}#qf-dialog .qf-summary-grid>div{border:1px solid var(--line,#d7e3f6);border-radius:9px;padding:12px}#qf-dialog .qf-summary-grid strong{display:block;color:#174578;font-size:22px;margin-top:6px}#qf-dialog fieldset{min-width:0;border:1px solid var(--line,#d7e3f6);border-radius:8px;padding:12px;margin:12px 0}#qf-dialog label{display:flex;gap:8px;align-items:flex-start;padding:8px 0;overflow-wrap:anywhere}#qf-dialog input[type=radio]{flex:none;margin-top:4px}';d.append(style);
  const ok=d.querySelector('[data-qf-ok]');ok.onclick=()=>d.close('confirm');const cancel=d.querySelector('[data-qf-cancel]');if(cancel)cancel.onclick=()=>d.close('cancel');
  d.addEventListener('close',()=>{const accepted=d.returnValue==='confirm';if(activeDialog===d)activeDialog=null;d.remove();resolve(accepted);},{once:true});
  document.body.append(d);try{configure?.(d,ok);d.showModal();(cancel||ok).focus();}catch(e){if(activeDialog===d)activeDialog=null;d.remove();resolve(false);}
 });
}
const metricGrid=items=>'<div class="qf-summary-grid">'+items.map(([name,value])=>'<div><span>'+esc(name)+'</span><strong>'+Number(value).toLocaleString('pt-BR')+'</strong></div>').join('')+'</div>';
function review(d,prior,choices){
 const details=d.duplicates.map(([id,items],i)=>'<fieldset><legend><b>Login SIGO: '+esc(id)+'</b></legend>'+items.map((r,j)=>'<label><input type="radio" name="qf-dup-'+i+'" data-qf-i="'+i+'" value="'+j+'"><span><strong>'+esc(r.colaborador)+'</strong><br>Supervisor: '+esc(r.responsavel_direto||'—')+' · Coordenador: '+esc(r.coordenador_operacoes||'—')+' · Gerente: '+esc(r.gerente||'—')+'</span></label>').join('')+'<label><input type="radio" name="qf-dup-'+i+'" data-qf-i="'+i+'" value="-1"><span>Desconsiderar todos os registros desta identificação</span></label></fieldset>').join('');
 return modal(d.duplicates.length?'Duplicidades identificadas':prior?'Confirmar reimportação':'Conferir registros inválidos',
 'Competência: '+d.month+(prior?' · Esta competência já possui uma importação. A revisão anterior será preservada.':'')+'. '+(d.duplicates.length?'Selecione o registro que deseja manter em cada conflito.':'Confira as ocorrências antes de prosseguir.'),
 metricGrid([['Registros lidos',d.total],['Sem SIGO (ignorados)',d.missing],['Inválidos',d.invalid],['Identificações duplicadas',d.duplicates.length]])+details+'<p id="qf-review-status" role="status" style="margin-top:12px"></p>','Confirmar importação',(dialog,ok)=>{
  const update=()=>{const pending=d.duplicates.filter(([id])=>!choices.has(id)).length;let count=d.groups.size-d.duplicates.length+[...choices.values()].filter(v=>v!==-1).length;dialog.querySelector('#qf-review-status').textContent=pending?pending+' conflito(s) pendente(s).':count+' colaborador(es) selecionado(s).';ok.disabled=pending>0||count===0;};
  dialog.onchange=e=>{const i=e.target.dataset.qfI;if(i!==undefined){choices.set(d.duplicates[Number(i)][0],Number(e.target.value));update();}};update();
 });
}
function setBusy(value){busy=value;for(const id of ['qf-file','qf-month'])if($(id))$(id).disabled=value;fileState();}
async function inspect(){
 if(busy||!permitted()||window.sriImportCenter?.isBusy())return;
 const file=$('qf-file').files[0],month=$('qf-month').value;if(!file||!month||month>monthNow()){message('Selecione a competência válida e a planilha.');return;}
 const e=++epoch,still=()=>e===epoch&&permitted();setBusy(true);message('Validando planilha...');
 const progress=window.sriRaProgress?.start('Importação mensal',file.name,{area:'QUADRO FUNCIONAL',stages:['Leitura da planilha','Validação dos colaboradores','Gravação no banco','Atualização dos relatórios','Confirmação']});let submitted=false,committed=false,terminal=false;
 try{
  const d=prepare(await readRows(file));if(!still())return;progress?.phase(1,'Validando '+d.total+' registros e consultando a competência…');
  if(!d.groups.size)throw Error('Nenhum colaborador elegível. Confira as identificações SIGO.');
  const c=await client(),{data,error}=await c.from('sri_qf_imports').select('revisao,total').eq('competencia',month+'-01').order('revisao',{ascending:false}).limit(1);
  if(error)throw error;if(!still())return;
  const previous=data?.[0]?.revisao||0;
  const base=await c.from('sri_qf_imports').select('competencia,registros').lte('competencia',month+'-01').order('competencia',{ascending:false}).order('revisao',{ascending:false}).limit(1);
  if(base.error)throw base.error;if(!still())return;
  d.month=month;d.baseline=base.data?.[0]?.registros||[];
  const selected=new Map();
  if(d.duplicates.length||previous||d.invalid){
   message('Aguardando conferência...');
   progress?.suspend();const approved=await review(d,previous,selected);if(!still())return;
   if(!approved){message('Importação cancelada. Nenhum registro foi gravado.');return;}
  }
  const rows=resolve(d,selected);if(!rows.length)throw Error('Nenhum colaborador selecionado.');
  const summary=summarize(d,rows,selected);
  message('Gravando competência...');progress?.phase(2,'Gravando '+rows.length+' colaboradores na competência '+month+'…');progress?.show();submitted=true;
  const result=await c.rpc('sri_qf_import',{p_competencia:month+'-01',p_registros:rows,p_revisao_anterior:previous});
  if(result.error)throw result.error;committed=true;if(!still())return;
  $('qf-file').value='';message('Importação concluída: '+rows.length+' colaboradores.');progress?.phase(3,'Gravação confirmada. Atualizando a referência do quadro…');let refreshIssue=false;try{refreshIssue=(await refreshLatest())!==true;}catch{refreshIssue=true;}window.dispatchEvent(new Event('sri-quadro-funcional-imported'));
  const details=()=>modal('Importação concluída','Competência: '+month+' · Revisão '+(previous+1)+'. Os dados estão disponíveis para os relatórios.',
   metricGrid([['Registros lidos',summary.total],['Colaboradores importados',summary.imported],['Sem identificação SIGO',summary.missing],['Inválidos',summary.invalid],['Duplicidades tratadas',summary.duplicates],['Linhas duplicadas descartadas',summary.discardedDuplicates],['Novos',summary.added],['Atualizados',summary.updated],['Mantidos',summary.unchanged],['Ausentes na nova base',summary.absent]]),'Concluir');;
  terminal=true;if(progress)progress.finish({kind:refreshIssue||summary.invalid||summary.missing||summary.duplicates?'warning':'success',refreshIssue,message:refreshIssue?'Gravação confirmada. Atualize a página para conferir os relatórios.':'Gravação confirmada. A atualização dos relatórios foi solicitada.',metrics:[['Registros lidos',summary.total],['Colaboradores importados',summary.imported],['Sem SIGO',summary.missing],['Inválidos',summary.invalid]],details});else await details();
 }catch(err){if(still()){const reason=String(err.message||err);terminal=true;const msg=committed?'Gravação confirmada. Atualize os relatórios. '+reason:submitted?'Não foi possível confirmar a gravação. Consulte a competência antes de tentar novamente. '+reason:'Importação não concluída: '+reason;message(msg);if(progress)progress.finish({kind:committed?'warning':'error',refreshIssue:committed,message:msg});else await modal('Importação',msg,'','Fechar');}}finally{if(!terminal)progress?.dispose();if(still())setBusy(false);}
}
function mount(){
 const tab=$('sri-ic-quadro');if(!tab)return;
 if(!permitted()){if($('qf-panel')){reset();$('qf-panel').remove();}return;}
 if($('qf-panel'))return;
 const panel=document.createElement('div');panel.id='qf-panel';panel.style.display='grid';panel.style.gap='14px';panel.style.minWidth='0';
 panel.innerHTML="<p class=\"v20-muted\">Importação mensal da hierarquia de colaboradores com identificação SIGO.</p><div class=\"sri-ic-update\"><b>Última atualização</b><span id=\"qf-last\" role=\"status\">Consultando última competência...</span></div><div class=\"v3-controls\"><label for=\"qf-month\">Competência<input id=\"qf-month\" type=\"month\"></label></div><div class=\"source-upload\"><label class=\"dropzone\" id=\"qf-drop\" for=\"qf-file\" tabindex=\"0\" role=\"button\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M8 3h7l4 4v14H5V3h3\"/><path d=\"M15 3v5h5\"/><path d=\"M12 17V10m0 0-3 3m3-3 3 3\"/></svg><strong>Base Quadro Funcional</strong><small id=\"qf-filename\">Nenhum arquivo selecionado</small><span class=\"sri-ic-format\">XLSX</span><input id=\"qf-file\" type=\"file\" accept=\".xlsx\" hidden></label><button type=\"button\" id=\"qf-remove\" class=\"remove-file-action\" disabled>Remover Quadro Funcional</button></div><div class=\"sri-ic-checklist\"><b>Checklist de validação</b><ul><li id=\"qf-check-file\">○ Planilha Excel selecionada</li><li>Somente os cinco campos autorizados</li><li>Identificação SIGO obrigatória</li><li>Conferência manual das duplicidades</li></ul></div><div class=\"ra-actions\"><button id=\"qf-read\" type=\"button\" class=\"btn btn-primary\" disabled>Importar Quadro Funcional</button></div><p id=\"qf-msg\" role=\"status\" aria-live=\"polite\"></p>";
 tab.append(panel);
 $('qf-month').value=monthNow();$('qf-month').max=monthNow();$('qf-read').onclick=inspect;
 for(const id of ['qf-month','qf-file'])$(id).onchange=()=>{epoch++;fileState();message('');};
 $('qf-remove').onclick=()=>{if(busy)return;$('qf-file').value='';$('qf-file').onchange();};
 $('qf-drop').onkeydown=e=>{if(!busy&&['Enter',' '].includes(e.key)){e.preventDefault();$('qf-file').click();}};
 fileState();
 void refreshLatest();
}
window.sriQuadroFuncionalMount=mount;
window.sriQuadroFuncionalReset=()=>{reset();$('qf-panel')?.remove();};
function init(){mount();new MutationObserver(mount).observe(document.body,{attributes:true,attributeFilter:['data-v20-role']});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
