/* Sinalização independente, sem alterar a regra de apuração. */
(function(root){
 const EX='TEMPO EXCEDIDO',OK='NO PRAZO',UNKNOWN='Sem informação',NA='Não se aplica';
 function status(r){return r?.where!=='SAC RETORNO'?NA:r.slaRetorno===EX?EX:r.slaRetorno===OK?OK:UNKNOWN;}
 function badge(r){return status(r)===EX?'<span class="sri-tempo-badge" title="Prazo interno do SAC Retorno atingido">Tempo excedido</span>':'';}
 function unique(rows){const m=new Map();for(const r of rows||[]){if(r?.id==null||r.id==='')continue;const id=String(r.id);if(!m.has(id))m.set(id,r);}return [...m.values()];}
 function summarize(rows,owner=()=>false){let total=0,eligible=0,exceeded=0,onTime=0,unknown=0,assigned=0,unassigned=0,backlog=0,nip=0,sum=0,aged=0;for(const r of unique(rows)){const s=status(r);if(s===NA)continue;total++;if(s===UNKNOWN){unknown++;continue;}eligible++;if(s===OK){onTime++;continue;}exceeded++;if(Number.isFinite(r.diasAgente)&&r.diasAgente>=0){sum+=r.diasAgente;aged++;}if(owner(r))assigned++;else unassigned++;if(r.situacao==='BACKLOG'||r.sla==='BACKLOG')backlog++;if(r.nip==='CLIENTE NIP')nip++;}return {total,eligible,exceeded,onTime,unknown,assigned,unassigned,backlog,nip,mean:aged?sum/aged:null,rate:eligible?100*exceeded/eligible:null};}
 function groups(rows,key,owner){const buckets=new Map();for(const r of unique(rows)){if(status(r)===NA)continue;const k=String(key(r)||'Não informado');if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(r);}return [...buckets].map(([label,items])=>({label,...summarize(items,owner)})).sort((a,b)=>b.exceeded-a.exceeded||a.label.localeCompare(b.label,'pt-BR'));}
 function fromSource(r,reference,normalize){
   const agent=normalize(r.status,Object.prototype.hasOwnProperty.call(r,'agenteOriginal')?r.agenteOriginal:r.agente);
   if(!(r.status==='12'||r.statusDesc==='AGENTE')||['0','10','11'].includes(r.status)||agent!=='RETORNO')return null;
   if(!Number.isInteger(reference))return null;
   const days=r.envio===null||!Number.isInteger(r.envio)?null:reference-r.envio;
   return {status:days===null?null:days>=(r.historico==='S'?2:3)?EX:OK,reference:new Date(reference*86400000).toISOString().slice(0,10),days};
 }
 function taskStatus(r){return r?.channel==='SAC RETORNO'?(r.return_sla?.status===EX?EX:r.return_sla?.status===OK?OK:UNKNOWN):r?.channel==='WHATSSAC'?NA:UNKNOWN;}
 function taskBadge(r){if(taskStatus(r)!==EX)return '';const ref=/^\d{4}-\d{2}-\d{2}$/.test(r.return_sla?.reference||'')?r.return_sla.reference:'';return '<span class="sri-tempo-badge" title="Prazo interno excedido na última apuração'+(ref?' de '+ref:'')+'">Tempo excedido</span>';}
 function taskSummary(rows,closed=()=>false){const seen=new Map();for(const r of rows||[]){if(!r?.protocol_number)continue;const key=String(r.protocol_number),old=seen.get(key);if(!old||String(r.updated_at||'')>String(old.updated_at||''))seen.set(key,r);}
   let exceeded=0,onTime=0,unknown=0,pending=0,done=0,old=0,sum=0,n=0;
   for(const r of seen.values()){const s=taskStatus(r);if(s===NA)continue;if(s===UNKNOWN){unknown++;continue;}if(r.return_sla?.reference&&r.operational_day&&r.return_sla.reference!==r.operational_day)old++;if(s===OK){onTime++;continue;}exceeded++;if(closed(r))done++;else pending++;if(Number.isFinite(r.return_sla?.days)&&r.return_sla.days>=0){sum+=r.return_sla.days;n++;}}
   return {exceeded,onTime,unknown,pending,done,old,eligible:exceeded+onTime,rate:exceeded+onTime?100*exceeded/(exceeded+onTime):null,mean:n?sum/n:null};
 }
 root.sriTempoExcedido=Object.freeze({EX,OK,UNKNOWN,NA,status,badge,unique,summarize,groups,fromSource,taskStatus,taskBadge,taskSummary});
})(globalThis);
