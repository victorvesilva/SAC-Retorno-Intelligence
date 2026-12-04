
(()=>{
'use strict';
const core=(function policyCore(){
 const importRoles=['admin','manager','supervisor','assistant'],approverRoles=['admin','manager'];
 const hour=t=>new Date(Math.floor(+new Date(t)/3600000)*3600000).toISOString();
 const allowed=(s,p,t)=>{if(!p||!importRoles.includes(p.role))return {ok:false,why:'role'};const slot=hour(t);const used=s.success.some(x=>x.slot===slot);const approval=s.requests.find(x=>x.slot===slot&&x.actor===p.id&&x.status==='approved');return !used||approval?{ok:true,slot,approval:used?approval?.id:null}:{ok:false,why:'limit',slot};};
 const request=(s,p,t,id,reason)=>{const a=allowed(s,p,t);if(a.why!=='limit')throw Error('Solicitação só é necessária após a primeira importação da hora.');if(reason.trim().length<10)throw Error('Informe uma justificativa de pelo menos 10 caracteres.');if(s.requests.some(x=>x.actor===p.id&&x.slot===a.slot&&['pending','approved'].includes(x.status)))throw Error('Já existe solicitação nesta faixa.');s.requests.push({id,slot:a.slot,actor:p.id,name:p.full_name,reason:reason.trim(),status:'pending',requestedAt:new Date(t).toISOString()});};
 const decide=(s,p,t,id,approve)=>{if(!p||!approverRoles.includes(p.role))throw Error('Aprovação exclusiva de Gestor/Administrador.');const r=s.requests.find(x=>x.id===id&&x.status==='pending'&&x.slot===hour(t));if(!r)throw Error('Solicitação inexistente ou expirada.');if(r.actor===p.id)throw Error('Solicite a aprovação a outro Gestor/Administrador.');Object.assign(r,{status:approve?'approved':'denied',decidedBy:p.id,decidedName:p.full_name,decidedAt:new Date(t).toISOString()});};
 const complete=(s,p,t,lease)=>{const a=allowed(s,p,t);if(!a.ok&&hour(t)===lease.slot)throw Error('Importação sem autorização.');if(lease.approval){const r=s.requests.find(x=>x.id===lease.approval&&x.status==='approved'&&x.actor===p.id);if(!r)throw Error('Autorização indisponível.');r.status='used';r.usedAt=new Date(t).toISOString();}s.success.push({slot:hour(t),actor:p.id,name:p.full_name,at:new Date(t).toISOString(),approval:lease.approval||null});};
 return {hour,allowed,request,decide,complete,importRoles,approverRoles};
})();
const prefix='sri_demo_hourly_v1_',timeKey=prefix+'clock',ops=[['retorno','SAC Retorno — SAC + ATIVO'],['reanalise','SAC Reanálise']];
const hourlyEnabled=false; // Temporariamente suspenso, preservando histórico e bloqueio concorrente.
const leases=new Map(),$=id=>document.getElementById(id),who=()=>window.sriLocalDemoIdentity?.();
function now(){const t=hourlyEnabled?localStorage.getItem(timeKey):null;return t?new Date(t):new Date();}
const read=op=>JSON.parse(localStorage.getItem(prefix+op)||'{"success":[],"requests":[]}');
const write=(op,s)=>localStorage.setItem(prefix+op,JSON.stringify(s));
const fmt=t=>new Date(t).toLocaleString('pt-BR',{timeZone:'America/Fortaleza',dateStyle:'short',timeStyle:'short'});
function setMsg(msg){const el=$('sri-hourly-message');if(el){el.textContent=msg;return;}if(!hourlyEnabled&&typeof v2Toast==='function'&&msg!=='Importação concluída em homologação local.')v2Toast(msg);}
function allowed(op){const p=who();return hourlyEnabled?core.allowed(read(op),p,now()):p&&core.importRoles.includes(p.role)?{ok:true,slot:core.hour(now()),approval:null}:{ok:false,why:'role'};}
function canBegin(op){try{const a=allowed(op);if(a.ok)return true;setMsg(a.why==='role'?'Perfil sem autorização para importar.':'Já existe uma importação nesta hora. Solicite autorização ou aguarde a próxima hora cheia.');render();return false;}catch(e){setMsg(String(e.message||e));return false;}}
async function acquire(op){
 if(leases.has(op))return false;
 if(!navigator.locks){setMsg('Este navegador não oferece bloqueio local entre abas. Use Chrome ou Edge atualizado para homologar.');return false;}
 let acquired;
 const ready=new Promise(r=>acquired=r);
 navigator.locks.request(prefix+op,{ifAvailable:true},async lock=>{
  if(!lock){setMsg('Outra importação desta operação está em andamento neste navegador.');acquired(false);return;}
  try{const p=who(),a=allowed(op);if(!a.ok){canBegin(op);acquired(false);return;}
   let release;const held=new Promise(r=>release=r);leases.set(op,{...a,actor:p.id,release});acquired(true);await held;
  }catch(e){setMsg(String(e.message||e));acquired(false);}
 }).catch(e=>{setMsg(String(e.message||e));acquired(false);});
 return ready;
}
function complete(op){const l=leases.get(op),p=who();if(!l||l.actor!==p?.id)throw Error('Reserva de importação inválida.');const s=read(op);if(hourlyEnabled)core.complete(s,p,now(),l);else s.success.push({slot:core.hour(now()),actor:p.id,name:p.full_name,at:now().toISOString(),approval:null});write(op,s);setMsg('Importação concluída em homologação local.');render();}
function end(op){const l=leases.get(op);if(l){leases.delete(op);l.release();}render();}
function node(tag,txt){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;}
function button(txt,fn){const b=node('button',txt);b.type='button';b.className='btn btn-ghost';b.onclick=async()=>{try{await fn();render()}catch(e){setMsg(String(e.message||e));}};return b;}
async function edit(op,fn){if(!navigator.locks)throw Error('Use navegador com suporte a Web Locks.');return navigator.locks.request(prefix+op,{ifAvailable:true},lock=>{if(!lock)throw Error('Importação em andamento.');const s=read(op);fn(s);write(op,s);});}
function render(){
 if(!hourlyEnabled){$('sri-hourly-demo-panel')?.remove();return;}
 const root=$('import'),p=who();if(!root||!p)return;
 let el=$('sri-hourly-demo-panel');if(!el){el=node('section');el.id='sri-hourly-demo-panel';el.className='v20-panel';el.style.cssText='margin:12px 0;padding:14px;border:1px solid #c6d9f3;border-radius:10px;background:#f7faff';root.prepend(el);
 const title=node('h3','Controle por hora · homologação local');el.append(title,node('p','Simulação independente do Supabase. Use somente arquivos fictícios.'));
 const clock=node('input');clock.type='datetime-local';clock.id='sri-hourly-clock';clock.setAttribute('aria-label','Hora simulada Fortaleza');
 const row=node('div');row.style.cssText='display:flex;gap:8px;flex-wrap:wrap;align-items:center';row.append(node('span','Relógio de teste:'),clock,button('Aplicar hora fictícia',()=>{if(leases.size)throw Error('Aguarde terminar a importação.');if(!clock.value)throw Error('Informe data e hora.');localStorage.setItem(timeKey,new Date(clock.value+'-03:00').toISOString());}),button('Usar hora real',()=>{if(leases.size)throw Error('Aguarde terminar a importação.');localStorage.removeItem(timeKey);}));
 el.append(row);const status=node('p');status.id='sri-hourly-message';status.setAttribute('role','status');el.append(status);const body=node('div');body.id='sri-hourly-state';el.append(body);}
 const clock=$('sri-hourly-clock');if(!clock.value){const d=now();clock.value=new Date(+d-3*3600000).toISOString().slice(0,16);}
 const body=$('sri-hourly-state');if(!body)return;
 const time=now(),signature=JSON.stringify([p.id,core.hour(time),localStorage.getItem(timeKey),...ops.map(([op])=>read(op)),[...leases.keys()]]);
 if(body.dataset.signature===signature)return;body.dataset.signature=signature;body.replaceChildren(node('p',(localStorage.getItem(timeKey)?'Hora simulada: ':'Hora de Fortaleza: ')+fmt(time)));
 for(const [op,label] of ops){const st=read(op),a=core.allowed(st,p,time),sec=node('div');sec.style.cssText='padding:10px 0;border-top:1px solid #dce5ef';sec.append(node('strong',label),node('p',a.ok?(a.approval?'Importação extra autorizada':'Importação disponível'):(a.why==='role'?'Sem autorização de perfil':'Limite desta faixa atingido · próxima liberação às '+fmt(+new Date(core.hour(time))+3600000))));
 if(a.why==='limit'){const pending=st.requests.find(x=>x.actor===p.id&&x.slot===core.hour(time)&&x.status==='pending');if(pending)sec.append(node('p','Solicitação aguardando aprovação.'));else sec.append(button('Solicitar nova importação',async()=>{const reason=prompt('Justificativa da nova importação (mínimo 10 caracteres):');if(reason==null)return;await edit(op,s=>core.request(s,p,now(),crypto.randomUUID(),reason));setMsg('Solicitação registrada. Entre com outro perfil Gestor ou Administrador para avaliar.');}));}
 if(core.approverRoles.includes(p.role))for(const r of st.requests.filter(x=>x.status==='pending'&&x.slot===core.hour(time))){const item=node('div');item.append(node('p',r.name+': '+r.reason),button('Aprovar',()=>edit(op,s=>core.decide(s,p,now(),r.id,true))),button('Reprovar',()=>edit(op,s=>core.decide(s,p,now(),r.id,false))));sec.append(item);}
 const details=node('details');details.append(node('summary','Histórico local ('+st.success.length+' importações / '+st.requests.length+' solicitações)'));for(const h of st.success.slice(-10).reverse())details.append(node('p',fmt(h.at)+' · '+h.name+(h.approval?' · extra autorizada':'')));for(const r of st.requests.slice(-10).reverse())details.append(node('p',fmt(r.requestedAt)+' · '+r.name+' · '+r.reason+' · '+({pending:'Pendente',approved:'Aprovada',denied:'Reprovada',used:'Utilizada'}[r.status])+(r.decidedName?' por '+r.decidedName:'')));sec.append(details);body.append(sec);}
}
window.sriHourDemo={now,canBegin,acquire,complete,end,hasLease:op=>leases.get(op)?.actor===who()?.id,render};
function install(){const c=window.sriImportCenter;if(!c||c.hourDemoInstalled)return;const b=c.begin,e=c.end,p=c.confirmPreview;c.begin=op=>canBegin(op)&&b(op);c.confirmPreview=async(op,data)=>await p(op,data)&&await acquire(op);c.end=op=>{try{e(op)}finally{end(op)}};c.hourDemoInstalled=true;render();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
setInterval(()=>{try{install();if($('import')?.classList.contains('active'))render()}catch(e){console.error(e)}},1000);
window.addEventListener('storage',()=>{try{render()}catch(e){console.error(e)}});
})();