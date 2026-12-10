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
if(typeof module!=='undefined'&&module.exports){module.exports={prepare,resolve};return;}
const roles=new Set(['admin','manager','supervisor','assistant']);
const permitted=()=>roles.has(document.body.dataset.v20Role);
const $=id=>document.getElementById(id);
let state=null,epoch=0,busy=false,choices=new Map(),prior=0;
const monthNow=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit'}).format(new Date());
const message=(s)=>{if($('qf-msg'))$('qf-msg').textContent=s};
function fileState(){const f=$('qf-file')?.files?.[0];if(!$('qf-drop'))return;$('qf-drop').classList.toggle('file-ok',!!f);$('qf-filename').textContent=f?.name||'Nenhum arquivo selecionado';$('qf-read').disabled=busy||!f;$('qf-remove').disabled=busy||!f;const check=$('qf-check-file');check.dataset.ok=String(!!f);check.textContent=(f?'✓ ':'○ ')+'Planilha Excel selecionada';}
function reset(){
 epoch++;busy=false;state=null;choices=new Map();prior=0;
 if($('qf-file'))$('qf-file').value='';
 if($('qf-preview'))$('qf-preview').replaceChildren();
 if($('qf-confirm'))$('qf-confirm').disabled=true;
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
 const e=epoch;try{const row=await latest();if(e!==epoch||!permitted())return;$('qf-last').textContent=row?'Última competência: '+row.competencia.slice(0,7)+' · '+row.total+' colaboradores · revisão '+row.revisao+' · '+new Date(row.importado_em).toLocaleString('pt-BR'):'Nenhuma competência importada.';}catch(err){if(e===epoch&&$('qf-last'))$('qf-last').textContent='Histórico indisponível. Verifique a conexão e a estrutura do banco.';}
}
function render(){
 const d=state;if(!d)return;
 const pending=d.duplicates.filter(([id])=>!choices.has(id)).length;
 const selected=[...choices.values()].filter(x=>x!==-1).length;
 const eligible=d.groups.size-d.duplicates.length+selected;
 $('qf-count').textContent=d.total+' registros lidos · '+d.missing+' sem SIGO · '+d.invalid+' inválidos · '+d.duplicates.length+' identificações duplicadas · '+eligible+' registros selecionados · '+pending+' conflitos pendentes';
 if(pending===0){const next=resolve(d,choices),before=new Map((d.baseline||[]).map(r=>[r.login_sigo,r]));let added=0,updated=0,unchanged=0;for(const r of next){const old=before.get(r.login_sigo);if(!old)added++;else if(Object.keys(fields).some(k=>r[k]!==old[k]))updated++;else unchanged++;before.delete(r.login_sigo);} $('qf-count').textContent+=' · '+added+' novos · '+updated+' atualizados · '+unchanged+' mantidos · '+before.size+' ausentes em relação à referência';}
 $('qf-confirm').disabled=busy||pending>0||eligible===0;
}
function preview(){
 const root=$('qf-preview');root.innerHTML='<p id="qf-count" role="status"></p>'+state.duplicates.map(([id,items],i)=>'<fieldset style="margin:12px 0;padding:12px;border:1px solid var(--ds-border,#dce5ef);border-radius:8px"><legend>Identificação SIGO: '+esc(id)+'</legend>'+items.map((r,j)=>'<label style="display:block;margin:8px 0"><input type="radio" name="qf-dup-'+i+'" data-qf-i="'+i+'" value="'+j+'"> '+esc(r.colaborador)+' · Supervisor: '+esc(r.responsavel_direto||'—')+' · Coordenador: '+esc(r.coordenador_operacoes||'—')+' · Gerente: '+esc(r.gerente||'—')+'</label>').join('')+'<label style="display:block;margin:8px 0"><input type="radio" name="qf-dup-'+i+'" data-qf-i="'+i+'" value="-1"> Desconsiderar todos os registros desta identificação</label></fieldset>').join('');
 root.onchange=e=>{const i=e.target.dataset.qfI;if(i!==undefined){choices.set(state.duplicates[Number(i)][0],Number(e.target.value));render();}};
 render();
}
function setBusy(value){busy=value;for(const id of ['qf-file','qf-month'])$(id).disabled=value;fileState();if(state)render();else $('qf-confirm').disabled=true;}
async function inspect(){
 if(busy||!permitted())return;
 const file=$('qf-file').files[0],month=$('qf-month').value;if(!file||!month||month>monthNow()){message('Selecione a competência válida e a planilha.');return;}
 const e=++epoch;state=null;choices=new Map();$('qf-preview').replaceChildren();setBusy(true);message('Validando planilha...');
 try{
  const d=prepare(await readRows(file));if(e!==epoch||!permitted())return;
  if(!d.groups.size)throw Error('Nenhum colaborador elegível.');
  const c=await client(),{data,error}=await c.from('sri_qf_imports').select('revisao,total').eq('competencia',month+'-01').order('revisao',{ascending:false}).limit(1);
  if(error)throw error;if(e!==epoch||!permitted())return;
  prior=data?.[0]?.revisao||0;
  const base=await c.from('sri_qf_imports').select('competencia,registros').lte('competencia',month+'-01').order('competencia',{ascending:false}).order('revisao',{ascending:false}).limit(1);
  if(base.error)throw base.error;if(e!==epoch||!permitted())return;
  state=d;state.month=month;state.baseline=base.data?.[0]?.registros||[];
  preview();message(prior?'Competência já importada. A confirmação criará uma revisão, preservando a anterior.':'Confira a prévia e resolva as duplicidades.');
 }catch(err){if(e===epoch){state=null;message('Não foi possível validar: '+(err.message||err));}}finally{if(e===epoch)setBusy(false);}
}
async function commit(){
 if(busy||!state||!permitted())return;
 let rows;try{rows=resolve(state,choices);}catch(err){message(err.message);return;}
 if(!rows.length)return;
 const month=state.month;if(month!==$('qf-month').value){message('Competência alterada. Valide novamente.');return;}
 if(!confirm('Confirmar '+rows.length+' colaboradores para '+month+'? '+(prior?'A revisão anterior será preservada.':'')))return;
 const e=epoch;setBusy(true);message('Gravando competência no banco...');
 try{const c=await client(),{error}=await c.rpc('sri_qf_import',{p_competencia:month+'-01',p_registros:rows,p_revisao_anterior:prior});
  if(error)throw error;if(e!==epoch||!permitted())return;reset();message('Importação concluída: '+rows.length+' colaboradores.');void refreshLatest();window.dispatchEvent(new Event('sri-quadro-funcional-imported'));
 }catch(err){if(e===epoch)message('Importação não concluída: '+(err.message||err));}finally{if(e===epoch)setBusy(false);}
}
function mount(){
 const tab=$('sri-ic-quadro');if(!tab)return;
 if(!permitted()){if($('qf-panel')){reset();$('qf-panel').remove();}return;}
 if($('qf-panel'))return;
 const panel=document.createElement('div');panel.id='qf-panel';panel.style.display='grid';panel.style.gap='14px';panel.style.minWidth='0';
 panel.innerHTML="<p class=\"v20-muted\">Importação mensal da hierarquia de colaboradores com identificação SIGO.</p><p class=\"v20-muted\"><strong>Homologação local:</strong> utilize somente dados fictícios.</p><div class=\"sri-ic-update\"><b>Última atualização</b><span id=\"qf-last\" role=\"status\">Consultando última competência...</span></div><div class=\"v3-controls\"><label for=\"qf-month\">Competência<input id=\"qf-month\" type=\"month\"></label></div><div class=\"source-upload\"><label class=\"dropzone\" id=\"qf-drop\" for=\"qf-file\" tabindex=\"0\" role=\"button\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M8 3h7l4 4v14H5V3h3\"/><path d=\"M15 3v5h5\"/><path d=\"M12 17V10m0 0-3 3m3-3 3 3\"/></svg><strong>Base Quadro Funcional</strong><small id=\"qf-filename\">Nenhum arquivo selecionado</small><span class=\"sri-ic-format\">XLSX</span><input id=\"qf-file\" type=\"file\" accept=\".xlsx\" hidden></label><button type=\"button\" id=\"qf-remove\" class=\"remove-file-action\" disabled>Remover Quadro Funcional</button></div><div class=\"sri-ic-checklist\"><b>Checklist de validação</b><ul><li id=\"qf-check-file\">○ Planilha Excel selecionada</li><li>Somente os cinco campos autorizados</li><li>Identificação SIGO obrigatória</li><li>Conferência manual das duplicidades</li></ul></div><div class=\"ra-actions\"><button id=\"qf-sample\" type=\"button\" class=\"btn btn-ghost\">Baixar planilha fictícia</button><button id=\"qf-read\" type=\"button\" class=\"btn btn-ghost\" disabled>Validar planilha</button><button id=\"qf-confirm\" type=\"button\" class=\"btn btn-primary\" disabled>Confirmar importação</button></div><p id=\"qf-msg\" role=\"status\" aria-live=\"polite\"></p><div id=\"qf-preview\"></div>";
 tab.append(panel);
 $('qf-month').value=monthNow();$('qf-month').max=monthNow();$('qf-read').onclick=inspect;$('qf-confirm').onclick=commit;
 for(const id of ['qf-month','qf-file'])$(id).onchange=()=>{epoch++;state=null;choices=new Map();$('qf-preview').replaceChildren();$('qf-confirm').disabled=true;fileState();message('Valide a planilha antes de confirmar.');};
 $('qf-remove').onclick=()=>{if(busy)return;$('qf-file').value='';$('qf-file').onchange();};
 $('qf-drop').onkeydown=e=>{if(!busy&&['Enter',' '].includes(e.key)){e.preventDefault();$('qf-file').click();}};
 fileState();
 $('qf-sample').onclick=()=>{if(typeof window.v195MakeXlsx!=='function'){message('Exportação indisponível.');return;}const rows=[['NICE_SIGO','COLABORADOR','RESPONSAVEL_DIRETO','COORD_OPERACOES','GERENTE'],...Array.from({length:18},(_,i)=>['SIGO.TESTE.'+String(i+1).padStart(2,'0'),'Operador fictício '+(i+1),'Supervisor fictício '+(1+i%3),'Coordenador fictício '+(1+i%2),'Gerente fictício 1']),['SIGO.TESTE.01','Operador fictício alternativo','Supervisor fictício 3','Coordenador fictício 2','Gerente fictício 1'],['','Registro fictício sem SIGO','','','']];window.v195MakeXlsx([['QUADRO FUNCIONAL',rows]],'QUADRO_FUNCIONAL_FICTICIO.xlsx',{report:true});};
 void refreshLatest();
}
window.sriQuadroFuncionalMount=mount;
window.sriQuadroFuncionalReset=()=>{reset();$('qf-panel')?.remove();};
function init(){mount();new MutationObserver(mount).observe(document.body,{attributes:true,attributeFilter:['data-v20-role']});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
