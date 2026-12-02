/* SRI 2.0: navegação móvel acessível para todos os perfis autorizados. */
(function(){
  'use strict';
  function init(){
    const app=document.querySelector('.app.v5-app');
    const sidebar=app?.querySelector('.sidebar');
    if(!app||!sidebar||document.getElementById('sri-mobile-toggle'))return;
    const toggle=document.createElement('button');
    toggle.type='button';toggle.id='sri-mobile-toggle';toggle.textContent='☰';
    toggle.setAttribute('aria-label','Abrir menu de navegação');
    toggle.setAttribute('aria-controls','sri-mobile-sidebar');
    toggle.setAttribute('aria-expanded','false');
    sidebar.id='sri-mobile-sidebar';
    const backdrop=document.createElement('div');backdrop.id='sri-mobile-backdrop';
    backdrop.setAttribute('aria-hidden','true');
    document.body.append(backdrop,toggle);
    const mobile=window.matchMedia('(max-width:760px)');
    let lastFocus=null;
    function isOpen(){return document.body.classList.contains('sri-mobile-nav-open')}
    function setOpen(open){
      const should=Boolean(open&&mobile.matches&&!document.body.classList.contains('v20-not-logged'));
      if(should&&!isOpen())lastFocus=document.activeElement;
      document.body.classList.toggle('sri-mobile-nav-open',should);
      toggle.textContent=should?'×':'☰';
      toggle.setAttribute('aria-label',should?'Fechar menu de navegação':'Abrir menu de navegação');
      toggle.setAttribute('aria-expanded',String(should));
      sidebar.inert=mobile.matches&&!should;
      if(should){const first=sidebar.querySelector('.v20-nav-group-title, .v20-nav-entry, .nav-link, .v5-rail-link');first?.focus({preventScroll:true})}
      else if(lastFocus?.isConnected&&mobile.matches&&lastFocus!==document.activeElement){lastFocus.focus({preventScroll:true})}
      if(!should)lastFocus=null;
    }
    toggle.addEventListener('click',()=>setOpen(!isOpen()));
    backdrop.addEventListener('click',()=>setOpen(false));
    sidebar.addEventListener('click',e=>{
      if(!mobile.matches)return;
      if(e.target.closest('[data-tab],[data-v20-go],[data-v20-rail-tab],[data-v5-tab]')){
        setOpen(false);
      }
    });
    document.addEventListener('keydown',e=>{
      if(!isOpen())return;
      if(e.key==='Escape'){e.preventDefault();setOpen(false)}
      if(e.key==='Tab'){
        const nodes=[...sidebar.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(x=>x.getClientRects().length&&!x.closest('[hidden]'));
        if(!nodes.length)return;
        const first=nodes[0],last=nodes[nodes.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
      }
    },true);
    if(typeof mobile.addEventListener==='function')mobile.addEventListener('change',()=>setOpen(false));
    else mobile.addListener(()=>setOpen(false));
    const observer=new MutationObserver(()=>{
      if(document.body.classList.contains('v20-not-logged')&&isOpen())setOpen(false);
    });
    observer.observe(document.body,{attributes:true,attributeFilter:['class']});
    sidebar.inert=mobile.matches;
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
  else init();
})();
/* Pacote 5 — botões rápidos usam exclusivamente as rotas já autorizadas.
 * O modo cartões reaproveita as linhas/inputs reais da tabela, sem duplicar seleção ou dados. */
(function(){
 'use strict';
 function initMobileExperience(){
  const app=document.querySelector('.app.v5-app'),main=app?.querySelector('.main'),sidebar=app?.querySelector('.sidebar');
  if(!main||!sidebar||document.getElementById('sri-mobile-bottom'))return;
  const media=window.matchMedia('(max-width:760px)');
  const $=id=>document.getElementById(id);
  const icons={home:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-6h6v6"/>',wallet:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M7 13l2 2 4-4m2 6h3"/>',chart:'<path d="M4 3v17h17M8 15v-4m5 4V6m5 9V9"/>',more:'<path d="M4 6h16M4 12h16M4 18h16"/>'};
  const nav=document.createElement('nav');nav.id='sri-mobile-bottom';nav.hidden=true;nav.setAttribute('aria-label','Acesso rápido mobile');
  const defs=[['home','Início'],['wallet','Carteira'],['chart','Indicadores'],['more','Mais']];
  for(const [id,label]of defs){const btn=document.createElement('button');btn.type='button';btn.dataset.shortcut=id;btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[id]+'</svg><span>'+label+'</span>';nav.append(btn);}
  document.body.append(nav);
  function allowed(tab){return sidebar.querySelector('#nav .v20-nav-entry[data-tab="'+tab+'"]');}
  function updateNav(){
   const role=document.body.dataset.v20Role||'';
   nav.hidden=!media.matches||!role||document.body.classList.contains('v20-not-logged');
   const targets=role==='operator_reanalise'?['v20-reanalise',null,null]:role==='operator'?['v20-mine','v20-mine-history',null]:['overview','distribution','intelligence'];
   const active=sidebar.querySelector('#nav .v20-nav-entry[aria-current=page]')?.dataset.tab||document.body.dataset.sriModule;
   for(const [index,btn]of [...nav.children].entries()){
    if(index===3)continue;
    const target=targets[index],source=target&&allowed(target);
    btn.hidden=!source;btn.dataset.target=source?target:'';
    btn.firstElementChild.nextElementSibling.textContent=role==='operator'&&index===0?'Carteira':role==='operator'&&index===1?'Histórico':role==='operator_reanalise'&&index===0?'Carteira':defs[index][1];
    if(target===active&&source)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current');
   }
  }
  nav.addEventListener('click',event=>{
   const btn=event.target.closest('button');if(!btn||nav.hidden||!media.matches)return;
   if(btn.dataset.shortcut==='more'){$('sri-mobile-toggle')?.click();return;}
   const route=allowed(btn.dataset.target);
   if(route&&!route.disabled)route.click();
  });
  const pane=$('dist-pane-protocols'),group=$('dist-filter-group'),filterActions=pane?.querySelector('.ux-dist-filter-actions');
  if(pane&&group&&filterActions){
   const btn=document.createElement('button');btn.id='sri-mobile-filter-toggle';btn.type='button';btn.className='dist-btn';btn.setAttribute('aria-controls','dist-filter-group');
   let closed=true;
   const render=()=>{pane.classList.toggle('sri-mobile-filters-closed',closed);btn.textContent=closed?'Abrir filtros':'Recolher filtros';btn.setAttribute('aria-expanded',String(!closed));};
   btn.addEventListener('click',()=>{closed=!closed;render();});filterActions.prepend(btn);render();
  }
  const wrap=pane?.querySelector('.dist-table-wrap'),bar=pane?.querySelector('.v116-tablebar');
  if(wrap&&bar){
   const btn=document.createElement('button');btn.id='sri-mobile-view-toggle';btn.type='button';btn.className='dist-btn';btn.setAttribute('aria-controls','dist-table-body');
   let cards=true;
   const render=()=>{wrap.dataset.mobileView=cards?'cards':'table';btn.textContent=cards?'Ver tabela':'Ver cartões';btn.setAttribute('aria-pressed',String(cards));};
   btn.addEventListener('click',()=>{cards=!cards;render();});bar.append(btn);render();
  }
  const observer=new MutationObserver(updateNav);
  observer.observe(document.body,{attributes:true,attributeFilter:['data-v20-role','data-sri-module','class']});
  observer.observe(sidebar,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-current']});
  if(media.addEventListener)media.addEventListener('change',updateNav);else media.addListener(updateNav);
  updateNav();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initMobileExperience,{once:true});else initMobileExperience();
})();
