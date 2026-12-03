/* Visão Geral em abas: conserva todos os elementos e handlers existentes do SAC Retorno. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const labels={consolidado:'Visão Consolidada',retorno:'SAC Retorno',reanalise:'SAC Reanálise'};
let active='consolidado',initialized=false,observer=null;
const fmt=v=>new Intl.NumberFormat('pt-BR').format(Number(v)||0);
function activate(name,focus=false){
 if(!labels[name]||!initialized)return;
 const globalContext=window.sriGetOperationContext?.();const nav=$('sri-overview-tabs');if(nav)nav.hidden=!!globalContext;
 active=name;
 for(const [key]of Object.entries(labels)){
  const panel=$('sri-overview-pane-'+key),button=$('sri-overview-tab-'+key);
  if(panel){panel.hidden=key!==name;if(globalContext){panel.setAttribute('role','region');panel.removeAttribute('aria-labelledby');panel.setAttribute('aria-label',labels[key]);}else{panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','sri-overview-tab-'+key);}}
  if(button){button.classList.toggle('active',key===name);button.setAttribute('aria-selected',String(key===name));button.tabIndex=key===name?0:-1;}
 }
 if(focus)$('sri-overview-tab-'+name)?.focus();
 if(name==='retorno')requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
}
function metric(label){
 const cards=[...document.querySelectorAll('#kpis-primary .kpi-card,#kpis-secondary .kpi-card')];
 const found=cards.find(el=>el.querySelector('.kpi-lbl')?.textContent.trim()===label);
 return found?.querySelector('.kpi-value')?.dataset.target??null;
}
function updateRetorno(){
 const values=[['sri-overview-return-total','ATENDIMENTOS MONITORADOS'],['sri-overview-return-due','VENCENDO HOJE'],['sri-overview-return-back','BACKLOG SAC RETORNO'],['sri-overview-return-critical','FILA CRÍTICA']];
 for(const [id,key]of values){const val=metric(key),el=$(id);if(el)el.textContent=val===null?'—':fmt(val);}
}
function card(title,subtitle,ns,items,nav){
 return '<article class="sri-ov-activity card"><div class="sri-ov-activity-head"><div><span class="go-eyebrow">'+ns+'</span><h3>'+title+'</h3><p>'+subtitle+'</p></div></div>'+
 '<div class="sri-ov-metric-grid">'+items.map(([label,id])=>'<div class="sri-ov-metric"><span>'+label+'</span><strong id="'+id+'">—</strong></div>').join('')+'</div>'+
 '<button class="btn btn-primary sri-ov-open" type="button" data-sri-ov-open="'+nav+'">Explorar indicadores e gráficos</button></article>';
}
function init(){
 if(initialized||!$('overview'))return;
 const overview=$('overview');
 const head=document.createElement('header');head.className='sri-overview-top';head.innerHTML='<span class="go-eyebrow">SAC RETORNO INTELLIGENCE · PAINEL INTEGRADO</span><h2>Visão Geral</h2><p>Acompanhe as operações em painéis separados. Os indicadores de SAC Retorno e SAC Reanálise são apurados em bases independentes.</p>';
 const tabs=document.createElement('div');tabs.className='sri-overview-tabs';tabs.id='sri-overview-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Operações da visão geral');
 for(const [key,title]of Object.entries(labels)){
  const button=document.createElement('button');button.type='button';button.className='sri-overview-tab';button.id='sri-overview-tab-'+key;
  button.setAttribute('role','tab');button.setAttribute('aria-controls','sri-overview-pane-'+key);
  button.textContent=title;button.onclick=()=>{activate(key);window.sriSetOperationFromModule?.(key,'overview');};button.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const keys=Object.keys(labels);let next=e.key==='Home'?0:e.key==='End'?keys.length-1:(keys.indexOf(key)+(e.key==='ArrowRight'?1:-1)+keys.length)%keys.length;activate(keys[next],true);window.sriSetOperationFromModule?.(keys[next],'overview');};
  tabs.append(button);
 }
 const consolidated=document.createElement('section');consolidated.id='sri-overview-pane-consolidado';consolidated.className='sri-overview-pane';
 consolidated.setAttribute('role','tabpanel');consolidated.setAttribute('aria-labelledby','sri-overview-tab-consolidado');
 consolidated.innerHTML='<div class="sri-ov-lead"><h3>Panorama das operações</h3><p>Cada frente mantém seus próprios indicadores; não há soma automática de protocolos das duas bases.</p></div>'+
 '<div class="sri-ov-card-grid">'+
 card('SAC Retorno','Carteira SAC + ATIVO e WhatsSAC. Indicadores da referência e filtros do SAC Retorno.','OPERAÇÃO SAC RETORNO',[
 ['Atendimentos monitorados','sri-overview-return-total'],['Vencendo hoje','sri-overview-return-due'],['Backlog SAC Retorno','sri-overview-return-back'],['Fila crítica','sri-overview-return-critical']
 ],'retorno')+
 card('SAC Reanálise','Protocolos elegíveis, distribuição e tratativas da operação independente.','OPERAÇÃO SAC REANÁLISE',[
 ['Total de demandas','sri-overview-ra-total'],['Pendentes','sri-overview-ra-pending'],['Tratadas','sri-overview-ra-treated'],['Procedentes','sri-overview-ra-proc']
 ],'reanalise')+'</div>'+
 '<p class="sri-ov-disclaimer">Os números são atualizados conforme as bases disponíveis e o perfil autenticado. Não representam dados consolidados do SIGO em tempo real.</p>';
 const retorno=document.createElement('section');retorno.id='sri-overview-pane-retorno';retorno.className='sri-overview-pane';retorno.setAttribute('role','tabpanel');retorno.setAttribute('aria-labelledby','sri-overview-tab-retorno');
 const ra=document.createElement('section');ra.id='sri-overview-pane-reanalise';ra.className='sri-overview-pane';ra.setAttribute('role','tabpanel');ra.setAttribute('aria-labelledby','sri-overview-tab-reanalise');
 ra.innerHTML='<div class="sri-ov-lead"><h3>Painel SAC Reanálise</h3><p>Criticidade, procedência, operadoras e desempenho por horário, operador e login SIGO.</p></div><div id="sri-overview-ra-slot"></div>';
 // Move nodes, instead of cloning, preserving interactive bindings and existing IDs.
 while(overview.firstChild)retorno.append(overview.firstChild);
 overview.append(head,tabs,consolidated,retorno,ra);
 overview.addEventListener('click',e=>{const button=e.target.closest('[data-sri-ov-open]');if(button&&overview.contains(button)){activate(button.dataset.sriOvOpen);window.sriSetOperationFromModule?.(button.dataset.sriOvOpen,'overview');}});
 initialized=true;activate(window.sriGetOperationContext?.()||'consolidado');updateRetorno();
 const origin=$('kpis-primary');if(origin){observer=new MutationObserver(updateRetorno);observer.observe(origin,{subtree:true,childList:true,attributes:true,attributeFilter:['data-target']})}
 const extra=$('kpis-secondary');if(extra&&observer)observer.observe(extra,{subtree:true,childList:true,attributes:true,attributeFilter:['data-target']});
}
window.sriOverviewEnsureTabs=init;
window.sriOverviewSelectTab=activate;
window.sriOverviewSetReanaliseSummary=data=>{
 if(!initialized)init();
 for(const [id,key]of [['sri-overview-ra-total','total'],['sri-overview-ra-pending','pending'],['sri-overview-ra-treated','treated'],['sri-overview-ra-proc','proc']]){
  const el=$(id);if(el)el.textContent=data&&Number.isFinite(Number(data[key]))?fmt(data[key]):'—';
 }
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();