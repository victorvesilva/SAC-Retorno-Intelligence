/* Visual progress for SAC Reanálise. Status follows actual processing, never a simulated percentage. */
(function(root){
'use strict';
const stages=['Leitura do arquivo','Validação dos protocolos','Gravação no banco','Atualização da carteira','Confirmação'];
const format=v=>Number.isSafeInteger(v)&&v>=0?new Intl.NumberFormat('pt-BR').format(v):'Não informado';
function model(stage=0,outcome='running',refreshFailed=false){
 return stages.map((label,i)=>({label,state:outcome==='success'?'done':outcome==='warning'?(refreshFailed&&i===3?'warning':i===4?'warning':'done'):(i<stage?'done':i===stage?(outcome==='error'?'error':'active'):'pending')}));
}
if(typeof module!=='undefined'&&module.exports){module.exports={model,format};return;}
let active=null;
function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function ensureStyle(){
 if(document.getElementById('ra-progress-style'))return;
 const style=node('style');style.id='ra-progress-style';style.textContent=`
 #ra-progress{box-sizing:border-box;width:min(540px,calc(100vw - 28px));max-height:90vh;overflow:auto;margin:auto;padding:0;border:1px solid var(--ds-border,#dce5ef);border-radius:18px;background:var(--ds-surface,#fff);color:var(--ds-text,#17314e);box-shadow:0 24px 70px #081d4938;font:inherit}
 #ra-progress::backdrop{background:rgba(4,22,51,.65)}
 #ra-progress .rap-head{padding:24px 26px 16px;border-bottom:1px solid var(--ds-border,#dce5ef)}
 #ra-progress .rap-kicker{font-size:11px;letter-spacing:.09em;font-weight:800;color:var(--ds-link,#124b9e);text-transform:uppercase}
 #ra-progress h2{font-size:22px;margin:8px 0;color:var(--ds-text,#17314e)}#ra-progress p{margin:5px 0;overflow-wrap:anywhere;font-size:13px;line-height:1.5;color:var(--ds-muted,#52677f)}
 #ra-progress .rap-body{padding:18px 26px 24px}
 #ra-progress .rap-meter{height:8px;background:var(--ds-subtle,#e8eef5);border-radius:10px;overflow:hidden;margin:8px 0 20px}
 #ra-progress .rap-fill{height:100%;border-radius:10px;background:var(--ds-primary,#1764b5);transition:width .35s ease}
 #ra-progress .rap-list{display:grid;gap:12px;list-style:none;padding:0;margin:0}
 #ra-progress .rap-step{display:flex;align-items:center;gap:12px;font-size:14px;color:var(--ds-muted,#52677f)}
 #ra-progress .rap-mark{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;border:1px solid var(--ds-border,#cfdbe9);color:var(--ds-muted,#52677f);flex:none;font-weight:800}
 #ra-progress .rap-step[data-state=done] .rap-mark{border-color:var(--ds-success,#18864b);background:var(--ds-success-bg,#e9f7ee);color:var(--ds-success,#18864b)}
 #ra-progress .rap-step[data-state=active]{color:var(--ds-text,#17314e);font-weight:700}
 #ra-progress .rap-step[data-state=active] .rap-mark{border:3px solid #d5e5fa;border-top-color:var(--ds-primary,#1764b5);animation:rap-spin .8s linear infinite;box-sizing:border-box}
 #ra-progress .rap-step[data-state=warning] .rap-mark{background:var(--ds-warning-bg,#fff0df);color:var(--ds-warning,#a94d09);border-color:currentColor}
 #ra-progress .rap-step[data-state=error] .rap-mark{background:#fde9e9;color:#b42318;border-color:currentColor}
 #ra-progress .rap-status{padding:13px;margin-top:20px;border-radius:10px;background:var(--ds-subtle,#f5f8fd);font-size:13px;line-height:1.5;font-weight:600;overflow-wrap:anywhere}
 #ra-progress[data-outcome=success] .rap-status{background:var(--ds-success-bg,#e9f7ee);color:var(--ds-success,#18864b)}
 #ra-progress[data-outcome=warning] .rap-status{background:var(--ds-warning-bg,#fff0df);color:var(--ds-warning,#a94d09)}
 #ra-progress[data-outcome=error] .rap-status{background:#fde9e9;color:#b42318}
 #ra-progress .rap-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:16px}
 #ra-progress .rap-stat{border:1px solid var(--ds-border,#dce5ef);border-radius:10px;padding:11px;background:var(--ds-subtle,#f5f8fd);overflow-wrap:anywhere}
 #ra-progress .rap-stat span{display:block;font-size:12px;color:var(--ds-muted,#52677f)}
 #ra-progress .rap-stat strong{font-size:22px;color:var(--ds-link,#124b9e);display:block;margin-top:4px}
 #ra-progress .rap-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:9px;margin-top:20px}
 #ra-progress [hidden]{display:none!important}
 #ra-progress .rap-step[data-state=done] .rap-mark{animation:rap-pop .25s ease both}
 @keyframes rap-spin{to{transform:rotate(360deg)}}@keyframes rap-pop{from{transform:scale(.85);opacity:.5}to{transform:scale(1);opacity:1}}
 @media(prefers-reduced-motion:reduce){#ra-progress *,#ra-progress *::before{animation:none!important;transition:none!important}}
 @media(max-width:450px){#ra-progress .rap-head,#ra-progress .rap-body{padding:16px}#ra-progress .rap-stat strong{font-size:18px}}
 `;document.head.append(style);
}
function start(mode,file,options={}){
 const labels=options.stages||stages;
 active?.dispose();ensureStyle();
 let stage=0,outcome='running',refreshFailed=false,disposed=false;
 const d=node('dialog');d.id='ra-progress';d.setAttribute('aria-labelledby','rap-title');d.setAttribute('aria-describedby','rap-status');
 const head=node('div','rap-head'),kicker=node('div','rap-kicker',(options.area||'SAC REANÁLISE')+' · '+mode),title=node('h2','','Processando importação');title.id='rap-title';
 head.append(kicker,title,node('p','',file||''));
 const body=node('div','rap-body'),meter=node('div','rap-meter'),fill=node('div','rap-fill'),list=node('ol','rap-list'),status=node('div','rap-status'),stats=node('div','rap-stats'),actions=node('div','rap-actions');
 meter.setAttribute('role','progressbar');meter.setAttribute('aria-label','Etapas concluídas');meter.setAttribute('aria-valuemin','0');meter.setAttribute('aria-valuemax',String(stages.length));meter.append(fill);
 status.id='rap-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
 const rows=labels.map(label=>{const row=node('li','rap-step'),mark=node('span','rap-mark'),name=node('span','',label);mark.setAttribute('aria-hidden','true');row.append(mark,name);list.append(row);return {row,mark,name,label};});
 stats.hidden=actions.hidden=true;body.append(meter,list,status,stats,actions);d.append(head,body);document.body.append(d);
 const render=message=>{
  if(disposed)return;d.dataset.outcome=outcome;
  const current=model(stage,outcome,refreshFailed).map((entry,i)=>({...entry,label:labels[i]}));
  current.forEach(({state},i)=>{const {row,mark,name,label}=rows[i];if(row.dataset.state!==state){row.dataset.state=state;mark.textContent=state==='done'?'✓':state==='warning'||state==='error'?'!':state==='active'?'':String(i+1);name.textContent=label+(state==='done'?' · concluída':state==='warning'?' · ressalva':state==='error'?' · não confirmada':state==='active'?' · em andamento':'');}});
  const done=current.filter(x=>x.state==='done').length;meter.setAttribute('aria-valuenow',String(done));meter.setAttribute('aria-valuetext',done+' de '+stages.length+' etapas concluídas');fill.style.width=(done/stages.length*100)+'%';status.textContent=message;
 };
 const api={show(){if(!disposed&&!d.open){try{d.showModal();}catch{}}},
 phase(index,message){if(disposed||outcome!=='running')return;stage=Math.max(stage,Math.min(index,4));render(message);},
 suspend(){if(d.open)d.close();},
 dispose(){if(disposed)return;disposed=true;if(d.open)d.close();d.remove();if(active===api)active=null;},
 finish({kind='success',message,metrics=[],details,refreshIssue=false}={}){if(disposed)return;outcome=kind;refreshFailed=refreshIssue;title.textContent=kind==='error'?'Importação não confirmada':kind==='warning'?'Importação concluída com ressalvas':'Importação concluída com sucesso!';render(message||'');stats.replaceChildren();for(const [label,value]of metrics){const card=node('div','rap-stat');card.append(node('span','',label),node('strong','',format(value)));stats.append(card);}stats.hidden=!metrics.length;actions.replaceChildren();if(details){const b=node('button','v20-button secondary','Ver detalhes');b.type='button';b.onclick=()=>{api.dispose();details();};actions.append(b);}const ok=node('button','btn btn-primary','Concluir');ok.type='button';ok.onclick=()=>api.dispose();actions.append(ok);actions.hidden=false;api.show();ok.focus();}
 };
 d.addEventListener('cancel',e=>{e.preventDefault();if(outcome!=='running')api.dispose();});
 active=api;render('Preparando a leitura da base…');api.show();return api;
}
root.sriRaProgress={start,reset:()=>active?.dispose()};
})(typeof window==='undefined'?globalThis:window);