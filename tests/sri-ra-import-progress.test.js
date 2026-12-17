const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {model,format}=require('../assets/sri-ra-progress.js');
const source=fs.readFileSync(require.resolve('../assets/sri-reanalise.js'),'utf8');
const fn=source.slice(source.indexOf('async function importFile(){'),source.indexOf('\nfunction raNotice('));
test('estado visual reflete etapas reais e diferencia erro e ressalva',()=>{
 assert.deepEqual(model(2).map(x=>x.state),['done','done','active','pending','pending']);
 assert.deepEqual(model(2,'error').map(x=>x.state),['done','done','error','pending','pending']);
 assert.deepEqual(model(4,'warning',true).map(x=>x.state),['done','done','done','warning','warning']);
 assert.ok(model(4,'success').every(x=>x.state==='done'));
 assert.equal(format(null),'Não informado');assert.equal(format(0),'0');
});
function harness({cancel=false,fail=false,refreshFailed=false,empty=false}={}){
 const events=[],file={name:'SAC_FICTICIO.xlsx'},elements={'ra-file':{files:[file],value:'x'},'ra-import':{},'ra-import-message':{}};
 const progress={phase:(i)=>events.push('phase:'+i),suspend:()=>events.push('suspend'),show:()=>events.push('show'),finish:v=>events.push('finish:'+v.kind+(v.refreshIssue?':refresh':'')),dispose:()=>events.push('dispose')};
 const ctx={window:{sriRaProgress:{start:()=>progress},sriImportCenter:{begin:()=>true,end:()=>events.push('end'),compare:()=>({}),confirmPreview:async()=>{events.push('preview');return !cancel}},sriHourly:{acquire:async()=>{},release:async()=>{},token:()=>''}},state:{epoch:0,busy:false},canManage:()=>true,$:id=>elements[id],fmt:String,parse:async()=>({rows:empty?[]:[{protocol:'1'}],total:1,eligible:1,conflicts:[],incomplete:false}),rpc:async()=>{events.push('rpc');if(fail)throw Error('indisponível');return {new:1,updated:0}},refresh:async()=>{events.push('refresh');return !refreshFailed;},renderImportFileState:()=>{},raImportSummary:()=>{},console};
 vm.createContext(ctx);vm.runInContext(fn+'\nthis.run=importFile;',ctx);return {events,ctx};
}
test('diária: confirmação de sucesso somente após RPC e atualização',async()=>{
 const {events,ctx}=harness();await ctx.run();assert.deepEqual(events,['phase:0','phase:1','suspend','preview','phase:2','show','rpc','phase:3','refresh','finish:success','end']);
});
test('diária: cancelamento e leitura sem elegíveis não gravam',async()=>{
 const a=harness({cancel:true});await a.ctx.run();assert.ok(!a.events.includes('rpc'));assert.ok(a.events.includes('dispose'));assert.ok(!a.events.some(x=>x.startsWith('finish:')));
 const b=harness({empty:true});await b.ctx.run();assert.ok(!b.events.includes('rpc'));assert.ok(b.events.includes('finish:error'));
});
test('diária: falha na gravação não confirma; falha na atualização gera sucesso com ressalva',async()=>{
 const a=harness({fail:true});await a.ctx.run();assert.ok(a.events.includes('finish:error'));assert.ok(!a.events.includes('refresh'));
 const b=harness({refreshFailed:true});await b.ctx.run();assert.ok(b.events.includes('finish:warning:refresh'));assert.ok(!b.events.includes('finish:success'));
});
const hist=fs.readFileSync(require.resolve('../assets/sri-ra-historical.js'),'utf8');
const histFn=hist.slice(hist.indexOf('async function processFile(confirming){'),hist.indexOf('\nfunction issuesCSV('));
function historical({cancel=false,fail=false,refreshFailed=false}={}){
 const events=[],elements={'rah-panel':{},'rah-note':{},'rah-read':{},'rah-view':{scrollIntoView(){}}};const draft={name:'historico.xlsx',rows:[{line:1,v:[],issues:[]}],unique:[{}]};
 const progress={phase:i=>events.push('phase:'+i),finish:v=>events.push('finish:'+v.kind+(v.refreshIssue?':refresh':'')),dispose:()=>events.push('dispose')};
 const ctx={root:{sriImportCenter:{begin:()=>true,end:()=>events.push('end'),compare:()=>({}),confirmPreview:async()=>{events.push('preview');return !cancel}},sriRaProgress:{start:()=>progress},sriRaReasons:{catalog:[]},sriReanaliseRefreshHistorical:async()=>{events.push('refresh');return !refreshFailed}},epoch:1,owner:'user',identity:()=>'user',loading:false,revision:1,file:{name:'historico.xlsx'},draft,saved:null,$:id=>elements[id],classify:()=>({unique:[{}]}),n:String,call:async()=>{events.push('ingest');if(fail)throw Error('falhou');return {inserted:1,submitted:1,integration:{new:1,enriched:0,preserved:0,eligible:1,conflicts:0,invalid:0,review:0,without_treatment_date:0}}},select(){},readSaved:async()=>{events.push('readSaved');},render(){},shortcut(){},current:()=>true};
 vm.createContext(ctx);vm.runInContext(histFn+'\nthis.run=processFile;',ctx);return {events,ctx};
}
test('histórica: confirmação depois da gravação e duas atualizações',async()=>{
 const a=historical();await a.ctx.run(true);assert.deepEqual(a.events,['preview','phase:2','ingest','phase:3','refresh','readSaved','finish:success','end']);
 const b=historical({refreshFailed:true});await b.ctx.run(true);assert.ok(b.events.includes('finish:warning:refresh'));
 const c=historical({fail:true});await c.ctx.run(true);assert.ok(c.events.includes('finish:error'));assert.ok(!c.events.includes('refresh'));
 const d=historical({cancel:true});await d.ctx.run(true);assert.ok(!d.events.includes('ingest'));
});