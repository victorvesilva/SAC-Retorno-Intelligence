/* Compartilha a identidade visual sem recriar botões, filtros ou handlers. */
(()=>{'use strict';
const defs={
 overview:['OPERAÇÃO DIÁRIA','Gestão Operacional','Acompanhe a carteira, os prazos e os indicadores das operações.','activity'],
 distribution:['OPERAÇÃO DIÁRIA','Distribuição SAC Retorno','Organize a carteira, acompanhe os responsáveis e distribua demandas com segurança.','users'],
 'v20-reanalise':['OPERAÇÃO DIÁRIA',null,'Controle de protocolos, responsáveis, criticidade e tratativas.','users'],
 priorities:['OPERAÇÃO DIÁRIA','Central de Prioridades','Identifique e priorize demandas que exigem atenção operacional.','alert'],
 agents:['OPERAÇÃO DIÁRIA',null,'Consulte a distribuição da carteira por responsável e fila.','contact'],
 'v20-operator-view':['ACOMPANHAMENTO E RESULTADOS',null,'Carteira, produtividade e sinais de qualidade em uma única visão.','contact'],
 'v20-daily-performance':['ACOMPANHAMENTO E RESULTADOS',null,'Acompanhe o desempenho por data, equipe e operador.','activity'],
 'v20-closure':['ACOMPANHAMENTO E RESULTADOS',null,'Consulte e acompanhe o fechamento operacional por período.','check'],
 intelligence:['ACOMPANHAMENTO E RESULTADOS',null,'Compare indicadores e acompanhe a evolução das operações.','trend'],
 reports:['ACOMPANHAMENTO E RESULTADOS',null,'Consulte resultados por período e gere relatórios independentes.','file'],
 import:['DADOS E QUALIDADE','Importar Bases','Importe, confira e acompanhe as atualizações de cada operação.','upload'],
 details:['DADOS E QUALIDADE',null,'Consulte protocolos, valide regras e acompanhe a consistência das importações.','shield'],
 'v20-alerts':['DADOS E QUALIDADE',null,'Confira as divergências e os alertas de qualidade.','shield'],
 'v20-pending':['OPERAÇÃO DIÁRIA',null,'Acompanhe pendências e solicitações de apoio operacional.','alert'],
 'v20-settings':['ADMINISTRAÇÃO',null,'Gerencie usuários, equipes, metas e parâmetros disponíveis ao seu perfil.','settings'],
 'v20-account':['CONTA',null,'Consulte seus dados e preferências de acesso.','user'],
 'v20-catalog':['ACOMPANHAMENTO E RESULTADOS',null,'Consulte e exporte os registros autorizados.','file'],
 'v20-mine':['ÁREA DO OPERADOR',null,'Consulte seus protocolos, registre tratativas e acompanhe suas pendências.','contact'],
 'v20-mine-history':['ÁREA DO OPERADOR',null,'Consulte suas tratativas e movimentações anteriores.','file'],
 'v20-operator-pending':['ÁREA DO OPERADOR',null,'Acompanhe os protocolos pendentes de períodos anteriores.','alert']
};
const paths={reportChart:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M8 18v-4m4 4v-7m4 7v-5"/>',activity:'<path d="M3 12h4l3-7 4 14 3-7h4"/>',users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3a4 4 0 0 1 0 8m6 10v-2a4 4 0 0 0-3-4"/><circle cx="9" cy="7" r="4"/>',alert:'<path d="M10.3 3.9 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9v4m0 4h.01"/>',contact:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M5.5 16a3.5 3.5 0 0 1 7 0M15 9h3m-3 4h3"/>',check:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7 12 3 3 7-7"/>',trend:'<path d="m3 17 6-6 4 4 8-8m-6 0h6v6"/>',file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M8 13h8m-8 4h8"/>',upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5"/>',shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/><circle cx="12" cy="12" r="8"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 22v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>'};
function make(tag,cls,text){const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e;}
function apply(root){
 let id=root.id;if(id==='v20-mine'){const mode=document.body.dataset.sriOperatorView;if(mode==='history')id='v20-mine-history';else if(mode==='pending')id='v20-operator-pending';}
 const d=id==='reports'&&root.classList.contains('sri-reports-v2')?['SAC RETORNO INTELLIGENCE',null,'Informações estratégicas para a gestão da operação.','reportChart']:defs[id];if(!d)return;
 let header=root.querySelector(':scope > .sri-overview-top,:scope > .vop-head,:scope > .sri-module-header:not(.sri-clarity-legacy-header),:scope > .section-heading,:scope > .v20-between:not(.sri-clarity-legacy-header)');
 if(!header){
  const title=root.querySelector(':scope > h2');if(!title)return;
  header=make('div','sri-module-header');const old=title.previousElementSibling;const desc=title.nextElementSibling;title.before(header);if(old?.classList.contains('eyebrow'))header.append(old);header.append(title);if(desc?.tagName==='P')header.append(desc);
 }
 const title=header.querySelector('h2,h3');if(!title)return;
 if(!header.classList.contains('sri-standard-header')){
  header.classList.add('sri-standard-header');
  let intro=header.querySelector(':scope > .vop-head-intro');let icon=header.querySelector(':scope > .vop-head-icon');
  if(!intro){
   intro=make('div','sri-standard-intro');
   let titleNode=title.closest('.sri-menu-help-heading')||title;
   const description=header.querySelector('p');
   intro.append(titleNode);if(description)intro.append(description);
   header.prepend(intro);
  }
  intro.classList.add('sri-standard-intro');
  for(const old of header.querySelectorAll('.eyebrow,.go-eyebrow,.v501-feature-kicker,.v501-feature-icon'))old.classList.add('sri-standard-old');
  if(!icon){icon=make('span','sri-standard-icon');icon.setAttribute('aria-hidden','true');header.prepend(icon);}
  icon.classList.add('sri-standard-icon');
  const cat=make('div','sri-standard-category',d[0]);intro.prepend(cat);
  for(const child of [...header.children])if(child!==intro&&child!==icon&&!child.textContent.trim()&&!child.querySelector('button,input,select,a,svg,[role=button]'))child.classList.add('sri-standard-old');
 }
 const intro=header.querySelector(':scope > .sri-standard-intro'),icon=header.querySelector(':scope > .sri-standard-icon'),cat=intro?.querySelector('.sri-standard-category');
 if(!intro||!icon||!cat)return;
 if(cat.textContent!==d[0])cat.textContent=d[0];
 if(icon.dataset.sriIcon!==d[3]){icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[d[3]]+'</svg>';icon.dataset.sriIcon=d[3];}
 if(d[1]&&title.textContent!==d[1])title.textContent=d[1];
 if(!intro.querySelector('p'))intro.append(make('p','sri-standard-description',d[2]));
 const description=intro.querySelector('p');if((['overview','intelligence','v20-catalog','v20-alerts'].includes(id)||id==='reports'&&root.classList.contains('sri-reports-v2'))&&description.textContent!==d[2])description.textContent=d[2];
 for(const child of [...header.children])if(child!==intro&&child!==icon&&child.tagName==='DIV'&&!child.querySelector('button,input,select,a,[role=button]')&&[...child.children].every(x=>x.classList.contains('sri-standard-old'))&&!Array.from(child.childNodes).some(x=>x.nodeType===3&&x.textContent.trim())&&!child.classList.contains('sri-standard-old'))child.classList.add('sri-standard-old');
 if(root.firstElementChild!==header)root.prepend(header);
}
let scheduled=false;
function update(){scheduled=false;const root=document.querySelector('.tab-content.active');if(root)apply(root);}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(update);}}
function init(){const main=document.querySelector('.main');if(!main)return;new MutationObserver(schedule).observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['data-sri-operator-view','data-v20-role']});schedule();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
