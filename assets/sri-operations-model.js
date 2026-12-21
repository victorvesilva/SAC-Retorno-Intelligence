/* Apuração compartilhada de gestão. Nunca consolida protocolos de operações distintas. */
(function(root){
'use strict';
const day=v=>{const t=v==null||v===''?NaN:new Date(v).getTime();return Number.isFinite(t)?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t)):''};
const unique=(rows,key='id')=>[...new Map((rows||[]).filter(r=>String(r?.[key]??'').trim()).map(r=>[String(r[key]),r])).values()];
const inPeriod=(d,from,to)=>!!d&&(!from||d>=from)&&(!to||d<=to);
const classified=r=>r.outcome==='Procedente'||r.outcome==='Improcedente';
const validNumber=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const average=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const group=(a,key)=>{const map=new Map();for(const r of a){const k=String((typeof key==='function'?key(r):r[key])||'Não informado');if(!map.has(k))map.set(k,[]);map.get(k).push(r)}return [...map].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'pt-BR'))};
const filter=(rows,f)=>rows.filter(r=>Object.entries(f||{}).every(([k,v])=>!v||String(r[k]??'')===String(v)));
function reanalysis(rows,from='',to=''){
 const all=unique(rows),received=all.filter(r=>inPeriod(r.openDay,from,to)),completed=all.filter(r=>r.treated&&classified(r)&&inPeriod(r.treatDay,from,to));
 const pending=all.filter(r=>r.pending),procedure=completed.filter(r=>r.outcome==='Procedente'),improper=completed.filter(r=>r.outcome==='Improcedente');
 const undated=all.filter(r=>r.treated&&classified(r)&&!r.treatDay),unknownResult=all.filter(r=>r.treated&&!classified(r));
 return {all,received,completed,pending,procedure,improper,undated,unknownResult,unassigned:pending.filter(r=>!r.assigned),assigned:pending.filter(r=>r.assigned),critical:pending.filter(r=>r.severity==='Crítico'),high:pending.filter(r=>r.severity==='Alto'),unknown:pending.filter(r=>r.severity==='Não informado'),review:all.filter(r=>r.review),balance:received.length-completed.length,rate:completed.length?procedure.length/completed.length*100:null,tmt:average(completed.map(r=>r.tmtMinutes).filter(validNumber)),elapsed:average(completed.map(r=>r.elapsedMinutes).filter(validNumber))};
}
function timeline(metrics){const dates=[...new Set([...metrics.received.map(r=>r.openDay),...metrics.completed.map(r=>r.treatDay)])].sort();return dates.map(date=>({date,received:metrics.received.filter(r=>r.openDay===date),completed:metrics.completed.filter(r=>r.treatDay===date),procedure:metrics.procedure.filter(r=>r.treatDay===date),improper:metrics.improper.filter(r=>r.treatDay===date)}))}
function queue(m,key){const lists={all:m.pending,critical:m.critical,high:m.high,unassigned:m.unassigned,assigned:m.assigned,unknown:m.unknown};return lists[key]||lists.all}
function severity(rows){return ['Baixo','Médio','Alto','Crítico','Não informado'].map(level=>[level,rows.filter(r=>r.severity===level)])}
function orderPending(rows){return [...rows].sort((a,b)=>(validNumber(b.elapsedMinutes)?b.elapsedMinutes:-1)-(validNumber(a.elapsedMinutes)?a.elapsedMinutes:-1)||String(a.id).localeCompare(String(b.id),'pt-BR',{numeric:true}))}
function retention(rows,deadline,filters={}){const scope=deadline.unique(rows).filter(r=>deadline.channels.has(r.where)&&Object.entries(filters).every(([k,arr])=>!Array.isArray(arr)||!arr.length||arr.includes(r[k])));return {scope,metrics:deadline.metrics(scope),d7:scope.filter(r=>deadline.bucket(r)==='D7'),d6:scope.filter(r=>deadline.bucket(r)==='D6'),backlog:scope.filter(r=>deadline.bucket(r)==='BACKLOG'),exceeded:scope.filter(r=>deadline.timeStatus(r)==='TEMPO EXCEDIDO'),critical:scope.filter(deadline.isCritical)}}
const api={day,unique,group,filter,reanalysis,timeline,queue,severity,orderPending,retention,inPeriod};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.sriOperationsModel=api;
})(globalThis);
