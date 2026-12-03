(()=>{
'use strict';
const $=id=>document.getElementById(id);
const svg=(p)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const bell=svg('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>');
const home=svg('<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>');
const menu=svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>');
function init(){
 const app=document.querySelector('.v5-app'),top=app?.querySelector('.topbar'),identity=top?.querySelector('.v5-top-identity'),right=top?.querySelector('.top-right'),main=app?.querySelector('.main');if(!main||!identity||!right)return;
 const brand=document.createElement('div');brand.id='sri-clean-brand';brand.innerHTML='<img src="/assets/hapvida-logo.svg" alt="Hapvida">';identity.prepend(brand);
 const toggle=document.createElement('button');toggle.type='button';toggle.id='sri-clean-menu';toggle.innerHTML=menu;toggle.onclick=()=>$('v5-menu-toggle')?.click();brand.after(toggle);
 const crumb=document.createElement('nav');crumb.id='sri-clean-crumb';crumb.setAttribute('aria-label','Caminho de navegação');crumb.innerHTML='<button type="button" id="sri-crumb-home" aria-label="Ir à página inicial">'+home+'</button><span aria-hidden="true">/</span><span class="sri-crumb-product">SAC Retorno Intelligence</span><span class="sri-crumb-product" aria-hidden="true">/</span><strong id="sri-clean-current" aria-current="page"></strong>';top.after(crumb);
 $('sri-crumb-home').onclick=()=>{const first=[...document.querySelectorAll('.v5-nav-panel .v20-nav-entry')].find(b=>b.getBoundingClientRect().height>0&&!b.disabled);if(first)first.click();else document.querySelector('[data-v20-go="overview"],[data-tab="overview"]')?.click();};
 const updates=document.createElement('details');updates.id='sri-clean-updates';updates.innerHTML='<summary aria-label="Central de atualizações" title="Central de atualizações">'+bell+'</summary><div class="sri-clean-panel"><strong>Central de atualizações</strong><small>Últimas importações registradas · horário de Brasília</small><small class="sri-clean-empty">Nenhuma atualização registrada.</small></div>';
 const ticker=$('sri-import-ticker');if(ticker)updates.querySelector('.sri-clean-empty').before(ticker);right.insertBefore(updates,$('sri-system-status')?.nextSibling||null);
 const close=()=>{updates.open=false;};
 document.addEventListener('click',e=>{if(updates.open&&!updates.contains(e.target))close()});
 updates.addEventListener('keydown',e=>{if(e.key==='Escape'){close();updates.querySelector('summary').focus()}});
 let queued=false;function refresh(){queued=false;const active=main.querySelector('.tab-content.active'),name=active?.querySelector(':scope>.sri-standard-header h2,:scope>.sri-standard-header h3')?.textContent?.trim()||$('v5-active-context')?.textContent?.split(' · ')[0]||'Gestão Operacional';if($('sri-clean-current').textContent!==name)$('sri-clean-current').textContent=name;
 const back=$('sri-p03-back');if(back&&back.parentElement!==crumb)crumb.append(back);
 const expanded=!app.classList.contains('v5-collapsed');toggle.setAttribute('aria-expanded',String(expanded));toggle.setAttribute('aria-label',expanded?'Recolher menu':'Expandir menu');toggle.title=toggle.getAttribute('aria-label');
 const profile=$('v20-user-name'),pb=$('v20-account-toggle');if(pb&&profile){pb.title=profile.textContent;pb.setAttribute('aria-label','Menu de perfil: '+profile.textContent);}
 if(document.body.classList.contains('v20-not-logged'))close();
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(refresh)}}
 new MutationObserver(schedule).observe(main,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});new MutationObserver(schedule).observe(app,{attributes:true,attributeFilter:['class']});new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class','data-v20-role']});schedule();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();