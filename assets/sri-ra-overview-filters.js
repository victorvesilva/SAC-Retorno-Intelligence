/* Seleção de uma única fotografia, sem agregação de extrações. */
(function(root){
'use strict';
function select(imports,day,id,dayKey){
 const all=imports.filter(i=>!i.archived_at&&i.imported_at&&Number.isFinite(Date.parse(i.imported_at))).slice().sort((a,b)=>Date.parse(b.imported_at)-Date.parse(a.imported_at)||String(b.id).localeCompare(String(a.id),undefined,{numeric:true}));
 const days=[...new Set(all.map(i=>dayKey(i.imported_at)))];
 const items=day?all.filter(i=>dayKey(i.imported_at)===day):[];
 const item=day?(id?items.find(i=>String(i.id)===String(id)):items[0]):undefined;
 return {all,days,day:items,item,mode:!day?'all':id?'extract':'day'};
}
function validActivityDay(value,max){return /^\d{4}-\d{2}-\d{2}$/.test(value)&&value<=max&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;}
const api={select,validActivityDay};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.sriRaOverviewFilters=api;
})(typeof window!=='undefined'?window:globalThis);
