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
// Dados 100% sintéticos para exercitar todos os relatórios da Reanálise.
const demoRaAt=new Date().toISOString(),demoRaOpened=new Date(Date.now()-2*3600000).toISOString();
for(const [i,outcome] of ['Procedente','Improcedente',null].entries()){
 const id=String(999000002+i),treated=!!outcome,external=i===2;
 tables.sri_ra_protocols.push({protocol:id,source:{...source,'Nº do Registro':id,'Status Fechamento':external?'CONCLUÍDO':'PENDENTE NO PRAZO','Data Conclusão':external?demoRaAt:'','Data Hora Abertura':demoRaOpened},assigned_to:ra.id,assigned_at:demoRaOpened,opened_at:demoRaOpened,deadline_at:due,treated_by:treated?ra.id:null,treated_at:treated?demoRaAt:null,treated_age_seconds:treated?7200:null,origin_login:treated?'LOGIN.TESTE':null,outcome,area_code:outcome==='Procedente'?'SACCRED':null,observation:outcome==='Improcedente'?'Justificativa fictícia para homologação':null});
 tables.sri_ra_events.push({id:'demo-ra-event-'+i,protocol:id,actor:admin.id,at:demoRaAt,action:i===1?'reassigned':'assigned',detail:{from:i===1?admin.id:null,to:ra.id}});
}
const demoSessionKey='sri-demo-navigation-auth-v1';
let logged=false;try{const p=tables.profiles.find(x=>x.id===sessionStorage.getItem(demoSessionKey));if(p){user={id:p.id,email:p.email,user_metadata:{full_name:p.full_name}};logged=true;}}catch(e){}
const listeners=new Set(),failure=()=>({data:null,error:{message:'Ação indisponível na demonstração local. Nenhum dado foi gravado.'}}),ok=data=>({data,error:null});
const session=()=>logged?{user}:null,notify=event=>{for(const fn of listeners){try{fn(event,session())}catch(e){console.warn(e)}}};
const auth={async signInWithPassword({email,password}){const p=tables.profiles.find(x=>x.email===String(email).toLowerCase().trim());if(!p||password!=='123')return {data:{user:null,session:null},error:{message:'Invalid login credentials'}};user={id:p.id,email:p.email,user_metadata:{full_name:p.full_name}};logged=true;try{sessionStorage.setItem(demoSessionKey,user.id)}catch(e){}return ok({user,session:session()});},async getUser(){return ok({user:logged?user:null})},async getSession(){return ok({session:session()})},async signOut(){logged=false;try{sessionStorage.removeItem(demoSessionKey)}catch(e){}notify('SIGNED_OUT');return ok(null)},async signUp(){return failure()},async updateUser(){return failure()},onAuthStateChange(fn){listeners.add(fn);return {data:{subscription:{unsubscribe:()=>listeners.delete(fn)}}}}};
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
 let rows=rpc?(reportRole()&&table==='sri_p03_reporting_page'?structuredClone(reportEventRows.filter(x=>x.day>=args.p_from&&x.day<=args.p_to&&(!args.p_after||x.cursor>args.p_after)).sort((a,b)=>a.cursor.localeCompare(b.cursor))):reportRole()&&table==='sri_general_distribution_candidates'?[{user_id:ret.id,full_name:ret.full_name,operational_status:'Ativo',team_id:t1.id,supervisor_name:'Supervisor fictício'}]:[]):structuredClone(readTable(table)),single=false,maybe=false,write=false,head=false,signal=null,fullCount=null;
 const readRpcs=new Set(['sri_ra_candidates','sri_p03_reporting_page','sri_p03_goals','sri_general_distribution_candidates','sri_list_reconciliation','sri_list_status_compatibility','sri_my_reviews','sri_monitor_read','sri_p03_monitor_occurrences','sri_p03_incident_list','sri_p03_rpc_metrics','sri_p03_productivity','sri_p03_history_snapshots','sri_p03_history_tasks','sri_admin_history']);
 if(rpc&&!readRpcs.has(table))write=true;
 const api={select(_cols,opts){head=!!opts?.head;return api},eq(k,v){if(table==='daily_operator_tasks'&&k==='snapshot_id'&&reportRole()&&reportSnapshots.some(x=>x.id===v))rows=structuredClone(reportTasks);rows=rows.filter(x=>x[k]===v);return api},neq(k,v){rows=rows.filter(x=>x[k]!==v);return api},is(k,v){rows=rows.filter(x=>(x[k]??null)===v);return api},in(k,v){rows=rows.filter(x=>v.includes(x[k]));return api},gte(k,v){rows=rows.filter(x=>x[k]>=v);return api},gt(k,v){rows=rows.filter(x=>x[k]>v);return api},lt(k,v){rows=rows.filter(x=>x[k]<v);return api},lte(k,v){rows=rows.filter(x=>x[k]<=v);return api},order(k,o={}){rows.sort((a,b)=>String(a[k]??'').localeCompare(String(b[k]??''))*(o.ascending===false?-1:1));return api},range(a,b){rows=rows.slice(a,b+1);return api},limit(n){fullCount=rows.length;rows=rows.slice(0,n);return api},single(){single=true;return api},maybeSingle(){maybe=true;return api},abortSignal(s){signal=s;return api},filter(){return api},or(){return api},not(){return api},match(obj){for(const [k,v] of Object.entries(obj))api.eq(k,v);return api},insert(){write=true;return api},update(){write=true;return api},upsert(){write=true;return api},delete(){write=true;return api},then(resolve,reject){const result=!logged||write||signal?.aborted?failure():{data:head?null:single||maybe?rows[0]??null:rows,count:fullCount??rows.length,error:null};return Promise.resolve(result).then(resolve,reject)}};
 return api;
}
const cacheKey='sri_demo_ra_history_v2';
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

