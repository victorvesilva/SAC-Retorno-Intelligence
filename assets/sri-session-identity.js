/* Fase 10: shared short-lived UI identity, never a replacement for RLS or RPC checks. */
(()=>{'use strict';
 if(window.sriReadIdentity)return;
 const TTL=45000,states=new WeakMap();let generation=0;
 const clear=s=>{s.revision++;s.cached=null;s.flight=null};
 window.sriInvalidateIdentity=()=>{generation++};
 function state(c){
  let s=states.get(c);if(s)return s;
  s={revision:0,cached:null,flight:null,actor:null,blocked:false,token:null,generation};
  states.set(c,s);
  c.auth.onAuthStateChange?.((event,session)=>{
   const id=session?.user?.id||null,token=session?.access_token||null;
   if(event==='INITIAL_SESSION'){if(!id){s.blocked=true;clear(s)}else{s.blocked=false;s.actor=id;s.token=token;}return;}
   if(event==='SIGNED_OUT'){s.blocked=true;s.actor=null;s.token=null;clear(s);return;}
   if(['SIGNED_IN','TOKEN_REFRESHED','USER_UPDATED','PASSWORD_RECOVERY','MFA_CHALLENGE_VERIFIED'].includes(event)){
    if(event!=='SIGNED_IN'||id!==s.actor||token!==s.token||s.blocked)clear(s);
    s.actor=id;s.token=token;s.blocked=!id;
   }
  });
  return s;
 }
 window.addEventListener('offline',window.sriInvalidateIdentity);
 window.sriReadIdentity=async(c,{fresh=true}={})=>{
  const local=window.sriLocalIdentity;if(!c?.auth||!local?.id||navigator.onLine===false)return null;
  const s=state(c);
  if(s.generation!==generation){clear(s);s.generation=generation;}
  if(s.blocked||(s.actor&&s.actor!==local.id))return null;
  const valid=(revision,g)=>s.revision===revision&&generation===g&&window.sriLocalIdentity===local&&!s.blocked&&navigator.onLine!==false;
  if(s.flight?.local===local)return s.flight.promise;
  if(!fresh&&s.cached?.local===local&&Date.now()<s.cached.expires)return s.cached.value;
  s.cached=null;
  const revision=s.revision,g=generation,started=Date.now(),flight={local,promise:null};
  flight.promise=(async()=>{
   try{
    const {data,error}=await c.auth.getUser();
    if(error||data?.user?.id!==local.id||!valid(revision,g))return null;
    const {data:p,error:pe}=await c.from('profiles').select('id,role,full_name').eq('id',local.id).single();
    if(pe||p?.id!==local.id||!p.role||!valid(revision,g))return null;
    const value=Object.freeze({user:Object.freeze({id:data.user.id,email:data.user.email}),profile:Object.freeze({id:p.id,role:p.role,full_name:p.full_name})});
    s.cached={local,value,expires:started+TTL};return value;
   }catch(_){return null;}
  })().finally(()=>{if(s.flight===flight)s.flight=null});
  s.flight=flight;return flight.promise;
 };
})();
