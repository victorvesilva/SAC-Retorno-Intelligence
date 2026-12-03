const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../assets/sri-reanalise.js'),'utf8');
const code=source.slice(source.indexOf('const RA_WALLET_REFRESH_MS='),source.indexOf('setInterval(()=>{if(!state.profile||document.hidden)return;'));
function setup(){
 const state={profile:{id:'op1',role:'operator_reanalise'},epoch:1,rows:[],selected:new Set(),busy:false,refreshing:false,lastUpdated:null};
 const ui={active:true,modal:false,editing:false,renders:0,updates:0,calls:[],interval:0,rows:[{protocol:'1',assigned_to:'op1',source:{}}]};
 const root={classList:{contains:()=>ui.active},contains:()=>true};
 const document={hidden:false,activeElement:{matches:()=>ui.editing},querySelector:()=>ui.modal?{}:null,addEventListener(){}};
 const win={addEventListener(){}},$=()=>root;
 state.client={from(table){ui.calls.push(table);return {select(){return this},eq(key,value){ui.calls.push([key,value]);return this},order(){return this},range(){return ui.pending||Promise.resolve({data:ui.rows,error:null})}}}};
 const api=new Function('state','document','window','$','own','isClosed','render','updateRefreshButton','setInterval',code+'\nreturn {autoRefreshWallet,manual:()=>manualRefreshRevision++,interval:RA_WALLET_REFRESH_MS};')(state,document,win,$,()=>state.profile?.role==='operator_reanalise',()=>false,()=>ui.renders++,()=>ui.updates++,(fn,ms)=>ui.interval=ms);
 return {state,ui,document,api};
}
test('consulta real a cada 15 segundos, exclusivamente para a carteira autenticada',async()=>{const {state,ui,api}=setup();assert.equal(ui.interval,15000);assert.equal(await api.autoRefreshWallet(),true);assert.deepEqual(ui.calls,['sri_ra_protocols',['assigned_to','op1']]);assert.equal(state.rows.length,1);assert.equal(ui.renders,1);await api.autoRefreshWallet();assert.equal(ui.renders,1);assert.ok(state.lastUpdated);ui.rows=[];await api.autoRefreshWallet();assert.equal(state.rows.length,0);assert.equal(ui.renders,2)});
test('não consulta com modal, edição, aba oculta, gestor ou atualização manual',async()=>{const {state,ui,document,api}=setup();for(const [obj,key,value] of [[ui,'modal',true],[ui,'editing',true],[ui,'active',false],[document,'hidden',true],[state,'refreshing',true],[state.profile,'role','admin']]){const prev=obj[key];obj[key]=value;assert.equal(await api.autoRefreshWallet(),false);obj[key]=prev}assert.equal(ui.calls.length,0)});
test('não sobrescreve resultado depois de troca de sessão, edição ou atualização manual e não duplica requisições',async()=>{for(const invalidate of [x=>x.state.epoch++,x=>x.ui.modal=true,x=>x.api.manual()]){const x=setup();let resolve;x.ui.pending=new Promise(r=>resolve=r);const p=x.api.autoRefreshWallet();assert.equal(await x.api.autoRefreshWallet(),false);invalidate(x);resolve({data:x.ui.rows,error:null});assert.equal(await p,false);assert.equal(x.state.rows.length,0);assert.equal(x.ui.renders,0)}});
