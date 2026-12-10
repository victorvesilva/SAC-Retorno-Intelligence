// node --test tests/sac-reanalise-overview.test.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const script=fs.readFileSync(path.join(__dirname,'../assets/sri-reanalise.js'),'utf8');
function harness(){
 const elements={};
 for(const id of ['ra-overview-charts','ra-operator-day','ra-graph-to-distribution']){
  elements[id]={innerHTML:'',onclick:null,onchange:null,onkeydown:null};
 }
 const doc={getElementById:id=>elements[id]||null},win={switchTab:()=>{}};
 const code=script.replace(/\}\)\(\);\s*$/,'window.__testing={raGroup,raOperatorChart,raDonut,raHourChart,renderCharts,raGraphAction,matches,metrics,state};})();');
 assert.notEqual(code,script,'Test instrumentation should find IIFE boundary');
 new Function('window','document','setInterval',code)(win,doc,()=>{});
 return {...win.__testing,elements,win};
}
function makeRow(protocol,overrides={}){
 return {
  protocol,assigned_to:'operator-1',assigned_at:'2026-12-02T10:00:00-03:00',opened_at:'2026-12-02T09:30:00-03:00',
  treated_at:null,deadline_at:null,treated_age_seconds:null,
  area_code:null,outcome:null,origin_login:null,
  source:{Operadora:'HAPVIDA','Status Fechamento':'PENDENTE','Data Conclusão':''},...overrides
 };
}
test('gráficos mostram apenas dados reais da carteira autorizada e os cinco painéis aprovados',()=>{
 const t=harness();
 t.state.profile={role:'manager'};t.state.period='2026-12-02';t.state.operatorPeriod='2026-12-02';
 t.state.rows=[
  makeRow('1'),
  makeRow('2',{assigned_to:'operator-2',treated_by:'operator-2',treated_at:'2026-12-02T11:00:00-03:00',outcome:'Procedente',area_code:'SACCRED',source:{Operadora:'NDI','Status Fechamento':'PENDENTE'}}),
  makeRow('3',{assigned_to:'operator-2',treated_by:'operator-2',treated_at:'2026-12-02T11:30:00-03:00',outcome:'Improcedente',origin_login:'SIGOTESTE'})
 ];
 t.state.candidates=[{id:'operator-1',full_name:'Operador A'},{id:'operator-2',full_name:'Operador B'}];
 t.state.areas=[{code:'SACCRED',name:'Credenciamento'}];
 t.renderCharts();
 const html=t.elements['ra-overview-charts'].innerHTML;
 assert.equal((html.match(/class="ra-graph-card"/g)||[]).length,5);
 for(const key of ['Volumetria SAC por dia','Produtividade diária por colaborador','SIGOTESTE','Operador B','Resultado das reanálises por dia','Desempenho operacional por colaborador']){
  assert.ok(html.includes(key),'missing '+key);
 }
 assert.ok(html.includes('data-ra-chart-kind="daily-open"'));
 assert.ok(html.includes('data-ra-chart-kind="daily-productivity"'));
 assert.equal((html.match(/grid-column:1\/-1;/g)||[]).length,1);
 assert.ok(!html.includes('Op. A'),'do not fabricate data');
});
test('produtividade não confunde distribuição com tratativas',()=>{
 const t=harness();const html=t.raOperatorChart([
  makeRow('1'),makeRow('2',{treated_at:'2026-12-02T11:00:00-03:00',outcome:'Procedente'}),
  makeRow('3',{source:{Operadora:'NDI','Status Fechamento':'CONCLUIDO','Data Conclusão':'02/12/2026'}})
 ],new Map([['operator-1','Operador A']]),'2026-12-02');
 assert.ok(html.includes('1 tratadas · 3 na carteira'));
 assert.ok(html.includes('33,3%'),'one of three is treated');
 assert.ok(html.includes('Concl. SIGO'),'closed in source is not pending');
});
test('filtro de gráfico opera sobre os registros, sem incluir outras operadoras',()=>{
 const t=harness(),rows=[makeRow('1'),makeRow('2',{source:{Operadora:'NDI'}}),makeRow('3',{source:{Operadora:'NDI'}})];
 t.state.rows=rows;t.state.profile={role:'manager'};
 t.state.chartDrill={label:'Operadora NDI',test:r=>r.source.Operadora==='NDI'};
 assert.deepEqual(rows.filter(t.matches).map(r=>r.protocol),['2','3']);
});
test('criticidade sem registros não gera percentuais falsos',()=>{
 const t=harness();
 assert.ok(t.raDonut([['Baixo',0],['Médio',0],['Alto',0],['Crítico',0]],'critical').includes('Nenhum registro'));
});
