/* Monitoramento gerencial de prazos: leitura da apuração atual, sem alterar a operação. */
(function(root){
'use strict';
const channels=new Set(['SAC RETORNO','WHATSSAC']);
const topics=new Set(['CENTRO CLINICO - AGENDAMENTO PQA','CENTRO CLINICO - RETORNO CIRURGICO','CRED - AGENDAMENTO CIRURGIA','SOL.AGENDA - RETORNO PRE/POS CIRURGICO']);
const idOf=r=>String(r?.id??'').trim();
const value=(r,key)=>String(r?.[key]??'').trim()||'SEM INFORMAÇÃO';
const validDays=r=>Number.isInteger(r.diasAgente)&&r.diasAgente>=0;
// Uma linha por protocolo, antes de qualquer filtro. Última ocorrência da apuração.
function unique(rows){const m=new Map();for(const r of rows||[]){const id=idOf(r);if(id)m.set(id,r)}return [...m.values()]}
function timeStatus(r){
 if(!channels.has(r?.where))return 'NÃO SE APLICA';
 const h=String(r.historico??'').trim().toUpperCase();
 if(!validDays(r)||!['S','N'].includes(h))return 'SEM INFORMAÇÃO';
 return r.diasAgente>=(h==='S'?2:3)?'TEMPO EXCEDIDO':'NO PRAZO';
}
function isCritical(r){return r.ameaca==='S'||r.reincidente==='S'||r.historico==='S'||topics.has(r.assunto)||String(r.especialidade||'').includes('TEA')}
function bucket(r){return /^(D[0-7]|BACKLOG)$/.test(r.sla)?r.sla:'FORA DA FAIXA'}
function age(r){return validDays(r)?String(r.diasAgente):'SEM INFORMAÇÃO'}
function filter(rows,filters){return rows.filter(r=>Object.entries(filters||{}).every(([key,v])=>!v||value(r,key)===v))}
const tests={total:()=>true,retorno:r=>r.where==='SAC RETORNO',whatsapp:r=>r.where==='WHATSSAC',d7:r=>bucket(r)==='D7',d6:r=>bucket(r)==='D6',backlog:r=>bucket(r)==='BACKLOG',excedido:r=>timeStatus(r)==='TEMPO EXCEDIDO',semTempo:r=>timeStatus(r)==='SEM INFORMAÇÃO',critico:isCritical};
function select(rows,key){return rows.filter(r=>channels.has(r.where)&&tests[key](r))}
function countUnique(rows,test=()=>true){return unique(rows).filter(test).length}
function metrics(rows){const scope=unique(rows).filter(r=>channels.has(r.where)),out={};for(const [key,test] of Object.entries(tests))out[key]=scope.filter(test).length;return out}
function group(rows,key){const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m}
const api={unique,channels,value,timeStatus,isCritical,bucket,age,filter,select,countUnique,metrics,group};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.sriDeadlineMonitor=api;
})(globalThis);
