const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const load=file=>fs.readFileSync(path.join(__dirname,'../assets/',file),'utf8');
const window={};new Function('window',load('sri-report-document.js'))(window);new Function('window',load('sri-reanalise-reports.js'))(window);
const d=window.sriReportDocument,c=window.sriRaReportsCore,now=Date.parse('2026-12-03T14:00:00-03:00');
const rows=Array.from({length:25},(_,i)=>({protocol:'RA-TEST-'+i,source:{Operadora:'Fictícia','Status Fechamento':'PENDENTE'},opened_at:'2026-12-03T10:00:00-03:00',deadline_at:'2026-12-04T00:00:00-03:00'}));
const data={rows,events:[],imports:[],areas:[],profiles:[]},f={from:'2026-12-03',to:'2026-12-03',operadora:'',supervisor:'',operator:'',critical:'',outcome:''};
test('cada relatório Reanálise e completo usa o mesmo recorte em PDF e Excel, sem truncar linhas da prévia',()=>{
 const model=c.buildReports(data,f,now);model.label='Dados fictícios';
 for(const kind of ['gerencial','produtividade','procedencias','improcedencias','criticidade','horario','distribuicao','importacoes','completo']){
 const m=c.exportModel(model,kind),w=d.workbook(m),html=d.documentHTML(m),slides=d.documentHTML(m,true);assert.equal(w[0][1][0][1],'SAC Reanálise');assert.equal(m.sections.length,kind==='completo'?8:1);assert.ok(html.includes(m.title));assert.ok(slides.includes(m.title));assert.equal(w.length,1+m.sections.reduce((n,s)=>n+1+s.tables.length,0));
 for(const [i,s] of m.sections.entries())for(const [j,t] of s.tables.entries()){const name=String(i+1).padStart(2,'0')+'_'+(j+1)+'_DADOS';assert.deepEqual(w.find(x=>x[0]===name)[1].slice(2),t.rows);}
 if(kind==='completo'||kind==='gerencial'){assert.ok(html.includes('RA-TEST-24'));assert.ok(slides.includes('RA-TEST-24'));}
 }
});
test('Retorno preserva conteúdo tabular, referência, operação e escape no documento',()=>{const rows=[['RET-DEMO-1','<texto>'],['RET-DEMO-2',2]];const m={operation:'SAC Retorno',title:'Relatório',context:'2026-12-03',sections:[{title:'Teste',subtitle:'Recorte',kpis:[['Linhas',2]],tables:[{name:'Tabela',headers:['Protocolo','Valor'],rows}]}]};const w=d.workbook(m);assert.deepEqual(w[2][1].slice(2),rows);const html=d.documentHTML(m);assert.ok(html.includes('SAC Retorno'));assert.ok(html.includes('&lt;texto&gt;'));assert.ok(!html.includes('<texto>'));});
