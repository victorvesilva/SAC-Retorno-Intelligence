/* Sincronização Inteligente: estado e retentativas independentes; sem gravar dados. */
(function(root){
'use strict';
function createCoordinator({clock=Date.now,schedule=setTimeout,cancel=clearTimeout,canRun=()=>true,notify=()=>{},delays=[5000,10000,20000]}={}){
 let epoch=0,items=new Map(),history=[];
 function emit(){notify(snapshot(),history.slice());}
 function snapshot(){return [...items.values()].map(({id,label,state,attempt,lastAt,nextAt,reason,confirmed})=>({id,label,state,attempt,lastAt,nextAt,reason,confirmed}));}
 function record(item,state,reason=''){item.state=state;item.reason=reason;history.push({id:item.id,state,at:clock(),attempt:item.attempt,reason});history=history.slice(-40);emit();}
 function clearTimer(item){if(item.timer!=null)cancel(item.timer);item.timer=null;item.nextAt=null;}
 function reset(){epoch++;for(const item of items.values())clearTimer(item);items=new Map();history=[];emit();}
 function configure(defs){reset();for(const d of defs)items.set(d.id,{...d,state:'loading',attempt:0,lastAt:null,nextAt:null,reason:'',confirmed:false,timer:null,inflight:null});emit();}
 function run(id,{manual=false}={}){
  const item=items.get(id);if(!item)return Promise.resolve(false);if(item.inflight)return item.inflight;
  if(!canRun()){clearTimer(item);record(item,'waiting','Aguardando conexão ou aba ativa');return Promise.resolve(false);}
  clearTimer(item);if(manual)item.attempt=0;
  const generation=epoch;item.attempt++;record(item,'loading');
  const task=Promise.resolve().then(()=>item.load()).then(result=>{
   if(generation!==epoch)return false;
   if(result!==true&&result!=='empty')throw Error('Leitura não confirmada');
   item.lastAt=clock();item.confirmed=true;item.attempt=0;record(item,result==='empty'?'empty':'ready');return true;
  }).catch(error=>{
   if(generation!==epoch)return false;
   const reason=error?.message==='Leitura não confirmada'?'Leitura não confirmada':'Falha na consulta';
   const delay=delays[item.attempt-1];if(delay!==undefined){item.nextAt=clock()+delay;item.timer=schedule(()=>{item.timer=null;void run(id);},delay);record(item,'retrying',reason);}else record(item,'error',reason);
   return false;
  }).finally(()=>{if(generation===epoch)item.inflight=null;});
  item.inflight=task;return task;
 }
 function start(){return Promise.all([...items.keys()].map(id=>run(id)));}
 function retry(){return Promise.all([...items.values()].filter(x=>['retrying','error','waiting','stale'].includes(x.state)).map(x=>run(x.id,{manual:true})));}
 function note(id,ok,{empty=false}={}){
  const item=items.get(id);if(!item||item.inflight)return;
  if(ok){clearTimer(item);item.lastAt=clock();item.confirmed=true;item.attempt=0;const next=empty?'empty':'ready';if(item.state===next)emit();else record(item,next);}
  else if(item.confirmed&&['ready','empty'].includes(item.state)){record(item,'stale','Última consulta não confirmada');}
 }
 return {configure,start,run,retry,reset,snapshot,note,history:()=>history.slice()};
}
// Fila coalescente: retém a revisão pendente enquanto outra gravação está em andamento.
// Falhas são explícitas, sem sobrescrever dados de outra sessão nem repetir cegamente.
function createSaveQueue({save,allowed=()=>true,notify=()=>{},schedule=setTimeout,cancel=clearTimeout,delay=1200}){
 let generation=0,wanted=0,saved=0,running=false,failed=false,timer=null,disposed=false;
 function state(){return {pending:wanted>saved,busy:running,failed};}
 function emit(){notify(state());}
 function arm(ms=delay){if(disposed||timer!==null||running||failed||wanted<=saved)return;timer=schedule(()=>{timer=null;void flush();},ms);}
 async function flush(){
  if(disposed||running||failed||wanted<=saved)return false;
  if(!allowed()){arm();return false;}
  const target=wanted,g=generation;running=true;emit();
  try{const ok=await save();if(g!==generation)return false;if(ok!==true)throw Error('Salvamento não confirmado');saved=target;return true;}
  catch(e){if(g===generation)failed=true;return false;}
  finally{if(g===generation){running=false;emit();arm();}}
 }
 function enqueue(){if(disposed)return;wanted++;emit();arm();}
 function retry(){if(disposed)return;failed=false;emit();arm(0);}
 function reset(){generation++;if(timer!==null)cancel(timer);timer=null;wanted=0;saved=0;running=false;failed=false;emit();}
 return {enqueue,retry,reset,state,flush,dispose:()=>{disposed=true;reset();}};
}
function display(connection,start,local){
 if(connection==='offline')return {kind:'offline',text:'Sem conexão'};
 if(connection==='session')return {kind:'session',text:'Sessão necessária'};
 if(connection==='checking')return {kind:'checking',text:'Verificando conexão…'};
 if(local.failed||local.pending)return {kind:'pending',text:'Online · Salvamento pendente'};
 if(start.some(x=>['retrying','error','waiting','stale'].includes(x.state)))return {kind:'pending',text:'Online · Sincronização parcial'};
 if(local.busy||start.some(x=>x.state==='loading'))return {kind:'syncing',text:'Online · Sincronizando'};
 return {kind:'online',text:start.length?'Online · Sincronizado':'Online'};
}
// A revisão precisa representar inclusões, alterações, exclusões e escopo de acesso.
// Se não houver revisão confiável, a leitura completa continua sendo a fonte de verdade.
function createIncrementalReader({manifest,read,apply,current=()=>true,clock=Date.now,fullEvery=300000}){
 let generation=0,confirmed=null,fullAt=null,inflight=null;
 const stats={checks:0,full:0,skipped:0,unstable:0,failures:0};
 function reset(){generation++;confirmed=null;fullAt=null;inflight=null;for(const k of Object.keys(stats))stats[k]=0;}
 function invalidate(){confirmed=null;fullAt=null;}
 function run({force=false}={}){
  if(inflight)return inflight;
  const g=generation,valid=()=>g===generation&&current();
  const probe=async()=>{stats.checks++;const result=await manifest();return typeof result==='string'&&result.length>0?result:null;};
  const job=Promise.resolve().then(async()=>{
   if(!valid())return {status:'cancelled'};
   let before=await probe();if(!valid())return {status:'cancelled'};
   if(!force&&before!==null&&before===confirmed&&fullAt!==null&&clock()-fullAt<fullEvery){stats.skipped++;return {status:'unchanged'};}
   for(let attempt=0;attempt<2;attempt++){
    stats.full++;const data=await read();if(!valid())return {status:'cancelled'};
    const after=await probe();if(!valid())return {status:'cancelled'};
    if(before!==null&&after!==null&&before!==after){stats.unstable++;before=after;continue;}
    await apply(data);if(!valid())return {status:'cancelled'};
    confirmed=before!==null&&after===before?after:null;fullAt=clock();return {status:'applied'};
   }
   invalidate();return {status:'unstable'};
  }).catch(err=>{if(g===generation){stats.failures++;invalidate();}throw err;}).finally(()=>{if(g===generation)inflight=null;});
  inflight=job;return job;
 }
 return {run,reset,invalidate,stats:()=>({...stats}),busy:()=>!!inflight};
}
root.sriSyncCore={createCoordinator,createSaveQueue,createIncrementalReader,display};
})(typeof window==='undefined'?globalThis:window);