/* Fotografia sintética, independente dos dados reais. */
const histDay=(offset,hour)=>{const d=new Date();d.setUTCDate(d.getUTCDate()+offset);d.setUTCHours(hour+3,0,0,0);return d.toISOString()};
const histImports=[
 {id:701,imported_at:histDay(-2,7),source_name:'LEGADO_FICTICIO.xlsx',eligible_count:100,new_count:100,updated_count:0,incomplete:false},
 {id:702,imported_at:histDay(-1,6),source_name:'FOTO_FICTICIA_06.xlsx',eligible_count:4,new_count:4,updated_count:0,snapshot_version:1,incomplete:false},
 {id:703,imported_at:histDay(-1,15),source_name:'FOTO_FICTICIA_15.xlsx',eligible_count:5,new_count:1,updated_count:4,snapshot_version:1,incomplete:false},
 {id:704,imported_at:histDay(0,6),source_name:'FOTO_FICTICIA_HOJE.xlsx',eligible_count:3,new_count:1,updated_count:2,snapshot_version:1,incomplete:false}
];
const histSnapshots=histImports.filter(i=>i.snapshot_version).flatMap(i=>Array.from({length:i.eligible_count},(_,n)=>{
 const at=Date.parse(i.imported_at),treated=n===0||(i.id===703&&n===1),assigned=n<3;
 return {import_id:i.id,protocol:String(990800000+n+(i.id===704&&n===2?10:0)),opened_at:new Date(at-4*3600000).toISOString(),deadline_at:new Date(at+(n===2?-1:24)*3600000).toISOString(),assigned_to:assigned?ra.id:null,assigned_at:assigned?new Date(at-3*3600000).toISOString():null,treated_by:treated?ra.id:null,treated_at:treated?new Date(at-3600000).toISOString():null,treated_age_seconds:treated?10800:null,outcome:treated?(n===1?'Improcedente':'Procedente'):null,area_code:treated?'SACCRED':null,origin_login:treated?'LOGIN.FICTICIO':null,source_status:n===4?'CONCLUÍDO':'ABERTO',source_closed_at:n===4?i.imported_at:null,operadora:'DEMONSTRAÇÃO'};
}));
function readTable(t){if(t==='sri_ra_imports')return reportRole()?cache().imports:[];if(t==='sri_ra_extraction_snapshots')return reportRole()?cache().snapshots:[];if(t==='daily_result_snapshots')return reportRole()?reportSnapshots:[];if(t==='daily_result_distributions')return reportRole()?reportDistributions:[];if(t==='daily_operator_treatments')return reportRole()?[{id:'9001',notes:'Observação fictícia'}]:[];if(t==='daily_operator_tasks'){const all=returnState().rows;const role=tables.profiles.find(x=>x.id===user.id)?.role;return role==='operator'?all.filter(x=>x.operator_user_id===user.id):['admin','manager','supervisor','assistant'].includes(role)?all:[];}if(t==='sri_ra_protocols'){const rows=cache().protocols;return tables.profiles.find(x=>x.id===user.id)?.role==='operator_reanalise'?rows.filter(x=>x.assigned_to===user.id):rows;}return tables[t]||[];}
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
  const next={protocols:[...by.values()],imports:[...old.imports,record],snapshots:[...old.snapshots,...photographs]};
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
const client={auth,from:t=>query(t),rpc:(name,args)=>name==='sri_return_publication_state'?(reportRole()&&reportSnapshots.some(x=>x.id===args?.p_snapshot)?Promise.resolve(ok({revision:1,published_revision:1,confirmed:true,assigned:2,delivered:2})):Promise.resolve(failure())):name==='sri_demo_sync_manifest'?localSyncManifest(args):name==='sri_hourly_action'?Promise.resolve(localHourly(args)):name==='sri_ra_import_hourly'?Promise.resolve(localImport(args)):name==='sri_demo_ra_delete_history'?deleteOldRaImport(args):query(name,true,args),channel(){const c={on:()=>c,subscribe:()=>c,unsubscribe:()=>Promise.resolve('ok')};return c},removeChannel:()=>Promise.resolve('ok')};
window.sriLocalDemoClient=client;
window.supabase={createClient:()=>client};
})();