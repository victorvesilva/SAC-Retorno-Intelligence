// node --test tests/sac-reanalise-redistribution-live.test.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../assets/sri-reanalise.js'),'utf8');
const historyMerge=require('../assets/sri-ra-history-merge');
const assignment=code.slice(code.indexOf('async function validateLiveAssignment('),code.indexOf('/* Seleção de área'));
const manager=code.slice(code.indexOf('let managerWalletRequest=null;'),code.indexOf("window.sriAutoRefresh.register('reanalysis-manager-wallet'"));
const row=(protocol,extra={})=>({protocol,assigned_to:'A',assigned_at:'2026-12-18T14:00:00Z',treated_at:null,outcome:null,historical:null,last_import_id:1,source:{'Status Fechamento':'PENDENTE NO PRAZO'},...extra});
function setup({cached=[row('1')],live=cached,rpcError=null,refreshError=false}={}){
 const calls=[],notices=[],state={rows:cached,selected:new Set(cached.map(r=>r.protocol)),assigning:false,epoch:1};
 const button={disabled:false,isConnected:true},modal={open:true,querySelectorAll:()=>[button],close(){this.open=false;}};
 const widgets={'ra-assign':button,'ra-distribution-modal':modal,'ra-message':{}};
 state.client={from(table){assert.equal(table,'sri_ra_protocols');return {select(){return {in:async(column,ids)=>{assert.equal(column,'protocol');calls.push(['read',ids]);const rows=typeof live==='function'?live():live;return {data:rows.filter(r=>ids.includes(r.protocol)),error:null};}}}}}};
 const status=r=>historyMerge.treated(r)?'Tratado':historyMerge.closed(r)?'Concluído no SIGO':historyMerge.review(r)?'A conferir':r.assigned_to?'Distribuído':'Não distribuído';
 const api=new Function('state','$','fmt','isPending','status','assignmentPreview','confirm','rpc','refresh','raNotice','renderTable','updateSelectionUI',assignment+'\nreturn {assign,validateLiveAssignment};')(
  state,id=>widgets[id],String,historyMerge.pending,status,()=>({ids:[...state.selected],ops:['B'],blocked:0,allow:true}),()=>true,
  async(name,args)=>{calls.push(['rpc',name,args]);if(rpcError)throw Error(rpcError);return args.p_protocols.length;},
  async()=>{calls.push(['refresh']);if(refreshError)throw Error('offline');return true;},(message,kind)=>notices.push({message,kind}),()=>{},()=>{}
 );
 return {api,calls,notices,state,modal};
}
test('protocolo já distribuído e pendente é transferido para o novo operador',async()=>{
 const {api,calls,notices,state}=setup();
 await api.assign();
 assert.deepEqual(calls,[['read',['1']],['rpc','sri_ra_assign',{p_protocols:['1'],p_users:['B'],p_redistribute:true}],['refresh']]);
 assert.equal(notices[0].kind,'success');assert.equal(state.selected.size,0);
});
test('tratativa realizada após carregamento da tela bloqueia lote completo e informa o protocolo',async()=>{
 const cached=[row('1'),row('2')],live=[row('1'),row('2',{treated_at:'2026-12-18T18:40:55Z',outcome:'Procedente'})];
 const {api,calls,notices,modal}=setup({cached,live});
 await api.assign();
 assert.deepEqual(calls,[['read',['1','2']],['refresh']]);
 assert.match(notices[0].message,/2 — Tratado/);assert.equal(notices[0].kind,'error');assert.equal(modal.open,false);
});
test('redistribuição concorrente não é sobrescrita usando uma seleção antiga',async()=>{
 const {api,calls,notices}=setup({live:[row('1',{assigned_to:'C'})]});
 await api.assign();
 assert.equal(calls.some(c=>c[0]==='rpc'),false);
 assert.match(notices[0].message,/distribuição alterada por outro usuário/);
});
test('tratativa concorrente entre a conferência e o RPC é explicada e a carteira atualizada',async()=>{
 let read=0;
 const {api,calls,notices}=setup({live:()=>++read===1?[row('1')]:[row('1',{treated_at:'2026-12-18T18:40:55Z',outcome:'Procedente'})],rpcError:'Registro indisponível: 1'});
 await api.assign();
 assert.deepEqual(calls.map(c=>c[0]),['read','rpc','read','refresh']);
 assert.match(notices[0].message,/1 — Tratado/);assert.equal(notices[0].kind,'error');
});
test('gravação confirmada não vira erro se a atualização visual falhar',async()=>{
 const {api,notices}=setup({refreshError:true});
 await api.assign();
 assert.equal(notices[0].kind,'success');assert.match(notices[0].message,/1 protocolos distribuídos.*Não foi possível atualizar/);
});
function managerSetup({selected=false,modal=false,afterRead=()=>{}}={}){
 const state={client:{},profile:{id:'manager'},rows:[row('1')],selected:new Set(selected?['1']:[]),epoch:1};
 const ui={reads:0,rendered:0},document={hidden:false,querySelector:()=>modal,activeElement:null},root={classList:{contains:()=>true}};
 const api=new Function('state','$','document','canManage','pageRows','historyMerge','manualRefreshRevision','sameWalletRows','renderControls','renderTable','dashboard',manager+'\nreturn {autoRefreshManager,canAutoRefreshManager};')(
  state,()=>root,document,()=>true,async()=>{ui.reads++;afterRead(state);return [row('1',{outcome:'Procedente',treated_at:'2026-12-18T18:40:55Z'})]},historyMerge,0,(a,b)=>JSON.stringify(a)===JSON.stringify(b),()=>ui.rendered++,()=>ui.rendered++,()=>ui.rendered++
 );
 return {state,ui,api};
}
test('gestão ociosa passa a exibir a tratativa mais recente sem recarregar a página',async()=>{
 const {state,ui,api}=managerSetup();
 assert.equal(await api.autoRefreshManager(),true);
 assert.equal(state.rows[0].outcome,'Procedente');assert.equal(ui.rendered,3);
});
test('atualização automática não interfere em seleção, modal ou seleção iniciada durante leitura',async()=>{
 for(const opts of [{selected:true},{modal:true}]){
  const {api,ui}=managerSetup(opts);assert.equal(await api.autoRefreshManager(),false);assert.equal(ui.reads,0);
 }
 const {state,ui,api}=managerSetup({afterRead:s=>s.selected.add('1')});
 assert.equal(await api.autoRefreshManager(),false);assert.equal(ui.rendered,0);assert.equal(state.rows[0].outcome,null);
});