(function(){
'use strict';
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id),core=window.sriSyncCore,roles=['admin','manager','supervisor','assistant'];
const names={retorno:'SAC Retorno',reanalise:'SAC Reanálise',distribution:'Distribuição',treatments:'Tratativas compartilhadas'};
const targets={
 retorno:'#intelligence,#priorities,#agents,#details,#sri-overview-pane-retorno,#sri-ic-retorno,#drop-sac,#drop-ativo,#process-btn',
 reanalise:'#v20-reanalise,#sri-overview-pane-reanalise,#sri-ic-reanalise,#ra-import-panel',
 distribution:'#distribution,#v20-operator-view,#v20-daily-performance',
 treatments:'#distribution,#v20-alerts,#v20-pending'
};
let currentId=null,role=null,history=[],rows=[],observer=null,rendering=false,renderSignature='',simulation=new Map(),queue=null;
const gated=new Map();
function gate(){
 const wanted=new Set();
 for(const r of rows){if(r.confirmed)continue;for(const el of document.querySelectorAll(targets[r.id]||'#v20-mine'))wanted.add(el);}
 // Combined reports are not released until both source operations are verified.
 if(rows.some(r=>!r.confirmed))for(const el of document.querySelectorAll('#reports,#v20-catalog,#v20-closure'))wanted.add(el);
 for(const [el,old]of gated){if(!wanted.has(el)||!el.isConnected){el.inert=old.inert;if(old.aria===null)el.removeAttribute('aria-busy');else el.setAttribute('aria-busy',old.aria);gated.delete(el);}}
 for(const el of wanted){if(gated.has(el))continue;gated.set(el,{inert:el.inert,aria:el.getAttribute('aria-busy')});el.inert=true;el.setAttribute('aria-busy','true');}
}
function el(tag,txt){const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;return x;}
function button(txt,fn){const b=el('button',txt);b.type='button';b.className='btn btn-ghost';b.style.cssText='min-height:28px;padding:4px 8px;font-size:12px';b.onclick=e=>{e.preventDefault();void fn();};return b;}
function time(at){return at?new Date(at).toLocaleTimeString('pt-BR',{timeZone:'America/Fortaleza'}):'—';}
function local(){try{return {...(window.sriGetCloudSyncState?.()||{}),...(queue?.state()||{})}}catch{return {};}}
function combinedLocal(){const l=window.sriGetCloudSyncState?.()||{},q=queue?.state()||{};return {...l,busy:!!(l.busy||q.busy),pending:!!(l.pending||q.pending),failed:!!(l.failed||q.failed)};}
function render(){
 if(rendering)return;rendering=true;try{
 const group=$('sri-system-status'),chip=$('sri-connection-chip'),label=$('sri-system-status-label'),info=$('sri-system-status-info');if(!group||!chip||!label)return;
 const l=combinedLocal(),connection=chip.dataset.connection||'checking',view=core.display(connection,rows,l);
 group.dataset.kind=view.kind;if(label.textContent!==view.text)label.textContent=view.text;
 if(info){const msg=(chip.title||'')+(l.staged?' Arquivos selecionados; aguardando processamento.':'');if(info.textContent!==msg)info.textContent=msg;}
 const startup=$('sri-startup-status');if(startup&&!startup.hidden){startup.hidden=true;}
 const panel=group.querySelector('.sri-system-status-panel');if(!panel)return;
 let box=$('sri-sync-modules');if(!box){box=el('div');box.id='sri-sync-modules';box.style.cssText='display:grid;gap:8px;border-top:1px solid #e1eaf5;padding-top:9px';panel.append(box);}
 box.hidden=!currentId;
 const sig=JSON.stringify([currentId,rows,history,l.pending,l.busy,l.staged,l.failed,l.basePending,view.text,[...simulation],window.sriRaSyncStats?.()]);if(sig===renderSignature)return;renderSignature=sig;const opened=[...box.querySelectorAll('details')].map(x=>x.open);box.replaceChildren();
 if(!currentId)return;
 box.append(el('small',window.sriLocalDemoClient?'Homologação local · sem conexão ao Supabase':'Atualização por módulo'));
 const labels={loading:'Sincronizando',ready:'Atualizado',empty:'Aguardando primeira base',retrying:'Nova tentativa automática',error:'Não confirmado',waiting:'Aguardando conexão',stale:'Dados podem estar desatualizados'};
 for(const r of rows){const line=el('div');line.style.cssText='display:flex;justify-content:space-between;gap:12px;align-items:flex-start';const left=el('div');left.append(el('strong',r.label));const small=el('small',r.lastAt?'Última leitura: '+time(r.lastAt):'Sem leitura confirmada');small.style.display='block';left.append(small);const right=el('div',labels[r.state]||r.state);right.style.cssText='font-size:12px;text-align:right;color:'+(['ready','empty'].includes(r.state)?'#16703e':['error','retrying','stale','waiting'].includes(r.state)?'#a45b08':'#365d8d');if(r.nextAt){const s=el('small','Nova tentativa às '+time(r.nextAt));s.style.display='block';right.append(s);}line.append(left,right);box.append(line);}
 if(l.staged)box.append(el('small','Arquivos selecionados — ainda não são alterações pendentes.'));
 if(l.pending)box.append(el('small',l.failed?'Salvamento não confirmado. Dados locais preservados.':'Alterações aguardando salvamento confirmado.'));
 if(l.failed&&queue)box.append(button('Tentar salvar distribuição novamente',()=>queue.retry()));
 if(l.basePending&&!l.busy&&window.sriLocalDemoClient)box.append(button('Tentar salvar apuração novamente',()=>window.sriShareProcessedResult?.()));
 if(rows.some(x=>['retrying','error','waiting','stale'].includes(x.state)))box.append(button('Sincronizar módulos pendentes',()=>coordinator.retry()));
 const log=el('details');log.open=!!opened[0];log.append(el('summary','Histórico técnico desta sessão'));for(const event of history.slice(-12).reverse())log.append(el('small',time(event.at)+' · '+(names[event.id]||event.id)+' · '+(labels[event.state]||event.state)));box.append(log);
 const stats=window.sriRaSyncStats?.();if(stats){const perf=el('small','Reanálise · verificações: '+stats.checks+' · leituras completas: '+stats.full+' · recargas evitadas: '+stats.skipped);box.append(perf);}
 if(window.sriLocalDemoClient){const demo=el('details');demo.open=!!opened[1];demo.append(el('summary','Simular falhas (somente homologação)'));for(const r of rows){const line=el('div');line.style.cssText='display:flex;gap:4px;flex-wrap:wrap;margin:4px 0';line.append(el('small',r.label),button('Falhar 1 vez',()=>{simulation.set(r.id,1);return coordinator.run(r.id,{manual:true});}),button('Falha contínua',()=>{simulation.set(r.id,-1);return coordinator.run(r.id,{manual:true});}),button('Restabelecer',()=>{simulation.delete(r.id);return coordinator.run(r.id,{manual:true});}));demo.append(line);}box.append(demo);}
 }finally{rendering=false;}
}
const coordinator=core.createCoordinator({canRun:()=>!document.hidden&&navigator.onLine!==false,notify:(r,h)=>{rows=r;history=h;gate();render();}});
function reset(){currentId=null;role=null;simulation.clear();queue?.reset();coordinator.reset();renderSignature='';observer?.disconnect();observer=null;render();}
function start(identity,defs){
 reset();currentId=identity.id;role=identity.role;renderSignature='';
 coordinator.configure(defs.map(d=>({...d,label:names[d.id]||d.id,load:async()=>{if(currentId!==identity.id)return false;const fail=simulation.get(d.id);if(fail){if(fail>0)simulation.set(d.id,fail-1);throw Error('Falha simulada');}return d.load();}})));
 observer=new MutationObserver(()=>gate());observer.observe(document.querySelector('.main')||document.body,{childList:true,subtree:true});
 return coordinator.start();
}
function bindQueue(q){queue=q;render();}
window.sriSync={start,reset,render,note:(id,ok,opts)=>{if(currentId&&!simulation.get(id))coordinator.note(id,ok,opts);},bindQueue,rows:()=>rows.slice(),retry:()=>coordinator.retry()};
window.addEventListener('online',()=>{void coordinator.retry();});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&rows.some(x=>x.state==='waiting'))void coordinator.retry();});
setInterval(render,1300);
})();