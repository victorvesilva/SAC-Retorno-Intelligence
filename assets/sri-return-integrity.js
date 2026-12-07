/* SAC Retorno: confirmação de publicação e recuperação de transporte. */
(function(root){'use strict';
function transient(e){const code=String(e?.code||''),status=Number(e?.status||e?.statusCode||0);return ['408','429','502','503','504','08000','08001','08003','08006','57P01'].includes(code)||[408,429,502,503,504].includes(status)||(!code&&/failed to fetch|networkerror|network request failed|load failed|timeout|fetch failed/i.test(String(e?.message||'')));}
async function commit(client,args,{current=()=>true,wait=ms=>new Promise(r=>setTimeout(r,ms)),notify=()=>{}}={}){
 for(let attempt=0;attempt<3;attempt++){
  if(!current())throw Error('Sessão ou apuração alterada. Operação cancelada.');
  let response;try{response=await client.rpc('sri_return_commit_distribution',args);}catch(e){response={error:e};}
  if(!current())throw Error('Sessão ou apuração alterada. Consulte o estado antes de repetir.');
  if(!response?.error){const d=response?.data;if(!d||d.confirmed!==true||!Number.isSafeInteger(Number(d.revision))||Number(d.revision)<1||Number(d.unlinked||0)!==0)throw Error('Banco não confirmou a publicação integral. Consulte a conciliação.');return d;}
  const e=response.error;if(attempt===2||!transient(e))throw Error(String(e.message||'Falha sem confirmação do banco.'));notify(attempt+1);await wait([800,2000][attempt]);
 }
}
function format(s){if(!s)return 'Publicação ainda não conferida.';return (s.confirmed?'Publicação confirmada':'Publicação não confirmada')+' · revisão '+(s.revision??'—')+' / publicada '+(s.published_revision??'—')+' · '+(s.assigned||0)+' atribuídos · '+(s.delivered||0)+' na carteira ativa · '+(s.historical_completed||0)+' encerrados anteriormente · '+(s.carried||0)+' pendências transportadas'+(s.confirmed?'':' · '+(s.missing||0)+' sem tarefa · '+(s.wrong_owner||0)+' responsável divergente · '+(s.inactive||0)+' inativos · '+(s.outdated||0)+' revisão divergente')+(s.closed?' · Dia encerrado; somente consulta.':'');}
function model(assignment,tasks,revision,publishedRevision){let delivered=0,historical_completed=0,missing=0,wrong_owner=0,inactive=0,outdated=0;for(const [id,owner] of Object.entries(assignment)){const t=tasks.find(x=>x.protocol===id);if(!t){missing++;continue;}if(t.owner!==owner)wrong_owner++;if(t.revision!==revision)outdated++;const historical=!t.active&&t.work_status==='completed_in_tool'&&t.completed_day&&t.completed_day<t.day;if(!t.active&&!historical)inactive++;if(t.owner===owner&&t.revision===revision){if(t.active)delivered++;else if(historical)historical_completed++;}}const assigned=Object.keys(assignment).length,carried=tasks.filter(t=>t.active&&!Object.hasOwn(assignment,t.protocol)).length;return {revision,published_revision:publishedRevision,assigned,delivered,historical_completed,missing,wrong_owner,inactive,outdated,carried,confirmed:publishedRevision===revision&&assigned===delivered+historical_completed&&!missing&&!wrong_owner&&!inactive&&!outdated};}
root.sriReturnIntegrity={transient,commit,format,model};
})(typeof window==='undefined'?globalThis:window);
