/* DEMONSTRAÇÃO LOCAL — não integrar à main. Dados fictícios e nenhuma conexão remota. */
(()=>{
'use strict';
const user={id:'00000000-0000-4000-8000-000000000001',email:'adm@adm.com',user_metadata:{full_name:'Administrador de homologação'}};
const admin={id:user.id,full_name:'Administrador de homologação',email:user.email,role:'admin',operational_status:'Ativo'};
const ret={id:'00000000-0000-4000-8000-000000000002',full_name:'Operador Retorno (fictício)',role:'operator',operational_status:'Ativo',supervisor_id:user.id};
const ra={id:'00000000-0000-4000-8000-000000000003',full_name:'Operador Reanálise (fictício)',role:'operator_reanalise',operational_status:'Ativo',supervisor_id:user.id};
const t1={id:'demo-ret',name:'Equipe Retorno (fictícia)',operation_id:'demo-op-ret',active:true},t2={id:'demo-ra',name:'Equipe Reanálise (fictícia)',operation_id:'demo-op-ra',active:true};
const now=new Date().toISOString(),due=new Date(Date.now()+86400000).toISOString();
const source={'Nº do Registro':'999000001','Motivo':'REANÁLISE DE SAC','Status Fechamento':'ABERTO','Data Hora Abertura':now,'Data Limite Conclusão':due,'Operadora':'DEMONSTRAÇÃO','Setor':'TESTE','Assunto':'Protocolo fictício'};
const tables={profiles:[admin,ret,ra],teams:[t1,t2],operations:[{id:'demo-op-ret',name:'SAC Retorno'},{id:'demo-op-ra',name:'SAC Reanálise'}],team_memberships:[{user_id:ret.id,team_id:t1.id},{user_id:ra.id,team_id:t2.id},{user_id:admin.id,team_id:t1.id},{user_id:admin.id,team_id:t2.id}],sri_ra_protocols:[{protocol:'999000001',source,assigned_to:ra.id,opened_at:now,deadline_at:due,area_code:null}],sri_ra_events:[],sri_ra_areas:[],sri_ra_imports:[],daily_operator_tasks:[]};
let logged=false;const listeners=new Set(),failure=()=>({data:null,error:{message:'Ação indisponível na demonstração local. Nenhum dado foi gravado.'}}),ok=data=>({data,error:null});
const session=()=>logged?{user}:null,notify=event=>{for(const fn of listeners){try{fn(event,session())}catch(e){console.warn(e)}}};
const auth={async signInWithPassword({email,password}){if(String(email).toLowerCase().trim()!==user.email||password!=='123')return {data:{user:null,session:null},error:{message:'Invalid login credentials'}};logged=true;return ok({user,session:session()});},async getUser(){return ok({user:logged?user:null})},async getSession(){return ok({session:session()})},async signOut(){logged=false;notify('SIGNED_OUT');return ok(null)},async signUp(){return failure()},async updateUser(){return failure()},onAuthStateChange(fn){listeners.add(fn);return {data:{subscription:{unsubscribe:()=>listeners.delete(fn)}}}}};
function query(table,rpc=false,args={}){
 let rows=rpc?[]:structuredClone(tables[table]||[]),single=false,maybe=false,write=false,head=false,signal=null;
 const readRpcs=new Set(['sri_ra_candidates','sri_p03_reporting_page','sri_p03_goals','sri_general_distribution_candidates','sri_list_reconciliation','sri_list_status_compatibility','sri_my_reviews','sri_monitor_read','sri_p03_monitor_occurrences','sri_p03_incident_list','sri_p03_rpc_metrics','sri_p03_productivity','sri_p03_history_snapshots','sri_p03_history_tasks','sri_admin_history']);
 if(rpc&&!readRpcs.has(table))write=true;
 const api={select(_cols,opts){head=!!opts?.head;return api},eq(k,v){rows=rows.filter(x=>x[k]===v);return api},neq(k,v){rows=rows.filter(x=>x[k]!==v);return api},is(k,v){rows=rows.filter(x=>(x[k]??null)===v);return api},in(k,v){rows=rows.filter(x=>v.includes(x[k]));return api},gte(k,v){rows=rows.filter(x=>x[k]>=v);return api},gt(k,v){rows=rows.filter(x=>x[k]>v);return api},lt(k,v){rows=rows.filter(x=>x[k]<v);return api},lte(k,v){rows=rows.filter(x=>x[k]<=v);return api},order(k,o={}){rows.sort((a,b)=>String(a[k]??'').localeCompare(String(b[k]??''))*(o.ascending===false?-1:1));return api},range(a,b){rows=rows.slice(a,b+1);return api},limit(n){rows=rows.slice(0,n);return api},single(){single=true;return api},maybeSingle(){maybe=true;return api},abortSignal(s){signal=s;return api},filter(){return api},or(){return api},not(){return api},match(obj){for(const [k,v] of Object.entries(obj))api.eq(k,v);return api},insert(){write=true;return api},update(){write=true;return api},upsert(){write=true;return api},delete(){write=true;return api},then(resolve,reject){const result=!logged||write||signal?.aborted?failure():{data:head?null:single||maybe?rows[0]??null:rows,count:rows.length,error:null};return Promise.resolve(result).then(resolve,reject)}};
 return api;
}
const client={auth,from:t=>query(t),rpc:(name,args)=>query(name,true,args),channel(){const c={on:()=>c,subscribe:()=>c,unsubscribe:()=>Promise.resolve('ok')};return c},removeChannel:()=>Promise.resolve('ok')};
window.sriLocalDemoClient=client;
window.supabase={createClient:()=>client};
})();