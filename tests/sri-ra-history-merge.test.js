const test=require('node:test');const assert=require('node:assert/strict');
const m=require('../assets/sri-ra-history-merge.js');
test('historical classification without a date counts as treated and cannot be pending',()=>{
 const r=m.effective({historical:{version_id:1,outcome:'Improcedente',reason_code:'13',origin_login:'TESTE'},source:{'Status Fechamento':'PENDENTE NO PRAZO'}});
 assert.equal(r.outcome,'Improcedente');assert.equal(r.reason_code,'13');assert.equal(r.treated_at,null);assert.equal(m.treated(r),true);assert.equal(m.pending(r),false);assert.equal(m.durationKnown(r),false);assert.equal(r.treated_by,undefined);
});
test('daily update releases unknown historical status without replacing provenance',()=>{
 const r={historical:{version_id:2,needs_review:true},source:{'Status Fechamento':''}};
 assert.equal(m.review(r),true);assert.equal(m.pending(r),false);
 const next={...r,last_import_id:8,source:{'Status Fechamento':'PENDENTE NO PRAZO'}};
 assert.equal(m.review(next),false);assert.equal(m.pending(next),true);assert.equal(next.historical.version_id,2);
});
test('real operational treatment takes precedence over historical classification',()=>{
 const r={treated_at:'2026-12-16T10:30:00-03:00',outcome:'Procedente',treated_by:'operador-ficticio',historical:{version_id:3,outcome:'Improcedente'}};
 assert.equal(m.effective(r),r);assert.equal(m.treated(r),true);assert.equal(m.pending(r),false);
});
test('confirmed open history is eligible, closed history is not',()=>{
 const r={historical:{version_id:4},source:{'Status Fechamento':'PENDENTE NO PRAZO'}};
 assert.equal(m.pending(r),true);assert.equal(m.pending({...r,source:{'Status Fechamento':'CONCLUÍDO NO PRAZO'}}),false);
});
test('historical date precision never becomes a fabricated duration',()=>{
 const r=m.effective({historical:{version_id:5,outcome:'Procedente',treated_at:'2026-12-11T00:00:00-03:00',opening_precise:true,treatment_precise:false}});
 assert.equal(m.treated(r),true);assert.equal(m.preciseTreatment(r),false);assert.equal(m.durationKnown(r),false);
});
