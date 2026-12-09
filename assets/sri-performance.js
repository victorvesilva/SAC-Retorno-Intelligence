/* Phase 1: read-only coordination; never substitutes server-side authorization or retries writes. */
(()=>{
'use strict';
function createCoordinator({now=()=>Date.now(),ttl=45000,limit=2}={}){
 let generation=0,cache=null,flight=null,active=0;const queue=[];
 function invalidate(){generation++;cache=null;flight=null;while(queue.length)queue.shift().reject(Error('Sessão alterada. Consulte novamente.'));}
 function drain(){while(active<limit&&queue.length){const job=queue.shift();if(job.generation!==generation){job.reject(Error('Sessão alterada.'));continue;}active++;Promise.resolve().then(()=>{if(job.generation!==generation)throw Error('Sessão alterada.');return job.work()}).then(job.resolve,job.reject).finally(()=>{active--;drain()});}}
 function read(work){return new Promise((resolve,reject)=>{queue.push({work,resolve,reject,generation});drain()});}
 function identity(client,id,role){
  if(!id||!role)return Promise.reject(Error('Sessão não autorizada.'));
  const valid=x=>x&&x.client===client&&x.id===id&&x.role===role;
  if(valid(cache)&&now()<cache.until)return Promise.resolve(cache.value);
  if(valid(flight))return flight.promise;
  const g=generation,entry={client,id,role};flight=entry;
  entry.promise=(async()=>{
   const a=await client.auth.getUser();if(a.error||a.data?.user?.id!==id)throw Error('Sessão alterada ou indisponível. Entre novamente se necessário.');
   const p=await client.from('profiles').select('id,role,full_name').eq('id',id).single();
   if(p.error||p.data?.id!==id||p.data?.role!==role)throw Error('Perfil alterado ou indisponível. Consulte novamente.');
   if(g!==generation||flight!==entry)throw Error('Sessão alterada.');
   const value={client,user:a.data.user,profile:p.data};cache={...entry,value,until:now()+ttl};return value;
  })().finally(()=>{if(flight===entry)flight=null;});
  return entry.promise;
 }
 return {read,identity,invalidate};
}
const coordinator=createCoordinator();
function readIdentity(client){
 const who=window.sriLocalIdentity;
 return coordinator.identity(client,who?.id,who?.role).then(value=>{if(window.sriLocalIdentity!==who)throw Error('Sessão alterada.');return value;});
}
// Polling schedules are independent per browser. Successful cadence is unchanged on average.
// Backoff applies to automatic read attempts only; explicit user actions remain independent.
function poll({run,interval,enabled=()=>true,maxDelay=120000}){
 let failures=0,busy=false,last=0,next=0,timer=null,stopped=false;
 const schedule=()=>{if(stopped)return;const base=Math.min(maxDelay,interval*Math.pow(2,Math.min(failures,4)));const delay=Math.round(base*(0.85+Math.random()*0.3));next=Date.now()+delay;timer=setTimeout(tick,delay);};
 async function tick(){timer=null;if(!enabled()){schedule();return;}await attempt();}
 async function attempt(){if(stopped||busy||!enabled())return false;busy=true;last=Date.now();try{const ok=await run();failures=ok===false?Math.min(failures+1,4):0;return ok;}catch(e){failures=Math.min(failures+1,4);return false;}finally{busy=false;if(timer!==null)clearTimeout(timer);schedule();}}
 function wake(){if(stopped||!enabled()||busy||Date.now()-last<3000||(failures&&Date.now()<next))return;void attempt();}
 schedule();return {wake,stop(){stopped=true;if(timer!==null)clearTimeout(timer);timer=null;}};
}
let watched=null;
function watch(client){if(watched===client)return;watched=client;let actor=null;client.auth.onAuthStateChange?.((event,session)=>{const id=session?.user?.id||null;if(event==='SIGNED_OUT'||event==='USER_UPDATED'||event==='TOKEN_REFRESHED'||id!==actor){coordinator.invalidate();actor=id;}});}
window.sriPerf={read:coordinator.read,readIdentity,invalidate:coordinator.invalidate,poll,watch,createCoordinator};
})();