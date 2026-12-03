/* Central de Importações — layout e conferência; preserva os processadores e as permissões existentes. */
(function(global){
'use strict';
const fmt=new Intl.NumberFormat('pt-BR');
const dayFmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
const dateFmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
function day(v){if(v==null||v==='')return '';const d=new Date(v);if(!Number.isFinite(+d))return '';const parts=Object.fromEntries(dayFmt.formatToParts(d).map(p=>[p.type,p.value]));return parts.year+'-'+parts.month+'-'+parts.day;}
function compare(rows,previous,key){
 const ids=new Set();for(const row of rows||[]){const id=row?.[key];if(id!=null&&String(id).trim())ids.add(String(id));}
 if(previous==null)return {total:ids.size,newCount:null,existing:null};
 const old=new Set();for(const row of previous){const id=row?.[key];if(id!=null&&String(id).trim())old.add(String(id));}
 let existing=0;for(const id of ids)if(old.has(id))existing++;
 return {total:ids.size,newCount:ids.size-existing,existing};
}
function filterHistory(rows,op,from,to){return rows.filter(row=>{const d=day(row.at);return d&&(!op||op===row.op)&&(!from||d>=from)&&(!to||d<=to);}).sort((a,b)=>+new Date(b.at)-+new Date(a.at));}
function groupDays(rows){const result=new Map();for(const row of rows){const d=day(row.at);if(!d)continue;const entry=result.get(d)||{day:d,retorno:0,reanalise:0};if(row.op==='retorno'||row.op==='reanalise')entry[row.op]++;result.set(d,entry);}return [...result.values()].sort((a,b)=>a.day.localeCompare(b.day));}
global.sriImportCenterCore={compare,filterHistory,groupDays};
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id);
const node=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;};
const val=n=>n==null?'—':fmt.format(n);
const ops=[['retorno','SAC Retorno'],['reanalise','SAC Reanálise'],['historico','Histórico'],['seguranca','Segurança e backup']];
const label=op=>op==='retorno'?'SAC Retorno':'SAC Reanálise';
let locked=null,active='retorno',modal=null,signature='',lastRoot=null,selectedHistory=null;
const css='\
#sri-ic-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}\
#sri-ic-tabs button{flex:1 1 130px;min-width:0;min-height:44px;white-space:normal}\
#sri-ic-tabs [aria-selected=true]{background:#124b9e!important;color:white!important;border-color:#124b9e!important}\
#sri-ic-tabs button:focus-visible,#sri-ic-confirm button:focus-visible,#sri-ic-history-tools input:focus-visible,#sri-ic-history-tools select:focus-visible{outline:3px solid #e38b15;outline-offset:2px}\
#sri-ic-tabs [hidden],.sri-ic-pane[hidden],#sri-ic-history-empty[hidden]{display:none!important}\
.sri-ic-pane{min-width:0;display:grid;gap:14px}\
.sri-ic-pane h3{margin:0;color:var(--navy,#183e7c);font-size:17px}\
.sri-ic-pane p{margin:0;line-height:1.5;overflow-wrap:anywhere}\
#sri-ic-retorno .upload-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}\
#sri-ic-retorno .source-upload,#sri-ic-reanalise .source-upload{min-width:0}\
#sri-ic-reanalise .source-upload{display:grid;gap:8px;max-width:100%}\
.sri-ic-pane .dropzone{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;min-height:136px;overflow-wrap:anywhere}\
.sri-ic-pane .dropzone svg{width:26px;height:26px}\
.sri-ic-format{font-size:11px;font-weight:800;border:1px solid #a8c4ec;border-radius:6px;padding:3px 8px;color:var(--navy,#18479a)}\
.sri-ic-update,.sri-ic-checklist,.sri-ic-history-block,.sri-ic-sensitive{border:1px solid var(--line,#d7e3f6);border-radius:12px;padding:14px;min-width:0}\
.sri-ic-update{display:flex;gap:9px;flex-wrap:wrap;align-items:center}\
.sri-ic-update span{overflow-wrap:anywhere}\
.sri-ic-checklist ul{margin:8px 0 0;padding-left:20px;display:grid;gap:5px}\
.sri-ic-checklist li[data-ok=true]{color:#19804b}\
.sri-ic-sensitive{border-color:#e1a9a9;display:grid;gap:10px}\
.sri-ic-sensitive h4{margin:0;color:#9b3333}\
#sri-ic-history-tools{display:flex;gap:10px;flex-wrap:wrap;align-items:end}\
#sri-ic-history-tools label{display:grid;gap:4px;flex:1 1 130px;font-size:12px;min-width:0}\
#sri-ic-history-tools input,#sri-ic-history-tools select{width:100%;min-width:0;box-sizing:border-box;padding:8px;border:1px solid var(--line,#bbcce0);border-radius:6px;background:var(--surface,#fff);color:var(--ink,#183e7c)}\
.sri-ic-scroll{max-width:100%;overflow:auto}\
.sri-ic-scroll table{width:100%;border-collapse:collapse;font-size:12px}\
.sri-ic-scroll th,.sri-ic-scroll td{padding:9px;text-align:left;border-bottom:1px solid var(--line,#d7e3f6);overflow-wrap:anywhere}\
.sri-ic-scroll td:nth-child(3){max-width:300px}\
.sri-ic-chart{display:grid;gap:7px;max-height:280px;overflow:auto;margin-top:12px}\
.sri-ic-chart-row{display:grid;grid-template-columns:80px minmax(0,1fr);gap:8px;align-items:center;font-size:11px}\
.sri-ic-bar{display:flex;min-height:24px;border-radius:5px;overflow:hidden}\
.sri-ic-bar span{display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;font-weight:bold;min-width:0}\
.sri-ic-bar .retorno{background:#1758a8}.sri-ic-bar .reanalise{background:#217b6d}\
#sri-ic-confirm{width:min(560px,calc(100vw - 32px));max-height:85vh;overflow:auto;box-sizing:border-box;border:1px solid var(--line,#b4c9e3);border-radius:16px;padding:22px;background:#fff;color:#17355d}\
#sri-ic-confirm::backdrop{background:#122a4ca6}\
#sri-ic-confirm h3{margin:0 0 12px;font-size:20px}\
#sri-ic-confirm p{line-height:1.5;overflow-wrap:anywhere}\
#sri-ic-confirm .sri-ic-preview{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin:12px 0}\
#sri-ic-confirm .sri-ic-preview div{border:1px solid #d7e3f6;border-radius:9px;padding:10px}\
#sri-ic-confirm .sri-ic-preview strong{display:block;font-size:22px;color:#124b9e}\
#sri-ic-confirm .sri-ic-confirm-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-top:16px}\
#sri-ic-reanalise[aria-busy=true] #ra-import-message::before{content:"";display:inline-block;width:12px;height:12px;border:2px solid #b5cde8;border-top-color:#1758a8;border-radius:50%;margin-right:8px;animation:sri-ic-spin .8s linear infinite}\
@keyframes sri-ic-spin{to{transform:rotate(360deg)}}\
@media(prefers-reduced-motion:reduce){#sri-ic-reanalise[aria-busy=true] #ra-import-message::before{animation:none}#import .progress-run{transition:none!important;animation:none!important}}\
@media(max-width:600px){#sri-ic-retorno .upload-grid{grid-template-columns:minmax(0,1fr)!important}#sri-ic-tabs button{flex-basis:calc(50% - 8px)}.sri-ic-pane{gap:10px}#sri-ic-confirm{padding:16px}}';
function style(){if($('sri-ic-style'))return;const s=node('style');s.id='sri-ic-style';s.textContent=css;document.head.append(s);}
function move(parent,child){if(parent&&child&&child.parentElement!==parent)parent.append(child);}
function pane(id){return $('sri-ic-'+id);}
function show(key,focus=false){const ctx=global.sriGetOperationContext?.();if(locked||!pane(key)||$('sri-ic-tab-'+key)?.hidden||ctx&&['retorno','reanalise'].includes(key)&&key!==ctx)return;active=key;for(const [k]of ops){const b=$('sri-ic-tab-'+k),p=pane(k);if(!b||!p)continue;b.setAttribute('aria-selected',String(k===key));b.tabIndex=k===key?0:-1;p.hidden=k!==key;}if(focus)$('sri-ic-tab-'+key)?.focus();if(key==='historico')renderHistory();return true;}
function block(title,cls){const el=node('div',cls);el.append(node('h4','',title));return el;}
function updateBox(p,id){const el=node('div','sri-ic-update');el.id=id;el.append(node('b','','Última atualização'),node('span','','Aguardando extração'));p.append(el);return el;}
function checks(p,id){const el=node('div','sri-ic-checklist');el.id=id;el.append(node('b','','Checklist de validação'),node('ul'));p.append(el);return el;}
function setChecks(id,items){const list=$(id)?.querySelector('ul');if(!list)return;const sig=JSON.stringify(items);if(list.dataset.signature===sig)return;list.dataset.signature=sig;list.replaceChildren(...items.map(([ok,text])=>{const li=node('li','',(ok?'✓ ':'○ ')+text);li.dataset.ok=String(ok);return li;}));}
function addFormat(id,format){const e=$(id);if(e&&!e.querySelector('.sri-ic-format')){const badge=node('span','sri-ic-format',format);badge.setAttribute('aria-label','Formato de arquivo '+format);e.append(badge);e.tabIndex=0;e.setAttribute('role','button');e.addEventListener('keydown',event=>{if(!locked&&['Enter',' '].includes(event.key)){event.preventDefault();e.querySelector('input[type=file]')?.click();}});}}
function setupHistory(p){
 const tools=node('div');tools.id='sri-ic-history-tools';
 const input=(id,text,type)=>{const l=node('label','',text),e=node(type==='select'?'select':'input');e.id=id;if(type==='select'){for(const [v,n]of [['','Todas as operações'],['retorno','SAC Retorno'],['reanalise','SAC Reanálise']]){const opt=node('option','',n);opt.value=v;e.append(opt);}}else e.type=type;l.append(e);tools.append(l);e.addEventListener('change',()=>{signature='';renderHistory()});};
 input('sri-ic-op','Operação','select');input('sri-ic-from','De','date');input('sri-ic-to','Até','date');p.append(tools);
 const b=node('div','sri-ic-history-block');b.append(node('h3','','Evolução das importações'));const legend=node('p','','Quantidade de rodadas por dia · Azul: Retorno · Verde: Reanálise');b.append(legend);
 const chart=node('div','sri-ic-chart');chart.id='sri-ic-chart';chart.setAttribute('aria-label','Número de importações por dia e operação');b.append(chart);p.append(b);
 const tableWrap=node('div','sri-ic-scroll'),table=node('table'),head=node('thead'),row=node('tr');for(const name of ['Data e hora','Operação','Arquivo(s)','Novos','Existentes/atualizados','Ocorrências','Detalhes'])row.append(node('th','',name));head.append(row);table.append(head);const body=node('tbody');body.id='sri-ic-history-body';table.append(body);tableWrap.append(table);p.append(tableWrap);
 const empty=node('p','','Nenhuma importação no período selecionado.');empty.id='sri-ic-history-empty';p.append(empty);const detail=node('div','sri-ic-history-block');detail.id='sri-ic-history-detail';detail.hidden=true;p.append(detail);p.append(node('p','','O histórico reúne os registros disponíveis para este perfil. Retorno usa as extrações registradas neste navegador; Reanálise usa o histórico autorizado da operação. Os volumes não são somados entre operações.'));
}
function raHistory(){return global.sriRaImportHistory?.()||null;}
function readHistory(){
 let ret=[];try{if(typeof v2History!=='undefined'&&Array.isArray(v2History))ret=v2History.map(h=>({op:'retorno',at:h.timestamp,files:[h.sacName,h.ativoName].filter(Boolean).join(' / '),newCount:h.added,existing:h.retained,issue:h.missing==null?'—':val(h.missing)+' ausentes',total:h.unique??h.total,changed:h.changed,filialReturns:h.filialReturns}));}catch{}
 const ra=raHistory();return ret.concat((ra||[]).map(h=>({op:'reanalise',at:h.imported_at,files:h.source_name,newCount:h.new_count,existing:h.updated_count,issue:val(h.conflict_count)+' conflitos'+(h.incomplete?' · Parcial':'')})));
}
function renderHistory(){
 if(!pane('historico')||active!=='historico')return;
 const op=$('sri-ic-op'),from=$('sri-ic-from').value,to=$('sri-ic-to').value,hasRA=raHistory()!==null;
 const ctx=global.sriGetOperationContext?.();const option=op.querySelector('[value=reanalise]');option.disabled=!hasRA;if(ctx){op.value=ctx==='consolidado'?'':ctx;op.parentElement.classList.add('sri-context-filter-hidden');op.parentElement.hidden=true;}else{op.parentElement.hidden=false;if(!hasRA&&op.value==='reanalise')op.value='';}
 const rows=from&&to&&from>to?[]:filterHistory(readHistory(),op.value,from,to),sig=JSON.stringify([op.value,from,to,rows]);if(sig===signature)return;signature=sig;
 const detail=$('sri-ic-history-detail');selectedHistory=null;detail.hidden=true;detail.replaceChildren();const body=$('sri-ic-history-body');body.replaceChildren(...rows.map(r=>{const tr=node('tr');for(const v of [dateFmt.format(new Date(r.at)),label(r.op),r.files||'—',val(r.newCount),val(r.existing),r.issue])tr.append(node('td','',v));const td=node('td'),btn=node('button','light-button','Conferir');btn.type='button';btn.setAttribute('aria-label','Conferir importação de '+label(r.op)+' em '+dateFmt.format(new Date(r.at)));btn.onclick=()=>{selectedHistory=r;detail.replaceChildren(node('h3','','Detalhes da importação'),node('p','',label(r.op)+' · '+dateFmt.format(new Date(r.at))),node('p','',r.files||'Arquivo não identificado'),node('p','','Novos: '+val(r.newCount)+' · Existentes/atualizados: '+val(r.existing)+' · '+r.issue));if(r.op==='retorno')detail.append(node('p','','Carteira única: '+val(r.total)+' · Alterados: '+val(r.changed)+' · Retornos filial: '+val(r.filialReturns)));detail.hidden=false;detail.scrollIntoView({block:'nearest'});};td.append(btn);tr.append(td);return tr;}));
 const empty=$('sri-ic-history-empty');empty.hidden=rows.length>0;empty.textContent=from&&to&&from>to?'A data inicial deve ser anterior à final.':'Nenhuma importação no período selecionado.';
 const chart=$('sri-ic-chart'),groups=groupDays(rows),max=Math.max(1,...groups.map(g=>g.retorno+g.reanalise));chart.replaceChildren(...groups.map(g=>{const row=node('div','sri-ic-chart-row');row.append(node('span','',g.day.split('-').reverse().join('/')));const bar=node('div','sri-ic-bar');for(const k of ['retorno','reanalise'])if(g[k]){const span=node('span',k,val(g[k]));span.style.width=100*g[k]/max+'%';span.title=label(k)+': '+g[k];bar.append(span);}row.append(bar);return row;}));
 const retHistory=$('v114-history-collapse'),ra=$('ra-import-history-details');if(retHistory)retHistory.hidden=op.value==='reanalise';if(ra)ra.hidden=op.value==='retorno';
}
function mount(){
 const root=$('import'),wrap=root?.querySelector('.source-unified');if(!wrap)return;
 if(lastRoot!==root){active='retorno';signature='';lastRoot=root;}
 if(!$('sri-ic-tabs')){
  style();const heading=root.querySelector('h2');if(heading)heading.textContent='Central de Importações';
  const sub=root.querySelector('.section-heading p');if(sub)sub.textContent='Importe, confira e acompanhe as atualizações de cada operação.';
  const nav=node('nav');nav.id='sri-ic-tabs';nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Central de Importações');wrap.prepend(nav);
  for(const [key,name]of ops){const p=node('section','sri-ic-pane');p.id='sri-ic-'+key;p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby','sri-ic-tab-'+key);const btn=node('button','v20-button secondary',name);btn.type='button';btn.id='sri-ic-tab-'+key;btn.setAttribute('role','tab');btn.setAttribute('aria-controls',p.id);btn.onclick=()=>{if(show(key)&&['retorno','reanalise'].includes(key))global.sriSetOperationFromModule?.(key,'import');};nav.append(btn);wrap.append(p);p.append(node('h3','',name));}
  nav.addEventListener('keydown',e=>{if(locked||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const buttons=[...nav.querySelectorAll('button:not([hidden])')],i=buttons.indexOf(document.activeElement);if(i<0)return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;buttons[next].focus();buttons[next].click();});
  updateBox(pane('retorno'),'sri-ic-ret-update');checks(pane('retorno'),'sri-ic-ret-check');updateBox(pane('reanalise'),'sri-ic-ra-update');checks(pane('reanalise'),'sri-ic-ra-check');
  setupHistory(pane('historico'));const sec=pane('seguranca');sec.append(node('p','','Backup e restauração preservam os controles atuais. As ações de exclusão ficam separadas da rotina de importação.'));
  const danger=block('Ações sensíveis','sri-ic-sensitive');danger.id='sri-ic-sensitive';danger.append(node('p','','Revise o impacto e confirme nas telas existentes antes de limpar ou excluir dados.'));sec.append(danger);
 }
 const ret=pane('retorno'),ra=pane('reanalise'),hist=pane('historico'),sec=pane('seguranca'),danger=$('sri-ic-sensitive');
 for(const el of [wrap.querySelector('.upload-grid'),$('v52-pair-notice'),$('v57-last-import'),wrap.querySelector('.v20-saneamento-hint'),wrap.querySelector('.upload-foot'),$('progress-box'),wrap.querySelector('.source-current-actions'),$('v3-preflight')?.closest('details'),wrap.querySelector('.v195-shortcut'),$('v53-import-notice')])move(ret,el);
 move(ra,$('ra-import-panel'));move(hist,$('v114-history-collapse'));move(hist,$('ra-import-history-details'));move(sec,$('v42-vault'));if($('v42-vault')?.nextElementSibling!==danger)sec.append(danger);move(danger,$('remove-active-extraction'));move(danger,$('v42-forget-current'));move(danger,$('source-history-details'));
 const grid=ret.querySelector('.upload-grid');grid?.classList.remove('ra-three-sources');
 const hasRA=!!$('ra-import-panel'),ctx=global.sriGetOperationContext?.();const retBtn=$('sri-ic-tab-retorno'),raBtn=$('sri-ic-tab-reanalise');retBtn.hidden=!!ctx&&ctx!=='retorno';raBtn.hidden=!hasRA||!!ctx&&ctx!=='reanalise';retBtn.textContent=ctx?'Importação':'SAC Retorno';raBtn.textContent=ctx?'Importação':'SAC Reanálise';let hint=$('sri-import-operation-hint');if(!hint){hint=node('p','v20-muted','Selecione uma frente no filtro global para importar. Histórico e segurança permanecem disponíveis.');hint.id='sri-import-operation-hint';$('sri-ic-tabs').after(hint);}hint.hidden=ctx!=='consolidado';
 if(!locked&&['retorno','reanalise'].includes(active)&&$( 'sri-ic-tab-'+active)?.hidden){active=ctx==='retorno'?'retorno':ctx==='reanalise'&&hasRA?'reanalise':ctx?'historico':'retorno';if(modal)modal.close('cancel');}
 const histOp=$('sri-ic-op');if(histOp&&ctx){histOp.parentElement.classList.add('sri-context-filter-hidden');histOp.parentElement.hidden=true;}const legacyRet=$('v114-history-collapse'),legacyRA=$('ra-import-history-details');if(legacyRet)legacyRet.hidden=ctx==='reanalise';if(legacyRA)legacyRA.hidden=ctx==='retorno';
 for(const [k]of ops){const b=$('sri-ic-tab-'+k),p=pane(k);b.setAttribute('aria-selected',String(k===active));b.tabIndex=k===active?0:-1;p.hidden=k!==active;}
 addFormat('drop-sac','CSV');addFormat('drop-ativo','CSV');addFormat('ra-drop','XLSX');
 const retUpdate=$('active-extraction-info')?.textContent||'Aguardando extração';$('sri-ic-ret-update').lastChild.textContent=retUpdate;
 const imports=raHistory();const last=imports?.at(-1);$('sri-ic-ra-update').lastChild.textContent=last&&day(last.imported_at)?dateFmt.format(new Date(last.imported_at)):'Aguardando extração';
 const pair=$('v52-pair-notice'),sac=$('drop-sac')?.classList.contains('file-ok'),ativo=$('drop-ativo')?.classList.contains('file-ok'),rf=$('ra-file')?.files?.[0];
 const checksPassed=(()=>{try{return typeof v3Preflight!=='undefined'&&v3Preflight.length===2&&v3Preflight.every(c=>c.valid&&c.filename===ui.files[c.type]?.name);}catch{return false;}})();setChecks('sri-ic-ret-check',[[sac,'Base SAC selecionada (CSV)'],[ativo,'Base ATIVO selecionada (CSV)'],[pair?.classList.contains('good'),'Arquivos da mesma rodada identificada'],[checksPassed,'Estrutura das bases verificada']]);
 setChecks('sri-ic-ra-check',[[!!rf,'Arquivo selecionado'],[!!rf&&/\.xlsx$/i.test(rf.name)&&rf.size<=50*1024*1024,'Formato XLSX de até 50 MB'],[false,'Colunas, elegibilidade e conflitos conferidos antes de publicar']]);
 if(active==='historico')renderHistory();
}
function begin(op){const ctx=global.sriGetOperationContext?.();if(locked||ctx&&['retorno','reanalise'].includes(op)&&ctx!==op)return false;locked=op;const root=$('import');if(root){root.dataset.sriIcBusy=op;pane(op)?.setAttribute('aria-busy','true');for(const btn of $('sri-ic-tabs')?.querySelectorAll('button')||[])btn.disabled=true;}return true;}
function end(op){if(locked!==op)return;locked=null;$('import')?.removeAttribute('data-sri-ic-busy');pane(op)?.removeAttribute('aria-busy');for(const btn of $('sri-ic-tabs')?.querySelectorAll('button')||[])btn.disabled=false;mount();}
function confirmPreview(op,data){
 if(!locked||locked!==op)return Promise.resolve(false);
 if(document.body.classList.contains('v20-not-logged'))return Promise.resolve(false);
 return new Promise(resolve=>{
  if(modal)modal.close('cancel');
  const d=node('dialog');modal=d;d.id='sri-ic-confirm';d.setAttribute('aria-labelledby','sri-ic-confirm-title');
  const h=node('h3','','Conferir importação — '+label(op));h.id='sri-ic-confirm-title';d.append(h,node('p','',data.files||''));
  const info=node('p','',data.description||'Confira os dados antes de confirmar.');d.append(info);
  const preview=node('div','sri-ic-preview');for(const [name,value]of [['Protocolos únicos',data.total],['Novos (prévia)',data.newCount],['Existentes (prévia)',data.existing]]){const box=node('div');box.append(node('span','',name),node('strong','',val(value)));preview.append(box);}d.append(preview);
  if(data.warning)d.append(node('p','',data.warning));d.append(node('p','','Prévia baseada na referência disponível nesta sessão. O processamento oficial mantém suas regras e validações atuais.'));
  const actions=node('div','sri-ic-confirm-actions'),cancel=node('button','v20-button secondary','Cancelar'),ok=node('button','btn btn-primary','Confirmar importação');cancel.type=ok.type='button';cancel.onclick=()=>d.close('cancel');ok.onclick=()=>d.close('confirm');actions.append(cancel,ok);d.append(actions);
  d.addEventListener('close',()=>{const answer=d.returnValue==='confirm';d.remove();if(modal===d)modal=null;resolve(answer);},{once:true});document.body.append(d);
  try{d.showModal();cancel.focus();}catch{d.remove();modal=null;resolve(false);}
 });
}
function guard(e){if(!locked||!e.target.closest?.('#import'))return;if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;if(e.type==='click'&&!e.target.closest('button,label,input,select,summary,a'))return;e.preventDefault();e.stopImmediatePropagation();}
for(const ev of ['click','change','drop','keydown'])document.addEventListener(ev,guard,true);
function resetSession(){signature='';selectedHistory=null;if(modal)modal.close('cancel');$('sri-ic-history-body')?.replaceChildren();$('sri-ic-chart')?.replaceChildren();const detail=$('sri-ic-history-detail');if(detail){detail.replaceChildren();detail.hidden=true;}if(active==='reanalise')active='retorno';mount();}
global.sriImportCenter={begin,end,confirmPreview,compare,isBusy:()=>!!locked,resetSession,selectOperation:key=>{if(!['consolidado','retorno','reanalise'].includes(key)||locked)return false;mount();return show(key==='consolidado'?'historico':key)===true;}};
function tick(){try{if(modal&&document.body.classList.contains('v20-not-logged'))modal.close('cancel');if($('import')?.classList.contains('active')||!$('sri-ic-tabs'))mount();}catch(error){console.error('Central de Importações:',error);}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',tick);else tick();
setInterval(tick,500);
})(typeof window==='undefined'?globalThis:window);
