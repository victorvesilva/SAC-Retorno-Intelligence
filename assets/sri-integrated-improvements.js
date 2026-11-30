/* Pacote integrado — interface e mensagens; backend administrativo requer migração. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Tema claro obrigatório por enquanto; preferências anteriores preservadas.
function theme(){document.documentElement.dataset.sriTheme='light';$('sri-pack-theme-shortcut')?.remove();}
window.sriPackAppearance=function(root){if(!root||$('sri-pack-appearance'))return;root.insertAdjacentHTML('beforeend','<section class="v20-panel" id="sri-pack-appearance"><h3>Ajuda rápida</h3><p>Consulte Minha Carteira, filtre por prioridade, Base e Área e registre a tratativa. O SIGO permanece como sistema oficial.</p></section>');theme()};
function init(){theme()}
window.sriPackIdentity=async()=>theme();
window.sriPackLogout=()=>theme();
const replace=[
 [/Comunicação autenticada com o Supabase verificada\.?/gi,'Sistema conectado.'],
 [/Há alterações locais ainda não confirmadas no Supabase\.?/gi,'Existem alterações pendentes de salvamento.'],
 [/Não foi possível validar a comunicação com o Supabase\.?/gi,'Não foi possível conectar ao sistema.'],
 [/Entre na sua conta para validar a conexão com o Supabase\.?/gi,'Faça login para continuar.'],
 [/Supabase/gi,'sistema'],[/\bRPC\b/gi,'serviço'],[/\bUUID\b/gi,'identificador'],[/\bsnapshot\b/gi,'apuração'],[/\bIndexedDB\b/gi,'armazenamento local'],[/\bRLS\b/gi,'controle de acesso']
];
window.sriFriendly=function(message,kind){let raw=String(message||'');if(kind==='error'){if(/failed to fetch|networkerror|timeout|tempo esgotado|connection refused/i.test(raw))return 'Não foi possível conectar ao sistema. Verifique a conexão e tente novamente.';if(/violates|postgres|PGRST|syntax error|duplicate key|permission denied|row-level security|function .* does not exist|could not find the function/i.test(raw))return 'Não foi possível concluir a operação. Tente novamente ou procure o suporte.'}for(const [r,v] of replace)raw=raw.replace(r,v);return raw};
const seen=new Map();window.sriPackNotify=function(message,kind='success'){const raw=String(message||'');if(kind==='error')console.warn('[Diagnóstico SRI]',raw.replace(/https?:\/\/\S+/g,'[endereço oculto]'));const msg=window.sriFriendly(raw,kind);if(!msg)return;const now=Date.now(),k=kind+':'+msg;if((seen.get(k)||0)>now-5000)return;seen.set(k,now);for(const [a,t] of seen)if(t<now-60000)seen.delete(a);let root=$('sri-pack-toast');if(!root){root=document.createElement('div');root.id='sri-pack-toast';root.className='sri-pack-toast';document.body.append(root)}const item=document.createElement('article');item.dataset.kind=kind;item.setAttribute('role',kind==='error'?'alert':'status');const span=document.createElement('span');span.textContent=msg;const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Dispensar notificação');close.onclick=()=>item.remove();item.append(span,close);root.append(item);setTimeout(()=>item.remove(),4000);while(root.children.length>8){const old=root.querySelector('[data-kind=success],[data-kind=info]');if(!old)break;old.remove()}};
async function history(root,client,kind,id){
 root.innerHTML='<p>Carregando histórico...</p>';
 try{const {data,error}=await client.rpc('sri_admin_history',{p_kind:kind,p_id:id});if(error)throw Error(error.message);
 const labels={CATALOG_CREATE:'Criação',CATALOG_EDIT:'Edição',CATALOG_DISABLE:'Inativação',CATALOG_ENABLE:'Reativação',CATALOG_DELETE:'Exclusão',TEAM_READY:'Equipe criada ou reativada',TEAM_SHIFT_CONFIGURED:'Turno definido',USER_NAME_CHANGED:'Nome alterado',USER_TEAM_CONFIGURED:'Equipe e situação atualizadas',USER_ROLE_CHANGED:'Perfil alterado'};
 root.innerHTML='<h4>Histórico de alterações</h4>'+((data||[]).length?'<table class="v20-table"><thead><tr><th>Data e hora</th><th>Responsável</th><th>Alteração</th></tr></thead><tbody>'+data.map(x=>'<tr><td>'+esc(new Date(x.occurred_at).toLocaleString('pt-BR'))+'</td><td>'+esc(x.actor_name||'—')+'</td><td>'+esc(labels[x.action]||'Alteração administrativa')+'</td></tr>').join('')+'</tbody></table>':'<p>Nenhuma alteração registrada.</p>');
 }catch(e){root.textContent=window.sriFriendly(e.message,'error')}
}
window.sriPackAdmin=function(root,state,reload){
 if(!root||$('sri-pack-admin'))return;
 const area=document.createElement('details');area.id='sri-pack-admin';area.className='v20-panel sri-pack-admin';area.open=true;root.append(area);
 area.innerHTML=`<summary>Gestão de equipes</summary>
  <p class="v20-muted">Cadastre cada equipe com sua operação e seu turno. R1 e R2 são operações; Manhã, Tarde e Noite são turnos.</p>
  <div class="sri-pack-controls">
   <label class="v20-field">Operação<select id="sri-pack-operation-filter"><option value="all">Todas</option>${state.operations.map(o=>`<option value="${esc(o.id)}">${esc(o.name)}</option>`).join('')}</select></label>
   <label class="v20-field">Turno<select id="sri-pack-shift-filter"><option value="all">Todos</option><option>Manhã</option><option>Tarde</option><option>Noite</option></select></label>
   <label class="v20-field">Situação<select id="sri-pack-active"><option value="all">Todas</option><option value="active">Ativas</option><option value="inactive">Inativas</option></select></label>
   <button type="button" class="v20-button secondary" id="sri-pack-new">Nova equipe</button>
  </div><p id="sri-pack-admin-msg" role="status"></p><div id="sri-pack-admin-table" style="overflow-x:auto"></div><div id="sri-pack-admin-form"></div>`;
 const operationName=id=>state.operations.find(o=>o.id===id)?.name||'—';
 const msg=(message,kind)=>{const target=$('sri-pack-admin-msg');if(target)target.textContent=window.sriFriendly(message,kind);window.sriPackNotify(message,kind)};
 const draw=()=>{
  const status=$('sri-pack-active').value,operation=$('sri-pack-operation-filter').value,shift=$('sri-pack-shift-filter').value;
  const rows=state.teams.filter(t=>(status==='all'||(status==='active')===t.active)&&(operation==='all'||t.operation_id===operation)&&(shift==='all'||t.shift_label===shift));
  $('sri-pack-admin-table').innerHTML='<table class="v20-table"><thead><tr><th>Equipe</th><th>Operação</th><th>Turno</th><th>Situação</th><th>Ações</th></tr></thead><tbody>'+rows.map(t=>'<tr><td>'+esc(t.name)+'</td><td>'+esc(operationName(t.operation_id))+'</td><td>'+esc(t.shift_label||'A definir')+'</td><td>'+(t.active?'Ativa':'Inativa')+'</td><td><button type="button" class="v20-button secondary" data-act="edit" data-id="'+esc(t.id)+'">Editar</button><button type="button" class="v20-button secondary" data-act="'+(t.active?'disable':'enable')+'" data-id="'+esc(t.id)+'">'+(t.active?'Inativar':'Reativar')+'</button><button type="button" class="v20-button secondary" data-act="delete" data-id="'+esc(t.id)+'">Excluir</button><button type="button" class="v20-button secondary" data-act="history" data-id="'+esc(t.id)+'">Histórico</button></td></tr>').join('')+'</tbody></table>';
 };
 async function send(action,item){
  try{
   const creating=action==='create'||action==='edit';
   const args=creating?{p_action:action,p_id:item?.id||null,p_name:$('sri-pack-name').value,p_operation:$('sri-pack-operation').value,p_shift:$('sri-pack-shift').value}:{p_kind:'teams',p_action:action,p_id:item.id,p_name:null,p_operation:null};
   const {error}=await state.client.rpc(creating?'sri_manage_team_shift':'sri_manage_catalog',args);if(error)throw Error(error.message);
   window.sriPackNotify('Cadastro de equipe atualizado.','success');await reload();
  }catch(error){msg(error.message,'error')}
 }
 function edit(item){
  const operations=state.operations.filter(o=>o.active||o.id===item?.operation_id);
  $('sri-pack-admin-form').innerHTML='<form class="sri-pack-controls"><label class="v20-field">Operação<select id="sri-pack-operation" required><option value="">Selecione</option>'+operations.map(o=>'<option value="'+esc(o.id)+'" '+(o.id===item?.operation_id?'selected':'')+'>'+esc(o.name)+'</option>').join('')+'</select></label><label class="v20-field">Turno<select id="sri-pack-shift" required><option value="">Selecione</option>'+['Manhã','Tarde','Noite'].map(label=>'<option '+(label===item?.shift_label?'selected':'')+'>'+label+'</option>').join('')+'</select></label><label class="v20-field">Nome da equipe<input id="sri-pack-name" required maxlength="80" value="'+esc(item?.name||'')+'"></label><button class="v20-button" type="submit">Salvar equipe</button><button class="v20-button secondary" type="button" id="sri-pack-cancel">Cancelar</button></form>';
  $('sri-pack-cancel').onclick=()=>{$('sri-pack-admin-form').innerHTML=''};
  $('sri-pack-admin-form').querySelector('form').onsubmit=e=>{e.preventDefault();void send(item?'edit':'create',item)};
 }
 $('sri-pack-operation-filter').onchange=draw;$('sri-pack-shift-filter').onchange=draw;$('sri-pack-active').onchange=draw;
 $('sri-pack-new').onclick=()=>edit(null);
 $('sri-pack-admin-table').onclick=e=>{const button=e.target.closest('[data-act]');if(!button)return;const item=state.teams.find(t=>t.id===button.dataset.id);if(!item)return;const action=button.dataset.act;if(action==='edit')edit(item);else if(action==='history')void history($('sri-pack-admin-form'),state.client,'teams',item.id);else if(confirm((action==='delete'?'Excluir definitivamente':action==='disable'?'Inativar':'Reativar')+' '+item.name+'? O sistema verificará os vínculos e o histórico antes de concluir.'))void send(action,item)};
 draw();
};
window.sriPackEditName=function(root,state,u,reload){if(!root||$('sri-pack-edit-name'))return;const box=document.createElement('form');box.id='sri-pack-edit-name';box.className='sri-pack-controls';box.innerHTML='<label class="v20-field">Nome completo<input required maxlength="120" value="'+esc(u.full_name)+'"></label><button class="v20-button secondary" type="submit">Salvar nome</button>';root.append(box);const audit=document.createElement('div');const hb=document.createElement('button');hb.type='button';hb.className='v20-button secondary';hb.textContent='Histórico de alterações';hb.onclick=()=>history(audit,state.client,'profile',u.id);root.append(hb,audit);box.onsubmit=async e=>{e.preventDefault();try{const {error}=await state.client.rpc('sri_rename_user',{p_user:u.id,p_name:box.querySelector('input').value});if(error)throw Error(error.message);window.sriPackNotify('Nome atualizado.','success');await reload()}catch(err){window.sriPackNotify(err.message,'error')}}};
init();
})();
