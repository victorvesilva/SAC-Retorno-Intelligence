/* DEMONSTRAÇÃO LOCAL — não integrar à main. Dados fictícios e nenhuma conexão remota. */
(()=>{
'use strict';
const baseUser={id:'00000000-0000-4000-8000-000000000001',email:'adm@adm.com',user_metadata:{full_name:'Administrador de homologação'}};
const admin={id:baseUser.id,full_name:'Administrador de homologação',email:baseUser.email,role:'admin',operational_status:'Ativo'};
const assistant={id:'00000000-0000-4000-8000-000000000004',full_name:'Assistente de homologação',email:'assistente@teste.local',role:'assistant',operational_status:'Ativo'};
const manager={id:'00000000-0000-4000-8000-000000000005',full_name:'Gestor de homologação',email:'gestor@teste.local',role:'manager',operational_status:'Ativo'};
const supervisor={id:'00000000-0000-4000-8000-000000000006',full_name:'Supervisor de homologação',email:'supervisor@teste.local',role:'supervisor',operational_status:'Ativo'};
const viewer={id:'00000000-0000-4000-8000-000000000007',full_name:'Consulta de homologação',email:'consulta@teste.local',role:'viewer',operational_status:'Ativo'};
let user=baseUser;
const ret={id:'00000000-0000-4000-8000-000000000002',full_name:'Operador Retorno (fictício)',email:'operador@teste.local',role:'operator',operational_status:'Ativo',supervisor_id:user.id};
const ra={id:'00000000-0000-4000-8000-000000000003',full_name:'Operador Reanálise (fictício)',email:'reanalise@teste.local',role:'operator_reanalise',operational_status:'Ativo',supervisor_id:user.id};
const t1={id:'demo-ret',name:'Equipe Retorno (fictícia)',operation_id:'demo-op-ret',active:true},t2={id:'demo-ra',name:'Equipe Reanálise (fictícia)',operation_id:'demo-op-ra',active:true};
const now=new Date().toISOString(),due=new Date(Date.now()+86400000).toISOString();
const source={'Nº do Registro':'999000001','Motivo':'REANÁLISE DE SAC','Status Fechamento':'ABERTO','Data Hora Abertura':now,'Data Limite Conclusão':due,'Operadora':'DEMONSTRAÇÃO','Setor':'TESTE','Assunto':'Protocolo fictício'};
const tables={profiles:[admin,ret,ra,assistant,manager,supervisor,viewer],teams:[t1,t2],operations:[{id:'demo-op-ret',name:'SAC Retorno'},{id:'demo-op-ra',name:'SAC Reanálise'}],team_memberships:[{user_id:ret.id,team_id:t1.id},{user_id:ra.id,team_id:t2.id},{user_id:admin.id,team_id:t1.id},{user_id:admin.id,team_id:t2.id},...([assistant,manager,supervisor].flatMap(p=>[t1,t2].map(t=>({user_id:p.id,team_id:t.id}))))],sri_ra_protocols:[{protocol:'999000001',source,assigned_to:ra.id,opened_at:now,deadline_at:due,area_code:null}],sri_ra_events:[],sri_ra_areas:[{"code":"ATDCALL","name":"ATENDIMENTO CALLCENTER"},{"code":"CAMINT","name":"REGULAÇÃO TRANSPORTE CREDENCIADA URGÊNCIA"},{"code":"SACADES","name":"ADESÃO"},{"code":"SACADM","name":"RELACIONAMENTO ADMINISTRADORA"},{"code":"SACATEND","name":"AUTORIZAÇÃO"},{"code":"SACCAD","name":"CADASTRO/FATURAMENTO"},{"code":"SACCASE","name":"CRÔNICOS COMPLEXOS"},{"code":"SACCOB","name":"COBRANÇA"},{"code":"SACCOMER","name":"RELACIONAMENTO COMERCIAL"},{"code":"SACCORP","name":"RELACIONAMENTO CORPORATE"},{"code":"SACCRED","name":"CREDENCIAMENTO"},{"code":"SACCRED1","name":"CRED RP"},{"code":"SACCSC","name":"ATENDIMENTO AGENDAMENTO"},{"code":"SACDADOS","name":"PROTEÇÃO DE DADOS"},{"code":"SACDIAG","name":"DIAGNÓSTICO"},{"code":"SACDIG","name":"BIOMETRIA"},{"code":"SACDIRMD","name":"REGULAÇÃO MÉDICA"},{"code":"SACENGEN","name":"REMOÇÃO"},{"code":"SACFARM","name":"FARMÁCIA"},{"code":"SACFINA","name":"FINANCEIRO"},{"code":"SACGNHAP","name":"GNHAP"},{"code":"SACGNMED","name":"GNMED"},{"code":"SACHOSP","name":"HOSPITAL"},{"code":"SACLICIT","name":"LICITAÇÃO"},{"code":"SACMEDP","name":"MEDICINA PREVENTIVA"},{"code":"SACMKT","name":"MARKETING"},{"code":"SACNB","name":"NASCERBE"},{"code":"SACNEG","name":"NEGOCIAÇÃO"},{"code":"SACODONT","name":"ODONTOLOGIA"},{"code":"SACONCO","name":"ONCOLOGIA"},{"code":"SACONG","name":"CONGÊNERE"},{"code":"SACPADIG","name":"PRONTO ATENDIMENTO DIGITAL"},{"code":"SACPE","name":"PRÉ-EXISTÊNCIA"},{"code":"SACPGC","name":"PROGRAMAS DE GERENCIAMENTO DE CRÔNICOS"},{"code":"SACPPO","name":"REEMBOLSO CONTRATUAL"},{"code":"SACQVIDA","name":"QUALIVIDA"},{"code":"SACREMB","name":"REEMBOLSO PROC MÉDICOS"},{"code":"SACRETEN","name":"RETENÇÃO"},{"code":"SACRPR","name":"CENTRO CLÍNICO"},{"code":"SACSUP","name":"SUPRIMENTOS"},{"code":"SACTEA","name":"TEA"},{"code":"SACTELE","name":"TELEMEDICINA"},{"code":"SACTI","name":"TI"},{"code":"SACVAREJ","name":"RELACIONAMENTO VAREJO"},{"code":"SACVEND","name":"VENDAS"}],sri_ra_imports:[],daily_operator_tasks:[]};
// Massa ampliada: exclusivamente fictícia, determinística por dia local.
const raPeople=[ra,...Array.from({length:11},(_,i)=>({id:'00000000-0000-4000-8000-'+String(101+i).padStart(12,'0'),full_name:'Colaborador '+String(i+2).padStart(2,'0')+' (fictício)',email:'reanalise'+(i+2)+'@teste.local',role:'operator_reanalise',operational_status:'Ativo',supervisor_id:supervisor.id}))];
tables.profiles.push(...raPeople.slice(1));tables.team_memberships.push(...raPeople.slice(1).map(p=>({user_id:p.id,team_id:t2.id})));
const demoDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const demoClock=Date.now(),dayZero=Date.parse(demoDay+'T00:00:00-03:00'),DAY=86400000,HOUR=3600000;
const iso=t=>new Date(t).toISOString();
const dailyVolumes=[78,92,84,105,45,38,97,110,121,70];
const originLogins=Array.from({length:18},(_,i)=>'SIGO.TESTE.'+String(i+1).padStart(2,'0'));
const demoAreas=['SACCRED','SACATEND','SACCSC','SACCAD','SACODONT','SACFINA','SACMEDP'];
tables.sri_ra_protocols=[];tables.sri_ra_events=[];
for(let d=0;d<dailyVolumes.length;d++){
 const base=dayZero-(dailyVolumes.length-1-d)*DAY;
 for(let n=0;n<dailyVolumes[d];n++){
  const i=tables.sri_ra_protocols.length,id=String(999100001+i),op=raPeople[(n*7+d*3+Math.floor(n/13))%raPeople.length];
  const planned=base+7*HOUR+(n*17%600)*60000;
  const opened=Math.min(planned,demoClock-60000-(n%45)*60000);
  const assigned=Math.min(opened+(5+n%35)*60000,demoClock);
  const closed=(n+d*3)%23===0,unassigned=!closed&&(n+d)%19===0;
  const assignedAt=!unassigned&&!closed?assigned:null;
  const plannedTreatment=assigned+(25+(n*31+d*7)%240)*60000;
  const treated=!closed&&!unassigned&&(n+d*2)%9!==0&&plannedTreatment<=demoClock&&(d<9||(n%4!==0));
  const outcome=treated?((n*5+d)%7<2?'Improcedente':'Procedente'):null;
  const closedAt=closed?Math.min(demoClock,opened+2*HOUR):null;
  const deadline=opened+(n%6===0?24:72)*HOUR;
  const row={protocol:id,source:{...source,'Nº do Registro':id,'Motivo':['REANÁLISE DE SAC','REANÁLISE DE SAC NDI','REANÁLISE DE SAC PPO'][n%3],'Status Fechamento':closed?'CONCLUÍDO':deadline<demoClock?'PENDENTE VENCIDO':'PENDENTE NO PRAZO','Data Conclusão':closed?iso(closedAt):'','Data Abertura':iso(opened),'Data Hora Abertura':iso(opened),'Data Limite Conclusão':iso(deadline),'Operadora':['HAPVIDA TESTE','NDI TESTE','PPO TESTE'][n%3],'Setor':'TESTE','Assunto':['Autorização','Agendamento','Cadastro','Financeiro'][n%4]},opened_at:iso(opened),deadline_at:iso(deadline),assigned_to:assignedAt?op.id:null,assigned_at:assignedAt?iso(assignedAt):null,treated_by:treated?op.id:null,treated_at:treated?iso(plannedTreatment):null,treated_age_seconds:treated?Math.floor((plannedTreatment-opened)/1000):null,origin_login:treated?originLogins[(n*3+d+Math.floor(n/7))%originLogins.length]:null,outcome,area_code:outcome==='Procedente'?demoAreas[(n+d)%demoAreas.length]:null,observation:outcome==='Improcedente'?'Justificativa fictícia para homologação':null,first_seen:iso(opened),last_seen:iso(demoClock)};
  if(outcome==='Improcedente'&&i%5!==0){row.reason_code=['04','13','06','22','15'][i%5];row.observation=row.reason_code==='22'?'Justificativa fictícia de OUTROS':null;}tables.sri_ra_protocols.push(row);
  if(assignedAt)tables.sri_ra_events.push({id:'demo-ra-assigned-'+i,protocol:id,actor:admin.id,at:iso(assignedAt),action:'assigned',detail:{to:op.id}});
  if(treated)tables.sri_ra_events.push({id:'demo-ra-treated-'+i,protocol:id,actor:op.id,at:iso(plannedTreatment),action:'treated',detail:{outcome,area:row.area_code}});
 }
}
for(let i=0;i<3;i++){const id='99999000'+(i+1);tables.sri_ra_protocols.push({protocol:id,source:{...source,'Nº do Registro':id,'Status Fechamento':'PENDENTE NO PRAZO','Data Conclusão':'','Operadora':'DEMONSTRAÇÃO','Assunto':'Teste de motivos de improcedência '+(i+1)},assigned_to:ra.id,assigned_at:now,opened_at:now,deadline_at:due,area_code:null,reason_code:null});}
const demoSessionKey='sri-demo-navigation-auth-v1';
let logged=false;try{const p=tables.profiles.find(x=>x.id===sessionStorage.getItem(demoSessionKey));if(p){user={id:p.id,email:p.email,user_metadata:{full_name:p.full_name}};logged=true;}}catch(e){}
const listeners=new Set(),failure=()=>({data:null,error:{message:'Ação indisponível na demonstração local. Nenhum dado foi gravado.'}}),ok=data=>({data,error:null});
const session=()=>logged?{user}:null,notify=event=>{for(const fn of listeners){try{fn(event,session())}catch(e){console.warn(e)}}};
// HML only: isolated real database and Auth, the other operation screens use local fixtures.
const histUrl='https://nabqhjslpvrykxswyfnn.supabase.co',histKey="sb_publishable_p8CvEjR-T6TBwFLitCIn_g_v6gk3UCS",histSessionKey='sri-rah-hml-auth-v2';
let historySession=null,refreshRequest=null;
try{historySession=JSON.parse(sessionStorage.getItem(histSessionKey)||'null')}catch(e){}
function historyToken(data){
 historySession=data;
 try{if(data)sessionStorage.setItem(histSessionKey,JSON.stringify(data));else sessionStorage.removeItem(histSessionKey)}catch(e){}
}
async function hmlRequest(path,body,token){
 try{
 const resp=await fetch(histUrl+path,{method:body===undefined?'GET':'POST',headers:{apikey:histKey,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(15000)});
 const raw=await resp.text();let data=null;try{data=raw?JSON.parse(raw):null}catch(e){throw Error('Resposta inválida da homologação. HTTP '+resp.status);}
 if(!resp.ok)return {data:null,error:{message:data?.message||data?.msg||data?.error_description||'Falha HTTP '+resp.status}};
 return {data,error:null};
 }catch(e){return {data:null,error:{message:'Falha de conexão ao banco de homologação. '+e.message}};}
}
async function ensureHistoryToken(){
 if(!historySession?.access_token)throw Error('Entre novamente com a conta de homologação.');
 if(historySession.expires_at>Math.floor(Date.now()/1000)+60)return historySession.access_token;
 if(!refreshRequest)refreshRequest=(async()=>{const r=await hmlRequest('/auth/v1/token?grant_type=refresh_token',{refresh_token:historySession.refresh_token});if(r.error){historyToken(null);throw Error('Sessão expirada. Entre novamente.');}historyToken({...r.data,expires_at:r.data.expires_at||Math.floor(Date.now()/1000)+r.data.expires_in});return historySession.access_token;})().finally(()=>refreshRequest=null);
 return refreshRequest;
}
// Operational Reanálise reads/writes use the real isolated HML database.
// Other modules remain synthetic. No connection to the production API.
const hmlRaTables=new Set(['sri_ra_protocols','sri_ra_areas','sri_ra_imports','sri_ra_events','sri_ra_extraction_snapshots']);
const hmlRaRpcs=new Set(['sri_ra_assign','sri_ra_candidates','sri_ra_import','sri_ra_import_hourly','sri_ra_treat','sri_ra_treat_v2','sri_ra_archive_history']);
function hmlRaQuery(table){
 const params=new URLSearchParams();let lo=null,hi=null;
 const b={
  select(cols='*'){params.set('select',cols);return b;},
  eq(k,v){if(table==='sri_ra_protocols'&&k==='portfolio_operator_id'&&v===user.id&&historySession?.user?.id)v=historySession.user.id;params.append(k,'eq.'+String(v));return b;},
  is(k,v){params.append(k,'is.'+String(v));return b;},
  in(k,vs){params.append(k,'in.('+vs.map(v=>String(v)).join(',')+')');return b;},
  gte(k,v){params.append(k,'gte.'+String(v));return b;},
  lte(k,v){params.append(k,'lte.'+String(v));return b;},
  lt(k,v){params.append(k,'lt.'+String(v));return b;},
  abortSignal(){return b;},
  order(k,o={}){const val=k+'.'+(o.ascending===false?'desc':'asc');params.set('order',params.has('order')?params.get('order')+','+val:val);return b;},
  range(start,end){lo=start;hi=end;return b;},
  limit(n){params.set('limit',String(n));return b;},
  async run(){if(lo!==null){params.set('offset',String(lo));params.set('limit',String(hi-lo+1));}return hmlRequest('/rest/v1/'+table+'?'+params.toString(),undefined,await ensureHistoryToken());},
  then(resolve,reject){return b.run().then(resolve,reject);},
  async single(){const r=await b.run();return r.error?r:r.data?.length===1?ok(r.data[0]):{data:null,error:{message:'Registro não encontrado na homologação.'}};}
 };
 return b;
}
const historicalClient={
 auth:{
  async signInWithPassword({email,password}){const r=await hmlRequest('/auth/v1/token?grant_type=password',{email,password});if(r.error)return r;historyToken({...r.data,expires_at:r.data.expires_at||Math.floor(Date.now()/1000)+r.data.expires_in});return ok({user:r.data.user});},
  async signOut(){const token=historySession?.access_token;historyToken(null);if(token)await hmlRequest('/auth/v1/logout',{},token);return ok(null);}
 },
 from(table){if(table!=='profiles')throw Error('Tabela fora da homologação histórica.');return {select(){return this},eq(_name,id){this.id=id;return this},async single(){const r=await hmlRequest('/rest/v1/profiles?select=role,operational_status&id=eq.'+encodeURIComponent(this.id),undefined,await ensureHistoryToken());if(r.error)return r;return r.data?.length===1?ok(r.data[0]):{data:null,error:{message:'Perfil de homologação não encontrado.'}};}};},
 async rpc(name,args){if(!['sri_rah_state','sri_rah_page','sri_rah_ingest','sri_rah_archive'].includes(name))throw Error('Operação fora da homologação histórica.');return hmlRequest('/rest/v1/rpc/'+name,args||{},await ensureHistoryToken());}
};
window.sriHistoricalHmlClient=async()=>{if(!/^(?:localhost|127\.0\.0\.1|sac-intelligence-.+-sac-retorno-intelligence\.vercel\.app)$/.test(location.hostname))throw Error('Ambiente exclusivo de homologação.');return historicalClient;};
const auth={async signInWithPassword({email,password}){
 try{
 const c=await window.sriHistoricalHmlClient();const response=await c.auth.signInWithPassword({email,password});if(response.error)return {data:{user:null,session:null},error:response.error};
 const result=await c.from('profiles').select('role,operational_status').eq('id',response.data.user.id).single();
 const p=tables.profiles.find(x=>x.role===result.data?.role);
 if(result.error||!p||result.data.operational_status==='Desligado'){await c.auth.signOut();return {data:null,error:{message:'Perfil de homologação sem autorização.'}};}
 user={id:p.id,email:response.data.user.email,user_metadata:{full_name:p.full_name}};logged=true;try{sessionStorage.setItem(demoSessionKey,user.id)}catch(e){}return ok({user,session:session()});
 }catch(e){return {data:null,error:{message:e.message||'Falha de conexão à homologação.'}}}
},async getUser(){return ok({user:logged?user:null})},async getSession(){return ok({session:session()})},async signOut(){try{const c=await window.sriHistoricalHmlClient();await c.auth.signOut();}catch(e){}logged=false;try{sessionStorage.removeItem(demoSessionKey)}catch(e){}notify('SIGNED_OUT');return ok(null)},async signUp(){return failure()},async updateUser(){return failure()},onAuthStateChange(fn){listeners.add(fn);return {data:{subscription:{unsubscribe:()=>listeners.delete(fn)}}}}};
// Synthetic, read-only fixtures for official report paths. Never use remote data.
const reportDay=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
const reportRef=Date.parse(reportDay+'T00:00:00Z')/86400000;
const reportRole=()=>logged&&['admin','manager','supervisor','assistant'].includes(tables.profiles.find(x=>x.id===user.id)?.role);
function reportGzip(value){
 const bytes=new TextEncoder().encode(JSON.stringify(value)),out=[31,139,8,0,0,0,0,0,0,255];let crc=0xffffffff;
 for(const byte of bytes){crc^=byte;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 for(let start=0;start<bytes.length;start+=65535){const block=bytes.slice(start,start+65535),n=block.length;out.push(start+n===bytes.length?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255,...block);}
 const tail=n=>{for(let j=0;j<4;j++)out.push((n>>>(j*8))&255);};tail((crc^0xffffffff)>>>0);tail(bytes.length);
 return btoa(String.fromCharCode(...out));
}
const reportRows=Array.from({length:5},(_,i)=>({id:String(991100001+i),status:'12',statusDesc:'AGENTE',agente:i===4?'EGRETAE':i===3?'WHATSSAC':'RETORNO',agenteOriginal:i===4?'EGRETAE':i===3?'WHATSSAC':'RETORNO',limite:reportRef+i-1,servico:reportRef-5,envio:reportRef-2,historico:i===0?'S':'N',ameaca:'N',reincidente:'N',assunto:'DEMONSTRAÇÃO',especialidade:'',area:i%2?'SACMEDP':'SACCRED',celLen:10,bko:'HAPVIDA',filial:'FILIAL FICTÍCIA'}));
const reportSnapshots=[0,1].map(i=>{
 const at=reportDay+'T'+(i?'14:00:00':'10:00:00')+'-03:00',rows=reportRows.slice(0,i?5:3),payload={schema:1,reference:reportRef,importedAt:at,savedAt:at,quality:{merged:rows.length,noJoin:0,duplicateSac:0,sacName:'SAC FICTICIO',ativoName:'ATIVO FICTICIO'},source:rows};
 return {id:'demo-report-snapshot-'+(i+1),team_id:null,operational_day:reportDay,shift_label:'Manhã',reference_serial:reportRef,created_at:at,protocol_count:rows.length,indicators:{protocolos_monitorados:i?4:3,sac_retorno:3,whatssac:i?1:0,backlog:1,sla_d6:1,vencem_hoje:1},payload_gzip:reportGzip(payload)};
});
const reportState={schema:1,assignments:{[reportRows[0].id]:{opId:'acct:'+ret.id},[reportRows[1].id]:{opId:'acct:'+ret.id}},roster:[{id:'acct:'+ret.id,name:ret.full_name,supervisor:'Supervisor fictício',active:true}],archivedRoster:[],events:[]};
const reportDistributions=reportSnapshots.map(x=>({snapshot_id:x.id,revision:1,state:reportState}));
const reportTasks=reportSnapshots.flatMap((x,j)=>reportRows.slice(0,2).map((row,i)=>({snapshot_id:x.id,id:90000+j*10+i,protocol_number:row.id,operator_user_id:ret.id,team_id:t1.id,distribution_revision:1,treatment_status:i?'SEM STATUS':'FILIAL',active:true,operational_day:reportDay,work_status:i?'awaiting':'completed_in_tool'})));
const reportAt=reportDay+'T14:30:00-03:00';
const reportEventRows=[
 {kind:'assignment',id:'demo-assign-1',cursor:'A:1',day:reportDay,at:reportAt,protocol:reportRows[0].id,operator:ret.full_name,operator_id:ret.id,team:t1.name,team_id:t1.id,sla:'D6',criticality:'Alto'},
 {kind:'treatment',id:'9001',cursor:'H:1',day:reportDay,at:reportAt,protocol:reportRows[0].id,operator:ret.full_name,operator_id:ret.id,team:t1.name,team_id:t1.id,status:'FILIAL'},
 {kind:'movement',id:'demo-move-1',cursor:'V:1',day:reportDay,at:reportAt,protocol:reportRows[0].id,operator:ret.full_name,operator_id:ret.id,team:t1.name,team_id:t1.id,action:'DAY_TASK_TREATMENT',previous:'SEM STATUS',status:'FILIAL'},
 {kind:'movement',id:'demo-move-2',cursor:'V:2',day:reportDay,at:reportAt,protocol:reportRows[1].id,operator:admin.full_name,assigned_operator:ret.full_name,team:t1.name,team_id:t1.id,action:'TASK_ASSIGNED'},
 {kind:'reconciliation',id:'demo-rec-1',cursor:'R:1',day:reportDay,at:reportAt,protocol:reportRows[0].id,team:t1.name,team_id:t1.id,event_kind:'status_changed',source_status:'10',decision:'valid',justification:'Justificativa fictícia'},
 ...reportSnapshots.map(x=>({kind:'import',id:x.id,cursor:'I:'+x.id,day:reportDay,at:x.created_at,protocol_count:x.protocol_count,indicators:x.indicators}))
];

function query(table,rpc=false,args={}){
 let rows=rpc?(reportRole()&&table==='sri_ra_candidates'?structuredClone(raPeople.map(p=>({id:p.id,user_id:p.id,full_name:p.full_name,operational_status:p.operational_status,team_id:t2.id,supervisor_name:supervisor.full_name}))):reportRole()&&table==='sri_p03_reporting_page'?structuredClone(reportEventRows.filter(x=>x.day>=args.p_from&&x.day<=args.p_to&&(!args.p_after||x.cursor>args.p_after)).sort((a,b)=>a.cursor.localeCompare(b.cursor))):reportRole()&&table==='sri_general_distribution_candidates'?[{user_id:ret.id,full_name:ret.full_name,operational_status:'Ativo',team_id:t1.id,supervisor_name:'Supervisor fictício'}]:[]):structuredClone(readTable(table)),single=false,maybe=false,write=false,head=false,signal=null,fullCount=null;
 const readRpcs=new Set(['sri_ra_candidates','sri_p03_reporting_page','sri_p03_goals','sri_general_distribution_candidates','sri_list_reconciliation','sri_list_status_compatibility','sri_my_reviews','sri_monitor_read','sri_p03_monitor_occurrences','sri_p03_incident_list','sri_p03_rpc_metrics','sri_p03_productivity','sri_p03_history_snapshots','sri_p03_history_tasks','sri_admin_history']);
 if(rpc&&!readRpcs.has(table))write=true;
 const api={select(_cols,opts){head=!!opts?.head;return api},eq(k,v){if(table==='daily_operator_tasks'&&k==='snapshot_id'&&reportRole()&&reportSnapshots.some(x=>x.id===v))rows=structuredClone(reportTasks);rows=rows.filter(x=>x[k]===v);return api},neq(k,v){rows=rows.filter(x=>x[k]!==v);return api},is(k,v){rows=rows.filter(x=>(x[k]??null)===v);return api},in(k,v){rows=rows.filter(x=>v.includes(x[k]));return api},gte(k,v){rows=rows.filter(x=>x[k]>=v);return api},gt(k,v){rows=rows.filter(x=>x[k]>v);return api},lt(k,v){rows=rows.filter(x=>x[k]<v);return api},lte(k,v){rows=rows.filter(x=>x[k]<=v);return api},order(k,o={}){rows.sort((a,b)=>String(a[k]??'').localeCompare(String(b[k]??''))*(o.ascending===false?-1:1));return api},range(a,b){rows=rows.slice(a,b+1);return api},limit(n){fullCount=rows.length;rows=rows.slice(0,n);return api},single(){single=true;return api},maybeSingle(){maybe=true;return api},abortSignal(s){signal=s;return api},filter(){return api},or(){return api},not(){return api},match(obj){for(const [k,v] of Object.entries(obj))api.eq(k,v);return api},insert(){write=true;return api},update(){write=true;return api},upsert(){write=true;return api},delete(){write=true;return api},then(resolve,reject){const result=!logged||write||signal?.aborted?failure():{data:head?null:single||maybe?rows[0]??null:rows,count:fullCount??rows.length,error:null};return Promise.resolve(result).then(resolve,reject)}};
 return api;
}
const cacheKey='sri_demo_ra_reasons_20261214';
function cache(){const raw=localStorage.getItem(cacheKey);return raw?JSON.parse(raw):{protocols:tables.sri_ra_protocols,imports:histImports,snapshots:histSnapshots};}
const returnKey='sri_demo_return_lots_v1';
function returnState(){const raw=localStorage.getItem(returnKey);return raw?JSON.parse(raw):{sequence:0,rows:[]};}
function localReturnLot(){
 const profile=tables.profiles.find(x=>x.id===user.id);
 if(!logged||!['admin','manager','supervisor','assistant'].includes(profile?.role))return failure();
 try{
  const current=returnState(),day=window.sriOperationalContext?.().day||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),seq=current.sequence+1,at=new Date().toISOString();
  const items=Array.from({length:3},(_,i)=>({id:crypto.randomUUID(),protocol_number:String(990000000+seq*10+i),operator_user_id:ret.id,team_id:t1.id,active:true,operational_day:day,shift_label:window.sriOperationalContext?.().shift||'Manhã',created_at:at,updated_at:at,criticality:['Crítico','Médio','Baixo'][i],due_situation:['VENCE HOJE','NO PRAZO','NO PRAZO'][i],sla_band:['D6','D2','D1'][i],channel:'SAC RETORNO',source_status:i===2?'CONCLUÍDO':'NOVA',work_status:i===2?'completed_in_tool':'pending',treatment_status:i===2?'LIGAÇÃO':'SEM STATUS',due_date:day,priority_reason:'Demonstração local',base_name:'BASE TESTE',area_name:'ÁREA TESTE',is_special:false}));
  localStorage.setItem(returnKey,JSON.stringify({sequence:seq,rows:[...current.rows,...items]}));return ok({sequence:seq,published:items.length,total:current.rows.length+items.length});
 }catch(e){return {data:null,error:{message:e.message}}}
}
function mountLocalReturnTest(){
 const p=tables.profiles.find(x=>x.id===user.id),root=document.getElementById('distribution');if(!logged||!root||!['admin','manager','supervisor','assistant'].includes(p?.role)){document.getElementById('sri-demo-return-test')?.remove();return;}
 if(root.querySelector('#sri-demo-return-test'))return;
 const panel=document.createElement('section');panel.id='sri-demo-return-test';panel.className='v20-panel';panel.innerHTML='<h3>Teste local · Recebimento de distribuições</h3><p class="v20-muted">Envia três protocolos fictícios por lote ao Operador Retorno (operador@teste.local). Use o mesmo endereço de homologação no navegador. Nenhum dado é publicado no banco.</p><button type="button" class="v20-button primary">Simular novo lote</button><p role="status" aria-live="polite"></p>';root.prepend(panel);
 panel.querySelector('button').onclick=()=>{const r=localReturnLot();panel.querySelector('[role=status]').textContent=r.error?r.error.message:'Lote '+r.data.sequence+' enviado: +'+r.data.published+' protocolos. Total simulado: '+r.data.total+'. Entre com operador@teste.local / 123 para conferir.';};
}
/* Extra simulated distribution panel disabled for navigation-only homologation. */

/* Fotografias cumulativas coerentes no tempo, sem soma de extrações. */
const histImports=[],histSnapshots=[];let prior=new Set();
const cutoffs=[];
for(let d=0;d<10;d++){
 const base=dayZero-(9-d)*DAY;
 for(const hour of (d>=6?[10,18]:[18])){const t=base+hour*HOUR;if(t<=demoClock)cutoffs.push(t);}
}
if(!cutoffs.length||cutoffs.at(-1)!==demoClock)cutoffs.push(demoClock);
for(const [idx,at] of cutoffs.entries()){
 const id=701+idx,eligible=tables.sri_ra_protocols.filter(r=>Date.parse(r.opened_at)<=at);
 const current=new Set(eligible.map(r=>r.protocol));
 const added=eligible.filter(r=>!prior.has(r.protocol)).length;
 histImports.push({id,actor:admin.id,imported_at:iso(at),source_name:'REANALISE_FICTICIA_'+id+'.xlsx',eligible_count:eligible.length,new_count:added,updated_count:eligible.length-added,conflict_count:0,snapshot_version:1,incomplete:false});
 for(const r of eligible){
  const assigned=!!r.assigned_at&&Date.parse(r.assigned_at)<=at,treated=!!r.treated_at&&Date.parse(r.treated_at)<=at,closed=!!r.source['Data Conclusão']&&Date.parse(r.source['Data Conclusão'])<=at;
  histSnapshots.push({import_id:id,protocol:r.protocol,opened_at:r.opened_at,deadline_at:r.deadline_at,assigned_to:assigned?r.assigned_to:null,assigned_at:assigned?r.assigned_at:null,treated_by:treated?r.treated_by:null,treated_at:treated?r.treated_at:null,treated_age_seconds:treated?r.treated_age_seconds:null,outcome:treated?r.outcome:null,area_code:treated?r.area_code:null,origin_login:treated?r.origin_login:null,source_status:closed?'CONCLUÍDO':Date.parse(r.deadline_at)<at?'PENDENTE VENCIDO':'PENDENTE NO PRAZO',source_closed_at:closed?r.source['Data Conclusão']:null,operadora:r.source.Operadora});
 }
 prior=current;
}
for(const r of tables.sri_ra_protocols)r.last_import_id=histImports.at(-1).id;
function readTable(t){if(t==='sri_ra_events'){const all=[...tables.sri_ra_events,...(cache().reasonEvents||[])];return tables.profiles.find(x=>x.id===user.id)?.role==='operator_reanalise'?all.filter(e=>readTable('sri_ra_protocols').some(r=>r.protocol===e.protocol)):all;}if(t==='sri_ra_imports')return reportRole()?cache().imports:[];if(t==='sri_ra_extraction_snapshots')return reportRole()?cache().snapshots:[];if(t==='daily_result_snapshots')return reportRole()?reportSnapshots:[];if(t==='daily_result_distributions')return reportRole()?reportDistributions:[];if(t==='daily_operator_treatments')return reportRole()?[{id:'9001',notes:'Observação fictícia'}]:[];if(t==='daily_operator_tasks'){const all=returnState().rows;const role=tables.profiles.find(x=>x.id===user.id)?.role;return role==='operator'?all.filter(x=>x.operator_user_id===user.id):['admin','manager','supervisor','assistant'].includes(role)?all:[];}if(t==='sri_ra_protocols'){const rows=cache().protocols;return tables.profiles.find(x=>x.id===user.id)?.role==='operator_reanalise'?rows.filter(x=>x.assigned_to===user.id):rows;}return tables[t]||[];}
// Exclusivo da homologação: permite repetir importações no mesmo horário.
function localHourly(args){
 if(!reportRole()||!['retorno','reanalise'].includes(args?.p_operation))return failure();
 if(args.p_action!=='status')return failure();
 const now=new Date(),next=new Date(Math.floor(now.getTime()/3600000)*3600000+3600000);
 return ok({enabled:false,available:true,busy:false,used:false,actor:user.id,role:tables.profiles.find(x=>x.id===user.id)?.role,slot:now.toISOString().slice(0,13),now:now.toISOString(),nextAt:next.toISOString(),requests:[]});
}
function localImport(args){
 try{
  if(!reportRole()||!window.sriHourly?.has('reanalise'))throw Error('Perfil sem autorização de importação local.');
  const rows=args?.p_rows;
  if(!Array.isArray(rows)||!rows.length||rows.length>10000)throw Error('Lote inválido (1 a 10000 protocolos).');
  const seen=new Set();
  for(const r of rows){if(!/^\d{1,40}$/.test(r.protocol)||r.source?.['Nº do Registro']!==r.protocol||!['REANÁLISE DE SAC','REANÁLISE DE SAC NDI','REANÁLISE DE SAC PPO'].includes(r.source?.Motivo)||!Number.isFinite(Date.parse(r.opened_at))||seen.has(r.protocol))throw Error('Protocolo, motivo, abertura ou duplicidade inválida.');seen.add(r.protocol);}
  const old=cache(),by=new Map(old.protocols.map(x=>[x.protocol,x])),stamp=new Date().toISOString(),id=Math.max(700,...old.imports.map(i=>Number(i.id)||0))+1;
  let added=0,updated=0;
  const photographs=[];
  for(const r of rows){
   const prev=by.get(r.protocol);
   if(prev)updated++;else added++;
   // Mantém os dados de origem e os campos de tratativa anteriores como o importador real.
   const next={...prev,protocol:r.protocol,source:r.source,opened_at:r.opened_at,deadline_at:r.deadline_at||null,first_seen:prev?.first_seen||stamp,last_seen:stamp,last_import_id:id,assigned_to:prev?.assigned_to||null};
   by.set(r.protocol,next);
   photographs.push({import_id:id,protocol:next.protocol,opened_at:next.opened_at,deadline_at:next.deadline_at,assigned_to:next.assigned_to,assigned_at:next.assigned_at||null,treated_by:next.treated_by||null,treated_at:next.treated_at||null,treated_age_seconds:next.treated_age_seconds??null,outcome:next.outcome||null,area_code:next.area_code||null,origin_login:next.origin_login||null,source_status:next.source['Status Fechamento']||'',source_closed_at:next.source['Data Conclusão']||'',operadora:next.source.Operadora||''});
  }
  const record={id,actor:user.id,imported_at:stamp,source_name:String(args.p_name||'').slice(0,255),eligible_count:rows.length,new_count:added,updated_count:updated,conflict_count:Math.max(0,Number(args.p_conflicts)||0),incomplete:!!args.p_incomplete,snapshot_version:1};
  const next={...old,protocols:[...by.values()],imports:[...old.imports,record],snapshots:[...old.snapshots,...photographs]};
  // Uma única gravação evita confirmar a extração sem a fotografia correspondente.
  localStorage.setItem(cacheKey,JSON.stringify(next));
  return ok({id,new:added,updated});
 }catch(e){return {data:null,error:{message:String(e?.message||e)}}}
}
// Remoção de registros históricos: nunca modifica protocolos nem a política por hora.
async function deleteOldRaImport(args){
 const p=tables.profiles.find(x=>x.id===user.id);
 if(!logged||!['admin','manager'].includes(p?.role))return {data:null,error:{message:'Exclusão de histórico exclusiva de Gestor ou Administrador.'}};
 if(!navigator.locks)return {data:null,error:{message:'Use navegador com suporte a Web Locks.'}};
 try{return await navigator.locks.request('sri_demo_hourly_v1_reanalise',{ifAvailable:true},lock=>{
  if(!lock)throw Error('Importação em andamento. Tente novamente.');
  if(!logged||user.id!==p.id)throw Error('Sessão alterada.');
  const old=cache(),sorted=[...old.imports].sort((a,b)=>Date.parse(a.imported_at)-Date.parse(b.imported_at));
  const target=sorted.find(x=>x.id===args?.p_id);
  if(!target||target.id===sorted.at(-1)?.id)throw Error('A extração mais recente deve ser preservada.');
  const next={...old,imports:old.imports.filter(x=>x.id!==target.id)};
  localStorage.setItem(cacheKey,JSON.stringify(next));return ok({removed:1});
 });}catch(e){return {data:null,error:{message:String(e.message||e)}};}
}
// Manifesto de teste: versão calculada apenas sobre dados fictícios autorizados.
async function localSyncManifest(args){
 const profile=tables.profiles.find(x=>x.id===user.id);
 if(!logged||!profile||args?.p_module!=='reanalise'||!['admin','manager','supervisor','assistant','operator_reanalise'].includes(profile.role))return failure();
 const manager=['admin','manager','supervisor','assistant'].includes(profile.role);
 const body=JSON.stringify([profile.id,profile.role,readTable('sri_ra_protocols'),readTable('sri_ra_areas'),manager?readTable('sri_ra_imports'):[]]);
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body));
 return ok(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join(''));
}
window.sriLocalDemoIdentity=()=>logged?tables.profiles.find(x=>x.id===user.id):null;

// Quadro Funcional — persistência exclusivamente local e sem dados de produção.
const qfCache='sri-demo-quadro-funcional-v1';
function qfHistory(){const v=JSON.parse(localStorage.getItem(qfCache)||'[]');const actual=Array.isArray(v)?v:[];const months=[...new Set(tables.sri_ra_protocols.filter(r=>r.treated_at).map(r=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit'}).format(new Date(r.treated_at))+'-01'))];const sample=months.filter(month=>!actual.some(r=>r.competencia===month)).map(month=>({id:'demo-qf-'+month,competencia:month,revisao:1,importado_em:now,importado_por:admin.id,total:18,registros:originLogins.map((login,i)=>({login_sigo:login,colaborador:'Atendente fictício '+(i+1),responsavel_direto:'Supervisor fictício '+(i%6+1),coordenador_operacoes:'Coordenação fictícia '+(i%4+1),gerente:'Gerência fictícia '+['A','B','C'][i%3]}))}));return [...actual,...sample];}
function qfRead(){
 let rows=reportRole()?qfHistory():[],orders=[];
 const api={select(){return api},eq(k,v){rows=rows.filter(r=>r[k]===v);return api},lte(k,v){rows=rows.filter(r=>r[k]<=v);return api},order(k,o){orders.push([k,o?.ascending!==false]);return api},limit(n){rows.sort((a,b)=>{for(const [k,asc] of orders){let d=typeof a[k]==='number'?a[k]-b[k]:String(a[k]).localeCompare(String(b[k]));if(d)return d*(asc?1:-1);}return 0;});rows=rows.slice(0,n);return api},then(resolve,reject){return Promise.resolve(reportRole()?ok(structuredClone(rows)):failure()).then(resolve,reject)}};
 return api;
}
async function qfImport(args){
 try{
  if(!reportRole())throw Error('Perfil sem autorização');
  const month=args?.p_competencia,rows=args?.p_registros;
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit'}).format(new Date());
  if(!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(month)||month>today+'-01')throw Error('Competência inválida');
  if(!Array.isArray(rows)||rows.length<1||rows.length>20000)throw Error('Lote inválido');
  const fields=['login_sigo','colaborador','responsavel_direto','coordenador_operacoes','gerente'],seen=new Set();
  for(const r of rows){if(!r||Object.keys(r).length!==5||fields.some(k=>!Object.hasOwn(r,k))||typeof r.login_sigo!=='string'||!r.login_sigo.trim()||r.login_sigo!==r.login_sigo.trim().toUpperCase()||r.login_sigo.length>200||typeof r.colaborador!=='string'||!r.colaborador.trim()||r.colaborador.length>500||fields.slice(2).some(k=>r[k]!==null&&(typeof r[k]!=='string'||r[k].length>500))||seen.has(r.login_sigo))throw Error('Registros inválidos ou duplicados');seen.add(r.login_sigo);}
  if(!navigator.locks)throw Error('Use navegador com Web Locks.');
  const actor=user.id;
  return await navigator.locks.request(qfCache,()=>{
   if(!reportRole()||user.id!==actor)throw Error('Sessão alterada');
   const old=qfHistory(),rev=Math.max(0,...old.filter(r=>r.competencia===month).map(r=>r.revisao));
   if(rev!==args.p_revisao_anterior)throw Error('Competência atualizada. Valide novamente.');
   const id=crypto.randomUUID(),record={id,competencia:month,revisao:rev+1,importado_em:new Date().toISOString(),importado_por:actor,total:rows.length,registros:rows};
   localStorage.setItem(qfCache,JSON.stringify([...old,record]));return ok(id);
  });
 }catch(e){return {data:null,error:{message:String(e.message||e)}};}
}

function localTreatV2(args){
 try{
  if(!logged||tables.profiles.find(p=>p.id===user.id)?.role!=='operator_reanalise')throw Error('Perfil não autorizado');
  const {p_protocol,p_login,p_outcome,p_area,p_reason,p_observation}=args;
  if(!String(p_login||'').trim()||String(p_login).trim().length>100||!['Procedente','Improcedente'].includes(p_outcome))throw Error('Informe login e resultado');
  const reasons=window.sriRaReasons;
  if(p_outcome==='Improcedente'){if(p_area!=null)throw Error('Área exclusiva de procedência');const error=reasons.validate(p_reason,p_observation);if(error)throw Error(error);}
  else if(!tables.sri_ra_areas.some(a=>a.code===p_area)||p_reason||p_observation)throw Error('Selecione uma área válida');
  const old=cache(),row=old.protocols.find(r=>r.protocol===p_protocol&&r.assigned_to===user.id&&!r.treated_at&&!/^CONCLU[IÍ]DO/i.test(r.source?.['Status Fechamento']||'')&&!r.source?.['Data Conclusão']);
  if(!row)throw Error('Registro indisponível ou já tratado');
  const stamp=new Date().toISOString(),reason=p_outcome==='Improcedente'?p_reason:null;
  Object.assign(row,{treated_by:user.id,treated_at:stamp,treated_age_seconds:Math.max(0,Math.floor((Date.parse(stamp)-Date.parse(row.opened_at))/1000)),origin_login:String(p_login).trim().toUpperCase(),outcome:p_outcome,area_code:p_outcome==='Procedente'?p_area:null,reason_code:reason,observation:reason==='22'?String(p_observation).trim():null});
  old.reasonEvents=[...(old.reasonEvents||[]),{id:crypto.randomUUID(),protocol:row.protocol,actor:user.id,at:stamp,action:'treated',detail:{outcome:p_outcome,area:row.area_code,reason_code:reason}}];
  localStorage.setItem(cacheKey,JSON.stringify(old));return ok(null);
 }catch(e){return {data:null,error:{message:String(e.message||e)}}}
}
const client={auth,from:t=>hmlRaTables.has(t)?hmlRaQuery(t):t==='sri_qf_imports'?qfRead():query(t),rpc:(name,args)=>hmlRaRpcs.has(name)?ensureHistoryToken().then(token=>hmlRequest('/rest/v1/rpc/'+name,args||{},token)):name==='sri_ra_treat_v2'?Promise.resolve(localTreatV2(args)):name==='sri_ra_archive_history'?deleteOldRaImport(args):name==='sri_qf_import'?qfImport(args):name==='sri_return_publication_state'?(reportRole()&&reportSnapshots.some(x=>x.id===args?.p_snapshot)?Promise.resolve(ok({revision:1,published_revision:1,confirmed:true,assigned:2,delivered:2})):Promise.resolve(failure())):name==='sri_demo_sync_manifest'?localSyncManifest(args):name==='sri_hourly_action'?Promise.resolve(localHourly(args)):name==='sri_ra_import_hourly'?Promise.resolve(localImport(args)):name==='sri_demo_ra_delete_history'?deleteOldRaImport(args):query(name,true,args),channel(){const c={on:()=>c,subscribe:()=>c,unsubscribe:()=>Promise.resolve('ok')};return c},removeChannel:()=>Promise.resolve('ok')};
window.sriLocalDemoClient=client;
window.supabase={createClient:()=>client};
})();