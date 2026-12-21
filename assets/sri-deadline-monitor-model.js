/* Monitoramento de prazos: contagens por protocolo, com indicadores sobrepostos. */
(function(root){
'use strict';
const idOf=r=>String(r?.id??'').trim();
function countUnique(rows,test=()=>true){
 const ids=new Set();
 for(const r of rows||[]){const id=idOf(r);if(id&&test(r))ids.add(id)}
 return ids.size;
}
function metrics(rows,critical){
 const scope=(rows||[]).filter(r=>r&&['SAC RETORNO','WHATSSAC'].includes(r.where));
 const count=fn=>countUnique(scope,fn);
 return {total:count(()=>true),retorno:count(r=>r.where==='SAC RETORNO'),whatsapp:count(r=>r.where==='WHATSSAC'),d7:count(r=>r.situacao==='VENCE HOJE'),d6:count(r=>r.sla==='D6'),backlog:count(r=>r.situacao==='BACKLOG'),excedido:count(r=>r.slaRetorno==='TEMPO EXCEDIDO'),critico:count(r=>critical(r))};
}
const api={countUnique,metrics};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.sriDeadlineMonitor=api;
})(globalThis);