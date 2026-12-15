/* SRI — shared automatic refresh coordinator. Manual actions and import leases remain independent. */
(function(){
'use strict';
if(window.sriAutoRefresh)return;
const jobs=new Map(),active=new Set();
const GAP=350,RESUME_MIN=5000;
const resumeDelay=j=>Math.min(j.interval,30000);
let lastStart=-Infinity,lastVisible=!document.hidden;
const now=()=>performance.now();
function eligible(j){try{return !document.hidden&&navigator.onLine!==false&&j.enabled()}catch(_){return false}}
function register(id,{interval,run,enabled=()=>true,priority=2,resume=true,immediate=false}){
 if(!id||typeof run!=='function'||!Number.isFinite(interval)||interval<1000)throw Error('Invalid automatic refresh job');
 const existing=jobs.get(id);if(existing)return existing.dispose;
 const j={id,interval,run,enabled,priority,resume,due:now()+(immediate?0:interval),last:-Infinity,wasEnabled:false,running:false,disposed:false};
 j.dispose=()=>{j.disposed=true;if(jobs.get(id)===j)jobs.delete(id)};
 jobs.set(id,j);return j.dispose;
}
function wake(){
 if(document.hidden)return;
 const t=now();
 for(const j of jobs.values())if(j.resume&&eligible(j)&&t-j.last>=resumeDelay(j))j.due=Math.min(j.due,t);
 tick();
}
function tick(){
 if(document.hidden||navigator.onLine===false){lastVisible=false;return}
 const t=now(),returning=!lastVisible;lastVisible=true;
 const ready=[];
 for(const j of jobs.values()){
  const enabled=eligible(j);
  if(!enabled){j.wasEnabled=false;continue}
  if(!j.wasEnabled){j.wasEnabled=true;if(t-j.last>=RESUME_MIN)j.due=Math.min(j.due,t)}
  if(returning&&j.resume&&t-j.last>=resumeDelay(j))j.due=Math.min(j.due,t);
  if(!j.running&&j.due<=t)ready.push(j);
 }
 if(active.size>=2||t-lastStart<GAP)return;
 // Keep a lane available for operational refreshes; prioritize oldest due within a class.
 const backgroundBusy=[...active].some(j=>j.priority>1);
 ready.sort((a,b)=>a.priority-b.priority||a.due-b.due);
 const j=ready.find(x=>x.priority<=1||!backgroundBusy);
 if(!j)return;
 j.running=true;j.last=t;j.due=t+j.interval;lastStart=t;active.add(j);
 Promise.resolve().then(()=>{if(!j.disposed&&eligible(j))return j.run()})
  .catch(()=>{}).finally(()=>{j.running=false;active.delete(j);if(!j.disposed)j.due=Math.max(j.due,now()+GAP)});
}
window.sriAutoRefresh=Object.freeze({register,wake,request(id){const j=jobs.get(id);if(j&&!j.running&&now()-j.last>=RESUME_MIN){j.due=now();tick()}},status(){return {registered:[...jobs.values()].map(j=>({id:j.id,interval:j.interval,priority:j.priority,running:j.running})),active:active.size}}});
setInterval(tick,500);
window.addEventListener('focus',tick);
window.addEventListener('online',wake);
document.addEventListener('visibilitychange',()=>{if(document.hidden)lastVisible=false;else wake()});
})();