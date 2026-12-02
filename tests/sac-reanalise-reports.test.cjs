// node --test tests/sac-reanalise-reports.test.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../assets/sri-reanalise-reports.js'),'utf8');
function core(){const window={};new Function('window',code)(window);return window.sriRaReportsCore}
const now=Date.parse('2026-12-02T18:00:00-03:00');
const a='2026-12-01T10:00:00-03:00',b='2026-12-02T10:00:00-03:00',c='2026-12-02T12:00:00-03:00';
const base=(protocol,fields={})=>({protocol,source:{Operadora:'NDI','Status Fechamento':'PENDENTE'},opened_at:b,deadline_at:'2026-12-03T00:00:00-03:00',...fields});
const input={
 rows:[base('1',{opened_at:a,assigned_to:'op1',treated_by:'op1',treated_at:b,treated_age_seconds:86400,outcome:'Procedente',area_code:'CRED',origin_login:'A'}),
 base('2',{assigned_to:'op2',treated_by:'op2',treated_at:c,treated_age_seconds:7200,outcome:'Improcedente',origin_login:'B',observation:'Justificativa'}),
 base('3',{assigned_to:'op1'}),base('4',{source:{Operadora:'HAPVIDA','Status Fechamento':'CONCLUIDO'}}),base('5',{assigned_to:'op2',deadline_at:b})],
 events:[{protocol:'1',at:b,action:'assigned',actor:'mgr',detail:{to:'op1'}},{protocol:'1',at:c,action:'reassigned',actor:'mgr',detail:{from:'op2',to:'op1'}},{protocol:'2',at:b,action:'assigned',actor:'mgr',detail:{to:'op2'}}],
 imports:[{id:1,imported_at:b,source_name:'teste.xlsx',eligible_count:5,new_count:3,updated_count:2,conflict_count:1,incomplete:true}],
 areas:[{code:'CRED',name:'Credenciamento'}],profiles:[{id:'op1',full_name:'Operador A',supervisor_id:'sup1'},{id:'op2',full_name:'Operador B',supervisor_id:'sup2'},{id:'sup1',full_name:'Supervisor A'},{id:'sup2',full_name:'Supervisor B'}]
};
const f={from:'2026-12-02',to:'2026-12-02',operadora:'',supervisor:'',operator:'',critical:'',outcome:''};
const value=(m,k,l)=>m.sections.find(x=>x.id===k).kpis.find(x=>x[0]===l)[1];
test('nove seções individuais e décimo relatório completo sem duplicar dados',()=>{const c=core(),m=c.buildReports(input,f,now);assert.equal(m.sections.length,9);assert.equal(c.selectSections(m,'completo').length,9);assert.equal(c.selectSections(m,'gerencial').length,1)});
test('tratativas pela data de conclusão, não pela abertura',()=>{const m=core().buildReports(input,f,now);assert.equal(m.stockCount,4);assert.equal(m.treatedCount,2);assert.equal(value(m,'gerencial','Tratadas na carteira'),1);assert.equal(value(m,'gerencial','Pendentes'),2);assert.equal(value(m,'gerencial','Concluídas somente no SIGO'),1)});
test('filtro de supervisor e operador, sem duplicidade de eventos',()=>{const m=core().buildReports(input,{...f,supervisor:'sup1'},now);assert.equal(m.treatedCount,1);assert.equal(value(m,'distribuicao','Protocolos distintos movimentados'),1);assert.equal(value(m,'distribuicao','Redistribuições'),1);assert.equal(value(m,'produtividade','Tempo médio (min)'),1440)});
test('procedência por área e improcedência com justificativa preservada',()=>{const m=core().buildReports(input,f,now);assert.equal(value(m,'procedencias','Procedentes'),1);assert.equal(m.sections.find(s=>s.id==='procedencias').tables[0].rows[0][0],'Credenciamento');assert.equal(m.sections.find(s=>s.id==='improcedencias').tables[1].rows[0][6],'Justificativa')});
test('vencimento, horário e fechamento diário por evento',()=>{const m=core().buildReports(input,f,now);assert.equal(value(m,'criticidade','Vencidas'),1);const hour=m.sections.find(s=>s.id==='horario').tables[0].rows;assert.equal(hour[10][2],1);assert.equal(hour[12][2],1);const row=m.sections.find(s=>s.id==='fechamento').tables[0].rows[0];assert.equal(row[4],2);assert.equal(row[2],2)});
test('importações respeitam somente período, não filtros de carteira',()=>{const m=core().buildReports(input,{...f,operator:'op1'},now);assert.equal(value(m,'importacoes','Novos'),3);assert.equal(value(m,'importacoes','Conflitos'),1)});
test('recorte vazio sem percentual fabricado',()=>{const m=core().buildReports(input,{...f,operadora:'SEM REGISTROS'},now);assert.equal(m.stockCount,0);assert.equal(value(m,'gerencial','% da carteira tratada'),'—');assert.equal(value(m,'produtividade','Tempo médio (min)'),'—')});
