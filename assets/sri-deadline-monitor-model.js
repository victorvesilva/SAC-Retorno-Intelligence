/* Regras independentes do monitoramento gerencial de prazos. */
(function(root){
'use strict';
const idOf=r=>String(r?.id??'').trim();
const channels=new Set(['SAC RETORNO','WHATSSAC']);
const validDays=r=>Number.isInteger(r.diasAgente)&&r.diasAgente>=0;
function timeStatus(r){
 if(!channels.has(r?.where))return 'NÃO SE APLICA';
 const h=String(r.historico??'').trim().toUpperCase();
 if(!validDays(r)||!['S','N'].includes(h))return 'SEM INFORMAÇÃO';
 return r.diasAgente>=(h==='S'?2:3)?'TEMPO EXCEDIDO':'NO PRAZO';
}
function isCritical(r,topics){
 return r.ameaca==='S'||r.reincidente==='S'||r.historico==='S'||(topics||[]).includes(r.assunto)||String(r.especialidade||'').includes('TEA');
}
function countUnique(rows,test=()=>true){
 const ids=new Set();for(const r of rows||[]){const id=idOf(r);if(id&&test(r))ids.add(id)}return ids.size;
}
function metrics(rows,topics=[]){
 const scope=(rows||[]).filter(r=>r&&channels.has(r.where));
 const count=fn=>countUnique(scope,fn);
 return {total:count(()=>true),retorno:count(r=>r.where==='SAC RETORNO'),whatsapp:count(r=>r.where==='WHATSSAC'),d7:count(r=>r.situacao==='VENCE HOJE'),d6:count(r=>r.sla==='D6'),backlog:count(r=>r.situacao==='BACKLOG'),excedido:count(r=>timeStatus(r)==='TEMPO EXCEDIDO'),semTempo:count(r=>timeStatus(r)==='SEM INFORMAÇÃO'),critico:count(r=>isCritical(r,topics))};
}
const api={countUnique,metrics,timeStatus,isCritical};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.sriDeadlineMonitor=api;
})(globalThis);