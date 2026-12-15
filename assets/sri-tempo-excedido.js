/* Sinalização independente, sem alterar a regra de apuração. */
(function(root){
 const EX='TEMPO EXCEDIDO',OK='NO PRAZO',UNKNOWN='Sem informação',NA='Não se aplica';
 function status(r){return r?.where!=='SAC RETORNO'?NA:r.slaRetorno===EX?EX:r.slaRetorno===OK?OK:UNKNOWN;}
 function badge(r){return status(r)===EX?'<span class="sri-tempo-badge" title="Prazo interno do SAC Retorno atingido">Tempo excedido</span>':'';}
 function unique(rows){const m=new Map();for(const r of rows||[]){if(r?.id==null||r.id==='')continue;const id=String(r.id);if(!m.has(id))m.set(id,r);}return [...m.values()];}
 function summarize(rows,owner=()=>false){let total=0,eligible=0,exceeded=0,onTime=0,unknown=0,assigned=0,unassigned=0,backlog=0,nip=0;for(const r of unique(rows)){const s=status(r);if(s===NA)continue;total++;if(s===UNKNOWN){unknown++;continue;}eligible++;if(s===OK){onTime++;continue;}exceeded++;if(owner(r))assigned++;else unassigned++;if(r.situacao==='BACKLOG'||r.sla==='BACKLOG')backlog++;if(r.nip==='CLIENTE NIP')nip++;}return {total,eligible,exceeded,onTime,unknown,assigned,unassigned,backlog,nip,rate:eligible?100*exceeded/eligible:null};}
 function groups(rows,key,owner){const buckets=new Map();for(const r of unique(rows)){if(status(r)===NA)continue;const k=String(key(r)||'Não informado');if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(r);}return [...buckets].map(([label,items])=>({label,...summarize(items,owner)})).sort((a,b)=>b.exceeded-a.exceeded||a.label.localeCompare(b.label,'pt-BR'));}
 root.sriTempoExcedido=Object.freeze({EX,OK,UNKNOWN,NA,status,badge,unique,summarize,groups});
})(globalThis);
