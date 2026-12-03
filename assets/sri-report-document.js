/* Shared export model: the operation, reference and all rows are explicit. */
(()=>{
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function workbook(m){
 const out=[['CONTEXTO',[['Operação',m.operation],['Relatório',m.title],['Referência e filtros',m.context],['Gerado em',m.generated||''],['Escopo',m.scope||'']]]];
 for(const [i,s] of m.sections.entries()){
 const p=String(i+1).padStart(2,'0');
 out.push([p+'_RESUMO',[['Indicador','Valor'],...(s.kpis||[]),['Metodologia',s.subtitle||'']]]);
 for(const [j,t] of s.tables.entries())out.push([p+'_'+(j+1)+'_DADOS',[[t.name],t.headers,...t.rows]]);
 }
 return out;
}
function table(t){return '<h4>'+esc(t.name)+'</h4>'+(t.rows.length?'<table><thead><tr>'+t.headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+t.rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'<p>Nenhum registro para este recorte.</p>');}
function documentHTML(m,slides=false){
 const pages=slides?m.sections.flatMap(s=>[{...s,tables:[]},...s.tables.flatMap(t=>t.rows.length?Array.from({length:Math.ceil(t.rows.length/7)},(_,i)=>({...s,kpis:[],tables:[{...t,rows:t.rows.slice(i*7,i*7+7)}]})):[{...s,kpis:[],tables:[t]}])]):m.sections;
 const style='@page{size:'+(slides?'338.67mm 190.5mm':'A4 landscape')+';margin:12mm}*{box-sizing:border-box}body{font:11px Arial,sans-serif;color:#17314e;margin:16px}header{border-bottom:3px solid #0b45b7;padding:10px 0;margin-bottom:14px}h1{font-size:22px;color:#0b45b7;margin:5px 0}h2{font-size:17px;color:#0b45b7}h4{margin:12px 0 6px}p,small{line-height:1.45;overflow-wrap:anywhere}.brand{font-size:11px;font-weight:bold;letter-spacing:.06em;color:#0b45b7}.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.kpis div{padding:8px;border:1px solid #dce5ef;border-radius:8px}.kpis strong{display:block;color:#0b45b7;font-size:18px;margin-top:4px}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:9px}th,td{padding:5px;border:1px solid #dce5ef;text-align:left;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap}th{background:#eaf1fc;color:#17314e}thead{display:table-header-group}tr{break-inside:avoid}article{break-before:page}article:first-of-type{break-before:auto}footer{border-top:1px solid #dce5ef;margin-top:12px;padding:7px 0;color:#64748b;font-size:10px}button{background:#0b45b7;color:white;border:0;border-radius:6px;padding:10px 14px;cursor:pointer}@media print{button{display:none}body{margin:0}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}}';
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>'+esc(m.title)+'</title><style>'+style+'</style></head><body><button id="sri-print">Salvar como PDF / Imprimir</button>'+pages.map((s,i)=>'<article><header><div class="brand">HAPVIDA · SAC RETORNO INTELLIGENCE · '+esc(m.operation)+'</div><h1>'+esc(m.title)+'</h1><p>'+esc(m.context)+'</p><small>'+esc(m.generated||'')+' · '+esc(m.scope||'')+'</small></header><h2>'+esc(s.title)+'</h2><p>'+esc(s.subtitle||'')+'</p><div class="kpis">'+(s.kpis||[]).map(([k,v])=>'<div>'+esc(k)+'<strong>'+esc(v)+'</strong></div>').join('')+'</div>'+s.tables.map(table).join('')+'<footer>'+esc(m.operation)+' · Seção '+(i+1)+'/'+pages.length+' · Dados do recorte informado</footer></article>').join('')+'</body></html>';
}
function print(m,slides=false,auto=false){const w=window.open('','_blank');if(!w)throw Error('Permita a abertura da janela de impressão.');w.opener=null;w.document.write(documentHTML(m,slides));w.document.close();w.document.getElementById('sri-print').onclick=()=>w.print();w.focus();if(auto)w.print();}
function excel(m,filename){if(typeof v195MakeXlsx!=='function')throw Error('Exportador Excel indisponível.');v195MakeXlsx(workbook(m),filename);}
window.sriReportDocument={workbook,documentHTML,print,excel};
})();