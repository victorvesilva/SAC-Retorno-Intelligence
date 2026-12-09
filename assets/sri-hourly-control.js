/* Controle centralizado por hora; o servidor decide a autorização. */
(()=>{
'use strict';
const ops=[['retorno','SAC Retorno — SAC + ATIVO'],['reanalise','SAC Reanálise']],roles=['admin','manager','supervisor','assistant'],approvers=['admin','manager'],leases=new Map(),states=new Map(),$=id=>document.getElementById(id);
const who=()=>window.sriLocalIdentity,fmt=v=>v?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Fortaleza',dateStyle:'short',timeStyle:'short'}):'—';
let refreshBusy=false,activeIdentity=null,lastAutoQuery=0;
async function rpc(op,action,args={}){
 const client=await window.sriGetSupabaseClient();const {data,error}=await client.rpc('sri_hourly_action',{p_operation:op,p_action:action,...args});if(error)throw Error(error.message);return data;
}
function node(tag,txt){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;}
function message(op,txt){const el=$('sri-hourly-message-'+op);if(el)el.textContent=txt;}
function btn(label,fn){const b=node('button',label);b.type='button';b.className='btn btn-ghost';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn();await refresh(true)}catch(e){const p=b.closest('[data-sri-hourly]');if(p)message(p.dataset.sriHourly,String(e.message||e));}finally{if(b.isConnected)b.disabled=false;}};return b;}
function mount(op,label){
 const root=$('sri-ic-'+op);if(!root)return null;
 let el=$('sri-hourly-'+op);if(el)return el;
 el=node('section');el.id='sri-hourly-'+op;el.dataset.sriHourly=op;el.className='source-details';el.style.cssText='margin:6px 0 12px;padding:12px;border:1px solid var(--ds-border,#dce5ef);border-radius:10px;background:var(--ds-surface,#fff)';
 const title=node('strong','Controle de importações · hora cheia');const status=node('p','Consultando autorização…');status.id='sri-hourly-status-'+op;status.style.margin='6px 0';const body=node('div');body.id='sri-hourly-body-'+op;const msg=node('p');msg.id='sri-hourly-message-'+op;msg.setAttribute('role','status');msg.style.margin='6px 0 0';el.append(title,status,body,msg);
 const heading=root.querySelector(':scope > h3');if(heading)heading.after(el);else root.prepend(el);return el;
}
function render(op,s){
 const root=mount(op);if(!root)return;
 root.hidden=!roles.includes(who()?.role);
 if(root.hidden)return;
 const status=$('sri-hourly-status-'+op),body=$('sri-hourly-body-'+op);
 if(!s.enabled){status.textContent='Controle por hora ainda não ativado.';body.replaceChildren();return;}
 const own=s.requests.filter(r=>r.requester===s.actor&&r.slot===s.slot),pending=own.some(r=>r.status==='pending'),approved=own.some(r=>r.status==='approved');
 status.textContent=s.busy?'Importação em andamento nesta operação.':s.available?(approved&&s.used?'Importação adicional autorizada para esta hora.':'Importação disponível nesta faixa de horário.'):'Limite desta hora atingido. Próxima liberação: '+fmt(s.nextAt)+'.';
 if(!s.available&&!s.busy&&pending)status.textContent+=' Solicitação aguardando aprovação.';
 const sig=JSON.stringify([s.actor,s.slot,s.available,s.busy,s.used,s.requests]);if(body.dataset.signature===sig)return;
 const wasOpen=body.querySelector('details')?.open;body.dataset.signature=sig;body.replaceChildren();
 if(!s.available&&!s.busy&&!pending&&!approved)body.append(btn('Solicitar nova importação',async()=>{const reason=prompt('Justificativa para importação adicional nesta hora (10 a 1200 caracteres):');if(reason===null)return;await rpc(op,'request',{p_reason:reason});message(op,'Solicitação enviada ao Gestor/Administrador.');}));
 if(approvers.includes(s.role))for(const r of s.requests.filter(r=>r.slot===s.slot&&r.status==='pending'&&r.requester!==s.actor)){const row=node('div');row.style.cssText='padding:8px 0;border-top:1px solid var(--ds-border,#dce5ef)';row.append(node('p',r.name+' · '+r.reason),btn('Aprovar',async()=>{if(!confirm('Autorizar uma importação adicional nesta hora?'))return;await rpc(op,'decide',{p_request:r.id,p_approve:true});message(op,'Solicitação aprovada.');}),btn('Reprovar',async()=>{if(!confirm('Reprovar esta solicitação?'))return;await rpc(op,'decide',{p_request:r.id,p_approve:false});message(op,'Solicitação reprovada.');}));body.append(row);}
 const detail=node('details');detail.open=!!wasOpen;detail.append(node('summary','Histórico de autorizações'));if(!s.requests.length)detail.append(node('p','Nenhuma solicitação registrada.'));for(const r of s.requests){const expired=r.slot!==s.slot&&['pending','approved'].includes(r.status),status=expired?'Expirada':({pending:'Pendente',approved:'Aprovada',denied:'Reprovada',used:'Utilizada'}[r.status]||r.status);detail.append(node('p',fmt(r.requestedAt)+' · '+r.name+' · '+status+' · '+r.reason+(r.decidedBy?' · Decisão: '+r.decidedBy+' em '+fmt(r.decidedAt):'')));}body.append(detail);
}
async function refresh(force=false){
 const p=who();if(!p?.id||!roles.includes(p.role)){for(const [op]of ops){const el=$('sri-hourly-'+op);if(el)el.hidden=true;}states.clear();activeIdentity=null;return;}
 if(activeIdentity!==p.id){states.clear();activeIdentity=p.id;for(const [op]of ops)$('sri-hourly-'+op)?.remove();}
 if(refreshBusy||(!force&&(document.hidden||!$('import')?.classList.contains('active'))))return;refreshBusy=true;
 const id=p.id;let ok=true;lastAutoQuery=Date.now();try{for(const [op,label] of ops){if(who()?.id!==id)return false;mount(op,label);try{const s=await rpc(op,'status');if(who()?.id!==id)return false;states.set(op,{...s,receivedAt:Date.now()});render(op,s);}catch(e){ok=false;if(who()?.id===id)message(op,'Não foi possível consultar o controle: '+String(e.message||e));}}return ok;}finally{refreshBusy=false;}
}
async function acquire(op){
 const p=who();if(!p?.id||!roles.includes(p.role))throw Error('Perfil sem autorização de importação.');
 if(leases.has(op))throw Error('Importação desta operação já iniciada neste navegador.');
 const s=await rpc(op,'status');if(who()?.id!==p.id)throw Error('A sessão mudou.');
 if(!s.enabled){leases.set(op,{actor:p.id,token:null});return;}
 const result=await rpc(op,'reserve');if(who()?.id!==p.id)throw Error('A sessão mudou.');
 leases.set(op,{actor:p.id,token:result.token});void refresh(true);
}
function token(op){const l=leases.get(op);return l?.actor===who()?.id?l.token:null;}
function has(op){return leases.get(op)?.actor===who()?.id;}
async function release(op){
 const l=leases.get(op);if(!l)return;leases.delete(op);
 if(l.token&&l.actor===who()?.id)try{await rpc(op,'release',{p_token:l.token})}catch(e){console.warn('Reserva de importação será liberada por expiração:',e.message);}
 void refresh(true);
}
async function renew(){
 for(const [op,l]of leases){if(l.token&&l.actor===who()?.id)try{await rpc(op,'renew',{p_token:l.token})}catch(e){console.warn('Renovação de reserva:',e.message);}}
}
window.sriHourly={acquire,release,token,has,refresh};
function countdown(){for(const [op,s] of states){const el=$('sri-hourly-status-'+op);if(!el||!s.enabled||s.available||s.busy)continue;const seconds=Math.max(0,Math.ceil((Date.parse(s.nextAt)-Date.parse(s.now)-(Date.now()-s.receivedAt))/1000));const pending=s.requests.some(r=>r.requester===s.actor&&r.slot===s.slot&&r.status==='pending');el.textContent=seconds?'Limite desta hora atingido. Próxima liberação: '+fmt(s.nextAt)+' ('+Math.floor(seconds/60)+'min '+String(seconds%60).padStart(2,'0')+'s).'+(pending?' Solicitação aguardando aprovação.':''):'Nova faixa de horário. Consultando liberação…';if(!seconds&&Date.now()-lastAutoQuery>=15000)hourlyPoll.wake();}}
const hourlyPoll=window.sriPerf.poll({run:()=>refresh(),interval:15000,enabled:()=>!document.hidden&&!!$('import')?.classList.contains('active')&&roles.includes(who()?.role)&&!refreshBusy});setInterval(countdown,1000);
setInterval(()=>void renew(),60000);
document.addEventListener('click',e=>{if(e.target.closest?.('[data-tab="import"],#sri-ic-tabs'))void refresh(true);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)hourlyPoll.wake();});
setInterval(()=>{if(!document.hidden&&$('import')?.classList.contains('active')&&roles.includes(who()?.role)&&!$('sri-hourly-retorno'))hourlyPoll.wake();},2000);
})();