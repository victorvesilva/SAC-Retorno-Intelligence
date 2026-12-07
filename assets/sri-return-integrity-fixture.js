/* Isolated fixture only. No network, browser storage or real identifiers. */
(function(root){'use strict';
const copy=x=>JSON.parse(JSON.stringify(x));
function createFixture(){
 let db={snapshots:{},history:[],closed:false};let failNext=false,loseNext=false,requests=0;
 const day='2026-12-07';
 const fail=msg=>({error:{code:'P0001',message:msg}});
 const same=(a,b)=>JSON.stringify(Object.entries(a).sort())===JSON.stringify(Object.entries(b).sort());
 const state=s=>root.sriReturnIntegrity.model(s.assignments,s.tasks,s.revision,s.published);
 const client={rpc:async(name,p)=>{
  requests++;if(name!=='sri_return_commit_distribution')return fail('RPC inválida');const current=db.snapshots[p.p_snapshot]||{revision:0,published:0,assignments:{},tasks:[]};
  const assignments=Object.fromEntries(Object.entries(p.p_state.assignments).map(([k,v])=>[k,v.opId]));
  if([p.p_expected,p.p_expected+1].includes(current.revision)&&current.revision>0&&same(current.assignments,assignments)&&state(current).confirmed)return {data:{...state(current),idempotent:true,unlinked:0}};
  if(db.closed)return fail('Dia encerrado');if(current.revision!==p.p_expected)return fail('Revisão concorrente');
  const stage=copy(db),revision=current.revision+1,prior=Object.values(stage.snapshots).flatMap(x=>x.tasks).filter(x=>x.active);
  const tasks=[];
  for(const [protocol,owner]of Object.entries(assignments)){
    const prev=current.tasks.find(t=>t.protocol===protocol)||prior.find(t=>t.protocol===protocol);
    if(prev&&prev.owner!==owner&&prev.work_status!=='pending')return fail('Protocolo '+protocol+': conflito de tratativa');
    tasks.push({...prev,protocol,owner,revision,day,active:true,work_status:prev?.work_status||'pending',status:prev?.status||null,note:prev?.note||'',special:prev?.special||false});
  }
  for(const t of prior){if(!tasks.some(n=>n.protocol===t.protocol)&&t.work_status!=='completed_in_tool')tasks.push({...t,revision});}
  for(const snapshot of Object.values(stage.snapshots))for(const t of snapshot.tasks)if(tasks.some(n=>n.protocol===t.protocol))t.active=false;
  stage.snapshots[p.p_snapshot]={revision,published:revision,assignments,tasks};
  if(failNext){failNext=false;return fail('Falha simulada após preparar tarefas; transação revertida');}
  const check=state(stage.snapshots[p.p_snapshot]);if(!check.confirmed)return fail('Conciliação falhou');db=stage;
  if(loseNext){loseNext=false;return {error:{code:'503',message:'Resposta perdida após commit'}};}
  return {data:{...check,unlinked:0}};
 }};
 const args=(snapshot,expected,assignments)=>({p_snapshot:snapshot,p_expected:expected,p_state:{schema:1,assignments:Object.fromEntries(Object.entries(assignments).map(([k,opId])=>[k,{opId}]))},p_details:{},p_hourly_token:null});
 return {publish:(s,r,a)=>root.sriReturnIntegrity.commit(client,args(s,r,a),{wait:async()=>{}}),fail:()=>{failNext=true},lose:()=>{loseNext=true},close:()=>{db.closed=true},inspect:()=>copy(db),requests:()=>requests,treat:(snapshot,protocol)=>{const t=db.snapshots[snapshot].tasks.find(t=>t.protocol===protocol&&t.active);if(!t||db.closed)throw Error('Tarefa indisponível');t.work_status='completed_in_tool';t.status='LIGAÇÃO';t.note='Observação fictícia '+protocol;t.special=protocol==='P1';db.history.push({protocol,status:t.status,note:t.note});}};
}
async function run(){
 const results=[];const ck=(name,ok)=>results.push({name,ok:!!ok});const f=createFixture(),a=Object.fromEntries(Array.from({length:10},(_,i)=>['P'+(i+1),'operador-demo'])),b={...a,...Object.fromEntries(Array.from({length:10},(_,i)=>['P'+(i+11),'operador-demo']))};
 let r=await f.publish('extracao-1',0,a);ck('1. Distribuição inicial: 10 entregues',r.confirmed&&r.delivered===10);
 for(let i=1;i<=5;i++)f.treat('extracao-1','P'+i);
 ck('2. Cinco tratativas registradas',f.inspect().history.length===5);
 r=await f.publish('extracao-2',0,a);let d=f.inspect();ck('3. Nova extração preserva cinco encerramentos',d.snapshots['extracao-2'].tasks.filter(t=>t.work_status==='completed_in_tool').length===5);
 ck('4. Observações, responsável e protocolo especial preservados',d.snapshots['extracao-2'].tasks.find(t=>t.protocol==='P1').special&&d.snapshots['extracao-2'].tasks.find(t=>t.protocol==='P1').note==='Observação fictícia P1'&&d.snapshots['extracao-2'].tasks.every(t=>t.owner==='operador-demo'));
 ck('5. Histórico não duplicado na extração',d.history.length===5);
 const before=JSON.stringify(d);f.fail();try{await f.publish('extracao-2',1,b);}catch(e){ck('6. Falha mostra motivo da rejeição',e.message.includes('transação revertida'));}
 ck('7. Falha não altera distribuição nem carteira',JSON.stringify(f.inspect())===before);
 r=await f.publish('extracao-2',1,b);d=f.inspect();ck('8. Segunda distribuição: 20 protocolos, sem duplicidade',r.delivered===20&&new Set(d.snapshots['extracao-2'].tasks.map(t=>t.protocol)).size===20);
 ck('9. Cinco tratados e quinze pendentes',d.snapshots['extracao-2'].tasks.filter(t=>t.work_status==='completed_in_tool').length===5&&d.snapshots['extracao-2'].tasks.filter(t=>t.work_status==='pending').length===15);
 const c={...b,P21:'operador-demo'},calls=f.requests();f.lose();r=await f.publish('extracao-2',2,c);ck('10. Resposta perdida: retentativa idempotente',r.idempotent===true&&f.requests()===calls+2&&f.inspect().snapshots['extracao-2'].revision===3);
 const saved=JSON.stringify(f.inspect());try{await f.publish('extracao-2',3,{...c,P1:'outro-operador'});}catch(e){ck('11. Transferência de tratado exige revisão',e.message.includes('conflito de tratativa'));}
 ck('12. Conflito não modifica nenhuma tarefa',JSON.stringify(f.inspect())===saved);
 f.close();try{await f.publish('extracao-2',3,{...c,P22:'operador-demo'});}catch(e){ck('13. Dia encerrado bloqueia novas atribuições',e.message==='Dia encerrado');}
 ck('14. Histórico preservado depois do fechamento',f.inspect().history.length===5);
 return results;
}
root.sriReturnFixture={createFixture,run};
})(typeof window==='undefined'?globalThis:window);
