/* Hierarquia das improcedências por competência da tratativa. */
(function(root){
'use strict';
const fields=['gerente','coordenador_operacoes','responsavel_direto','colaborador'];
const missing='Não identificado';
const normalize=v=>String(v??'').trim().toUpperCase();
const month=v=>{if(!v||!Number.isFinite(Date.parse(v)))return '';return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit'}).format(new Date(v))+'-01';};
const eligible=r=>r.outcome==='Improcedente'&&(!!r.treated_at||r.history_treatment||!!r.historical?.outcome);
const reference=r=>{if(month(r.treated_at))return {month:month(r.treated_at),basis:'Tratativa'};if(r.history_treatment&&month(r.opened_at))return {month:month(r.opened_at),basis:'Abertura histórica'};return {month:'',basis:'Sem data de referência'};};
function months(rows){return [...new Set(rows.filter(eligible).map(r=>reference(r).month).filter(Boolean))].sort();}
function lookup(r,index){
 const id=normalize(r.origin_login),ref=reference(r),m=ref.month,found=id?index.get(m)?.get(id):null;
 const display=fields.map(k=>String(found?.[k]??'').trim()||missing);
 const key=JSON.stringify([id,...display,ref.month,ref.basis]);
 return {key,referenceMonth:ref.month,referenceBasis:ref.basis,login:id||'Não informado',gerente:display[0],coordenador_operacoes:display[1],responsavel_direto:display[2],colaborador:display[3],linked:!!found};
}
function group(rows,index){
 const out=new Map();
 for(const r of rows){if(!eligible(r))continue;const item=lookup(r,index);let g=out.get(item.key);if(!g){g={...item,total:0,linkedCount:0};out.set(item.key,g);}g.total++;if(item.linked)g.linkedCount++;}
 return [...out.values()].sort((a,b)=>b.total-a.total||a.login.localeCompare(b.login)||a.key.localeCompare(b.key));
}
function filter(groups,selected){return groups.filter(g=>fields.every(k=>!selected[k]||g[k]===selected[k]));}
function options(groups,selected,key){const pos=fields.indexOf(key);return [...new Set(groups.filter(g=>fields.slice(0,pos).every(k=>!selected[k]||g[k]===selected[k])).map(g=>g[key]))].sort((a,b)=>a.localeCompare(b,'pt-BR'));}
async function load(client,rows){
 const index=new Map(),errors=[],available=[];
 for(const m of months(rows)){
  try{const {data,error}=await client.from('sri_qf_imports').select('competencia,revisao,registros').eq('competencia',m).order('revisao',{ascending:false}).limit(1);if(error)throw error;
   const snapshot=data?.[0];if(!snapshot)continue;
   if(!Array.isArray(snapshot.registros))throw Error('Fotografia inválida');
   index.set(m,new Map(snapshot.registros.map(r=>[normalize(r.login_sigo),r])));available.push(m);
  }catch(e){errors.push(m);}
 }
 return {index,errors,available};
}
const api={fields,month,reference,eligible,months,lookup,group,filter,options,load};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.sriQfHierarchy=api;
})(typeof window!=='undefined'?window:globalThis);
