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
function chart(t){
 if(!['Carteira por operadora','Distribuição por área','Concentração por login SIGO','Carteira atual por responsável'].includes(t.name)||t.rows.length<2)return '';
 const values=t.rows.filter(r=>typeof r[1]==='number'&&Number.isFinite(r[1])&&r[1]>=0).sort((a,b)=>b[1]-a[1]).slice(0,8);
 if(values.length<2||!values[0][1])return '';
 return '<div class="report-chart"><h4>Principais grupos · '+esc(t.name)+' (até 8)</h4>'+values.map(r=>'<div class="report-chart-row"><span>'+esc(r[0])+'</span><div class="report-track"><i style="width:'+100*r[1]/values[0][1]+'%"></i></div><b>'+esc(r[1])+'</b></div>').join('')+'</div>';
}
function table(t){return chart(t)+'<h4>'+esc(t.name)+'</h4>'+(t.rows.length?'<table><thead><tr>'+t.headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+t.rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'<p>Nenhum registro para este recorte.</p>');}
function documentHTML(m,slides=false){
 const pages=slides?m.sections.flatMap(s=>[{...s,tables:[]},...s.tables.flatMap(t=>t.rows.length?Array.from({length:Math.ceil(t.rows.length/7)},(_,i)=>({...s,kpis:[],tables:[{...t,rows:t.rows.slice(i*7,i*7+7)}]})):[{...s,kpis:[],tables:[t]}])]):m.sections;
 const style='@page{size:'+(slides?'338.67mm 190.5mm':'A4 landscape')+';margin:12mm}*{box-sizing:border-box}body{font:11px Arial,sans-serif;color:#17314e;margin:16px;background:#f1f5fb}article{background:white;padding:18px;margin:14px auto;max-width:1200px;break-before:page}article:first-of-type{break-before:auto}header{background:#0b45b7;color:#fff;border-radius:10px;padding:16px 20px;border-bottom:4px solid #ff7700;margin-bottom:16px}h1{font-size:24px;color:white;margin:7px 0}h2{font-size:18px;color:#0b45b7;border-bottom:1px solid #dce5ef;padding-bottom:8px;margin:16px 0 8px}h4{font-size:12px;color:#17437a;margin:16px 0 7px}p,small{line-height:1.5;overflow-wrap:anywhere}header p{margin:5px 0}header small{color:#e2ecff}.brand{font-size:10px;font-weight:bold;letter-spacing:.12em;color:#e2ecff}.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:12px 0}.kpis div{padding:12px;background:#f3f7fd;border:1px solid #dce5ef;border-left:3px solid #0b45b7;border-radius:8px;break-inside:avoid}.kpis strong{display:block;color:#0b45b7;font-size:23px;margin-top:7px;font-variant-numeric:tabular-nums}.report-chart{padding:8px 12px;background:#f4f7fc;border-radius:8px;margin:12px 0;break-inside:avoid}.report-chart h4{margin:4px 0 9px}.report-chart-row{display:grid;grid-template-columns:minmax(90px,1fr) 2fr 45px;gap:10px;align-items:center;margin:5px 0}.report-track{height:8px;background:#dce5ef;border-radius:4px}.report-track i{display:block;background:#0b45b7;height:100%;border-radius:4px}table{width:100%;border-collapse:collapse;table-layout:auto;font-size:9px}th,td{padding:7px;border-bottom:1px solid #dce5ef;text-align:left;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap}th{background:#0b45b7;color:#fff;font-weight:bold}tbody tr:nth-child(even){background:#f4f7fc}thead{display:table-header-group}tr{break-inside:avoid}td{max-width:300px}footer{border-top:2px solid #0b45b7;margin-top:16px;padding:8px 0;color:#64748b;font-size:10px}button{background:#0b45b7;color:white;border:0;border-radius:8px;padding:11px 16px;cursor:pointer;font-weight:bold}@media print{button{display:none}body{margin:0;background:white}article{margin:0;padding:0;max-width:none}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}}';
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>'+esc(m.title)+'</title><style>'+style+'</style></head><body><button id="sri-print">Salvar como PDF / Imprimir</button>'+pages.map((s,i)=>'<article><header><div class="brand">HAPVIDA · SAC RETORNO INTELLIGENCE · '+esc(m.operation)+'</div><h1>'+esc(m.title)+'</h1><p>'+esc(m.context)+'</p><small>'+esc(m.generated||'')+' · '+esc(m.scope||'')+'</small></header><h2>'+esc(s.title)+'</h2><p>'+esc(s.subtitle||'')+'</p><div class="kpis">'+(s.kpis||[]).map(([k,v])=>'<div>'+esc(k)+'<strong>'+esc(v)+'</strong></div>').join('')+'</div>'+s.tables.map(table).join('')+'<footer>'+esc(m.operation)+' · Seção '+(i+1)+'/'+pages.length+' · Dados do recorte informado</footer></article>').join('')+'</body></html>';
}
function print(m,slides=false,auto=false,preparedWindow=null){const w=preparedWindow||window.open('','_blank');if(!w)throw Error('Permita a abertura da janela de impressão.');w.opener=null;w.document.write(documentHTML(m,slides));w.document.close();w.document.getElementById('sri-print').onclick=()=>w.print();w.focus();if(auto)w.print();}
function excel(m,filename){if(typeof v195MakeXlsx!=='function')throw Error('Exportador Excel indisponível.');v195MakeXlsx(workbook(m),filename,{report:true});}
window.sriReportDocument={workbook,documentHTML,print,excel};
})();