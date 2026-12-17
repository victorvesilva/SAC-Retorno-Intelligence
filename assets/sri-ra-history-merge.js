/* Shared operational projection of persisted historical records. */
(function(root){
'use strict';
const classified=v=>v==='Procedente'||v==='Improcedente';
function effective(row){
 const h=row?.historical;
 if(!h||row.treated_at||classified(row.outcome)||!classified(h.outcome))return row;
 return {...row,outcome:h.outcome,treated_at:h.treated_at||null,treated_by:h.auditor_id||null,origin_login:h.origin_login||null,area_code:h.area_code||null,reason_code:h.reason_code||null,observation:h.reason_text||null,history_treatment:true};
}
const treated=r=>!!r?.treated_at||classified(r?.outcome)||classified(r?.historical?.outcome);
const closed=r=>String(r?.source?.['Status Fechamento']||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase().startsWith('CONCLUIDO')||!!r?.source?.['Data Conclusão'];
const review=r=>!!r?.historical?.needs_review&&!r.last_import_id&&!treated(r)&&!closed(r);
const pending=r=>!treated(r)&&!closed(r)&&!review(r);
const preciseOpening=r=>!r?.historical||!!r.last_import_id||r.historical.opening_precise===true;
const preciseTreatment=r=>!!r?.treated_at&&(!r.history_treatment||r.historical?.treatment_precise===true);
const durationKnown=r=>!treated(r)||!!r.treated_at&&(r.treated_age_seconds!=null||preciseOpening(r)&&preciseTreatment(r));
const operatorLabel=r=>r?.history_treatment?(r.historical?.auditor_name||"Operador não encontrado"):null;
const operatorKey=r=>r?.history_treatment?(r.historical?.auditor_id||(r.historical?.auditor_match==="ambiguous"||r.historical?.auditor_match==="divergent"?"historical:review":"historical:not_found")):r?.treated_by;
const api={operatorLabel,operatorKey,effective,treated,closed,review,pending,preciseOpening,preciseTreatment,durationKnown};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.sriRaHistoryMerge=api;
})(globalThis);
