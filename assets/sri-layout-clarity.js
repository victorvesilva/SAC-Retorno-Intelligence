/* Layout only: existing handlers, report sources and authorization remain authoritative. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
function element(tag,text,cls){const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el;}
function group(title,id){const box=element('details',null,'sri-clarity-group');box.id=id;box.append(element('summary',title));return box;}
function wallet(){
 const root=$('sri-pack-carteira');if(!root||root.dataset.clarity)return;
 root.dataset.clarity='1';
 const state=$('sri-p03-wallet-state');state.className='sri-clarity-state';state.append($('sri-p03-state').closest('label'));root.prepend(state);
 const basic=$('sri-pack-search').closest('.sri-pack-controls');basic.classList.add('sri-clarity-basic');
 const caption=element('h4','Buscar e filtrar');basic.before(caption);
 const shortcuts=$('sri-p03-shortcuts');shortcuts.setAttribute('aria-label','Atalhos combinados com os filtros selecionados');shortcuts.prepend(element('span','Atalhos:'));
 const display=group('Exibição da tabela','sri-clarity-display'),row=element('div',null,'sri-pack-controls');display.append(row);
 for(const id of ['sri-p03-density','sri-p03-sort'])row.append($(id).closest('label'));
 const preferences=$('sri-p03-preferences');if(preferences){preferences.querySelector('summary').textContent='Filtros favoritos';const columns=$('sri-p03-columns');if(columns)display.append(columns);}
 const paging=$('sri-p03-size').closest('.sri-pack-controls');paging.classList.add('sri-clarity-pagination');paging.setAttribute('aria-label','Paginação da carteira');
 const table=$('sri33-task-table');table.before(display);table.after(paging);
 const chips=element('div',null,'sri-clarity-chips');chips.id='sri-clarity-active';chips.setAttribute('aria-label','Filtros ativos');basic.after(chips);
 const panel=$('sri33-mine');panel.classList.add('sri-clarity-wallet');
 // Keep the cloud header as the single title and refresh action; legacy fallback retains its own.
 const outer=$('v20-mine')?.querySelector(':scope > .v20-between');if(outer)outer.classList.add('sri-clarity-legacy-header');
 const header=panel.querySelector(':scope > .v20-between');
 if(header){header.id='sri-wallet-header';header.classList.add('sri-module-header');$('v20-mine').prepend(header);}
 const summary=$('sri-pack-summary');
 display.before(summary);
 const advanced=$('sri-p03-advanced');
 advanced.classList.add('sri-wallet-more');advanced.querySelector('summary').textContent='Mais filtros';
 const more=element('button','Mais filtros','v20-button secondary');more.id='sri-wallet-more-button';more.type='button';
 more.setAttribute('aria-controls',advanced.id);more.setAttribute('aria-expanded',String(advanced.open));
 more.onclick=()=>{advanced.open=!advanced.open};basic.append(more);
 advanced.addEventListener('toggle',()=>more.setAttribute('aria-expanded',String(advanced.open)));
 const groups=[['Carteira',['sri-pack-base','sri-pack-area','channel','shift_label']],['Prioridade e prazo',['sri-pack-filter','sla_band','priority_reason','sri-p03-due-from','sri-p03-due-to']],['Tratativa',['treatment_status','sri-p03-state']]];
 for(const [title,fields]of groups){
  const box=element('fieldset',null,'sri-wallet-filter-group');box.append(element('legend',title));
  const controls=element('div',null,'sri-pack-controls');box.append(controls);advanced.append(box);
  for(const field of fields){const input=$(field)||root.querySelector('[data-p03-field="'+field+'"]');if(input)controls.append(input.closest('label'));}
 }
 state.hidden=true;
 const legacyDue=root.querySelector('[data-p03-field="due_situation"]');if(legacyDue)legacyDue.closest('label').hidden=true;
 const empty=advanced.querySelector(':scope > .sri-pack-controls');if(empty&&!empty.children.length)empty.remove();
 if(preferences)advanced.append(preferences);
 shortcuts.hidden=true;
 const clear=$('sri-pack-clear');chips.after(clear);clear.classList.add('sri-wallet-clear');
 root.classList.add('sri-wallet-filters');
 refreshFilters();
}
function compactChoices(){
 for(const select of document.querySelectorAll('#sri-p03-advanced select[multiple]')){
  if(select.dataset.p03Field==='due_situation')continue;
  let choice=select.closest('.sri-wallet-choice-field')?.querySelector('.sri-wallet-choice');
  if(!choice){
   const label=select.closest('label'),title=label.firstChild.textContent.trim(),field=element('div',null,'v20-field sri-wallet-choice-field');
   label.before(field);field.append(element('span',title));field.append(label);label.hidden=true;
   choice=element('details',null,'sri-wallet-choice');choice.append(element('summary','Todos'));
   const list=element('div',null,'sri-wallet-choice-options');list.setAttribute('role','group');list.setAttribute('aria-label',title);choice.append(list);field.append(choice);
  }
  const list=choice.querySelector('.sri-wallet-choice-options'),signature=JSON.stringify([...select.options].map(option=>[option.value,option.textContent]));
  if(list.dataset.options!==signature){
   list.dataset.options=signature;list.replaceChildren();
   for(const option of select.options){
    const label=element('label'),check=element('input');check.type='checkbox';check.value=option.value;
    check.onchange=()=>{
     if(!check.value)for(const item of select.options)item.selected=false;
     else {for(const item of select.options){if(!item.value)item.selected=false;else if(item.value===check.value)item.selected=check.checked;}}
     select.dispatchEvent(new Event('change',{bubbles:true}));
    };
    label.append(check,document.createTextNode(option.textContent));list.append(label);
   }
  }
  const selected=[...select.selectedOptions].filter(option=>option.value);
  choice.querySelector('summary').textContent=selected.length===0?'Todos':selected.length===1?selected[0].textContent:selected.length+' selecionados';
  for(const check of list.querySelectorAll('input'))check.checked=check.value?selected.some(option=>option.value===check.value):!selected.length;
 }
}
function refreshFilters(){
 const wrap=$('sri-clarity-active');if(!wrap)return;wrap.replaceChildren();
 const controls=document.querySelectorAll('#sri-pack-carteira input[id],#sri-pack-carteira select');
 for(const input of controls){
  if(input.closest('#sri-p03-preferences,#sri-clarity-display,.sri-clarity-pagination'))continue;
  const values=input.multiple?[...input.selectedOptions].filter(o=>o.value).map(o=>o.textContent):input.value&&!['all',''].includes(input.value)?[input.tagName==='SELECT'?input.selectedOptions[0]?.textContent:input.value]:[];
  if(!values.length)continue;
  const label=input.closest('label')?.firstChild?.textContent.trim()||'Filtro';
  const chip=element('button',label+': '+values.join(', ')+' ×','v20-button secondary');chip.type='button';chip.setAttribute('aria-label','Remover filtro '+label);
  chip.onclick=()=>{if(input.multiple)for(const o of input.options)o.selected=false;else input.value=['sri-pack-filter','sri-pack-status-filter','sri-p03-state','sri-pack-due'].includes(input.id)?'all':'';if(input.type==='search')input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));};wrap.append(chip);
 }
 for(const active of document.querySelectorAll('#sri-p03-shortcuts [aria-pressed="true"]')){const chip=element('button','Atalho: '+active.textContent+' ×','v20-button secondary');chip.type='button';chip.onclick=()=>active.click();wrap.append(chip);}
 const clear=$('sri-pack-clear');if(clear)clear.hidden=!wrap.children.length;
 wrap.hidden=!wrap.children.length;
 const count=[...document.querySelectorAll('#sri-p03-advanced select,#sri-p03-advanced input[id]')].filter(input=>!input.closest('#sri-p03-preferences')&&(input.multiple?[...input.selectedOptions].some(option=>option.value):input.value&&!['all',''].includes(input.value))).length;
 const more=$('sri-wallet-more-button');if(more)more.textContent='Mais filtros'+(count?' ('+count+')':'');
 compactChoices();
}
window.sriRefreshWalletFilters=refreshFilters;
function resultActions(root){
 if(!root)return;
 const candidates=[...root.querySelectorAll('button')].filter(b=>!b.closest('.sri-clarity-exports')&&/^(Exportar|Gerar PDF|Copiar diagnóstico)/.test(b.textContent.trim()));
 if(!candidates.length)return;
 let actions=root.querySelector(':scope > .sri-clarity-results');
 if(!actions){actions=element('div',null,'sri-clarity-results');root.append(actions);}
 let exports=actions.querySelector('details');if(!exports){exports=element('details',null,'sri-clarity-exports');exports.append(element('summary','Exportar resultados'));actions.append(exports);}
 for(const b of candidates)exports.append(b);
 for(const b of [...root.querySelectorAll('button')].filter(b=>!b.closest('.sri-clarity-results')&&/^(Anterior|Próxima|Carregar mais|Modo apresentação)$/.test(b.textContent.trim())))actions.prepend(b);
}
function togglePanel(panel,hidden){
 if(panel&&panel.classList.contains('sri-layout-panel-hidden')!==hidden)panel.classList.toggle('sri-layout-panel-hidden',hidden);
}
function tabs(root,id,label,items,selected,choose){
 let nav=$(id);
 if(!nav){
  nav=element('nav',null,'sri-layout-tabs');nav.id=id;
  nav.setAttribute('aria-label',label);nav.setAttribute('role','tablist');
  root.querySelector(':scope > .sri-module-header')?.after(nav);
  if(!nav.isConnected)root.prepend(nav);
  for(const [key,text]of items){
   const button=element('button',text,'v20-button secondary');button.type='button';button.dataset.layoutView=key;button.id=id+'-'+key;
   button.setAttribute('role','tab');button.onclick=()=>choose(key);nav.append(button);
  }
  nav.addEventListener('keydown',event=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
   const buttons=[...nav.querySelectorAll('button:not(:disabled)')],index=buttons.indexOf(document.activeElement);
   if(index<0)return;
   event.preventDefault();
   const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
   buttons[next].focus();buttons[next].click();
  });
 }
 for(const [key,,panel]of items){
  const button=nav.querySelector('[data-layout-view="'+key+'"]'),active=key===selected;
  button.disabled=!panel;button.tabIndex=active?0:-1;button.setAttribute('aria-selected',String(active));
  if(panel){
   button.setAttribute('aria-controls',panel.id);panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);
   togglePanel(panel,!active);
  }else button.removeAttribute('aria-controls');
 }
 return nav;
}
function reportCatalog(){
 const root=$('reports');if(!root)return;
 root.classList.add('sri-organized-reports','sri-reports-by-operation');
 let retorno=$('sri-reports-retorno'),ra=$('sri-reports-reanalise');
 if(!retorno){
  retorno=element('section',null,'sri-reports-operation');retorno.id='sri-reports-retorno';
  ra=element('section',null,'sri-reports-operation');ra.id='sri-reports-reanalise';
  root.append(retorno,ra);
 }
 const selectedOp=root.dataset.reportOperation||'retorno';
 tabs(root,'sri-report-operation-tabs','Operação do relatório',[['retorno','SAC Retorno',retorno],['reanalise','SAC Reanálise',ra]],selectedOp,key=>{
  root.dataset.reportOperation=key;reportCatalog();
 });
 const pdf=$('sri-layout-pdf')||root.querySelector('.v55-shell');if(pdf)pdf.id='sri-layout-pdf';
 const items=[['period','Resultados por período',$('sri-p03-integrated-reports')],['pdf','Relatórios e exportações',pdf],['productivity','Produtividade',$('sri-p03-productivity')],['movements','Movimentações',$('sri-movement-panel')]];
 // Preserva os elementos e os handlers do Retorno; módulos podem ser montados novamente após login.
 for(const [,,panel]of items)if(panel&&panel.parentElement!==retorno)retorno.append(panel);
 const selected=root.dataset.layoutView||'period';
 const available=items.some(([key,,panel])=>key===selected&&panel)?selected:'pdf';
 const nav=tabs(retorno,'sri-report-tabs','Consultas e relatórios SAC Retorno',items,available,key=>{root.dataset.layoutView=key;reportCatalog()});
 if(nav.parentElement!==retorno)retorno.prepend(nav);
 let link=root.querySelector('[data-layout-catalog]');
 if(!link){link=element('button','Consultas e exportações','v20-button secondary');link.type='button';link.onclick=()=>window.switchTab?.('v20-catalog');link.classList.add('sri-layout-catalog-link');link.dataset.layoutCatalog='';}
 if(link.parentElement!==retorno)nav.after(link);
 if(selectedOp==='reanalise')window.sriRaReportsMount?.(ra);
}
window.sriShowReportSection=key=>{const root=$('reports');if(root){root.dataset.reportOperation='retorno';root.dataset.layoutView=key;reportCatalog();}};

function headers(){
 for(const section of document.querySelectorAll('.tab-content')){
  let header=section.querySelector(':scope > .go-head,:scope > .section-heading,:scope > .v49-main-head,:scope > .v55-header,:scope > .v20-between:not(.sri-clarity-legacy-header),:scope > .sri-module-header:not(.sri-clarity-legacy-header)');
  if(!header){
   const heading=section.querySelector(':scope > h2');
   if(heading){
    header=element('div',null,'sri-module-header');heading.before(header);
    const eyebrow=header.previousElementSibling;if(eyebrow?.classList.contains('eyebrow'))header.append(eyebrow);
    const description=heading.nextElementSibling;header.append(heading);
    if(description?.tagName==='P')header.append(description);
   }
  }
  if(!header)continue;
  header.classList.add('sri-module-header');
  if(section.firstElementChild!==header)section.prepend(header);
  const nav=section.querySelector(':scope > .sri-layout-tabs,:scope > .v46-subtabs,:scope > .v49-tabs')||section.querySelector(':scope > .v20-module-tabs');
  if(nav&&header.nextElementSibling!==nav)header.after(nav);
 }
 const operatorHeader=$('sri-wallet-header');
 if(operatorHeader){
  const mode=document.body.dataset.sriOperatorView||'active';
  const title=mode==='history'?'Meu Histórico':mode==='pending'?'Pendências anteriores':'Minha Carteira';
  const heading=operatorHeader.querySelector('h3');if(heading&&heading.textContent!==title)heading.textContent=title;
  const refresh=$('sri33-mine-refresh');if(refresh)refresh.hidden=mode!=='active';
 }
 const overview=$('overview')?.querySelector(':scope > .sri-module-header'),upload=$('hero-actions');
 if(overview&&upload){
  let actions=$('sri-overview-actions');
  if(!actions){actions=element('div',null,'sri-layout-header-actions');actions.id='sri-overview-actions';overview.append(actions);}
  const previous=$('v55-prior-day-shortcut');
  if(previous&&previous.parentElement!==actions)actions.prepend(previous);
  if(upload.parentElement!==actions)actions.append(upload);
 }
 const active=document.querySelector('.tab-content.active'),controls=$('global-controls');
 if(active&&controls&&['priorities','intelligence','agents','details'].includes(active.id)){
  const anchor=active.querySelector(':scope > .v46-subtabs,:scope > .v49-tabs,:scope > .v20-module-tabs')||active.querySelector(':scope > .sri-module-header');
  if(anchor&&anchor.nextElementSibling!==controls)anchor.after(controls);
 }
}
function qualityNavigation(){
 const root=$('details'),alerts=$('v20-alerts');if(!root||!alerts)return;
 for(const section of [root,alerts])if(!section.classList.contains('sri-organized-quality'))section.classList.add('sri-organized-quality');
 const definitions=[['records','Base apurada'],['quality','Qualidade dos dados'],['reconcile','Conciliação de dados'],['alerts','Conciliação e alertas']];
 const nav=root.querySelector('.v46-subtabs');
 if(nav&&!$('sri-quality-alerts-link')){
  const link=element('button','Conciliação e alertas','v46-subtab');link.id='sri-quality-alerts-link';link.type='button';
  link.onclick=()=>window.switchTab?.('v20-alerts');nav.append(link);
 }
 let menu=$('sri-quality-return');
 if(!menu){
  menu=element('nav',null,'sri-layout-tabs');menu.id='sri-quality-return';menu.setAttribute('aria-label','Base e qualidade');menu.setAttribute('role','tablist');
  for(const [pane,label]of definitions){
   const button=element('button',label,'v46-subtab');button.type='button';button.dataset.qualityPane=pane;
   if(pane!=='alerts')button.onclick=()=>{window.switchTab?.('details');window.v46SetPane?.(pane);};
   menu.append(button);
  }
  alerts.querySelector(':scope > .sri-module-header')?.after(menu);
 }
 for(const [bar,isAlerts]of [[nav,false],[menu,true]]){
  if(!bar)continue;
  if(!bar.classList.contains('sri-quality-tabs'))bar.classList.add('sri-quality-tabs');
  const pane=root.querySelector('.v46-pane.active')?.id.replace('v46-pane-','')||'records';
  const selected=isAlerts?'alerts':pane;
  [...bar.querySelectorAll(':scope > button')].forEach((button,i)=>{
   const [key,label]=definitions[i]||[];if(!key)return;
   if(button.textContent!==label||button.children.length)button.textContent=label;
   if(button.dataset.qualityPane!==key)button.dataset.qualityPane=key;
   if(button.getAttribute('role')!=='tab')button.setAttribute('role','tab');
   const active=key===selected;
   if(button.getAttribute('aria-selected')!==String(active))button.setAttribute('aria-selected',String(active));
   if(button.classList.contains('active')!==active)button.classList.toggle('active',active);
   if(isAlerts&&button.getAttribute('aria-current')!==(active?'page':'false'))button.setAttribute('aria-current',active?'page':'false');
  });
 }
 const heading=root.querySelector(':scope > .sri-module-header');
 if(nav&&heading&&heading.nextElementSibling!==nav)heading.after(nav);
}
function distributionLayout(){
 const root=$('distribution'),nav=root?.querySelector('.dist-tabbar');if(!nav)return;
 const header=root.querySelector(':scope > .sri-module-header');if(header&&header.nextElementSibling!==nav)header.after(nav);
 const refresh=$('sri-cloud-treatment-refresh'),actions=root.querySelector('.v110-entry-buttons');if(refresh&&actions&&refresh.parentElement!==actions)actions.prepend(refresh);
 const shortcut=$('v194-from-distribution');
 if(shortcut&&shortcut.parentElement===nav)header.append(shortcut);
 if($('dist-pane-followup')?.classList.contains('active'))window.distPane?.('protocols');
 for(const [key,label,target]of [['followup','Acompanhamento','sri33-progress'],['history','Histórico de atribuições','sri-distribution-history']]){
  const content=$(target),existing=nav.querySelector('[data-dist-pane="'+key+'"]');
  if(existing){
   existing.hidden=!content;
   if(!content&&$('dist-pane-'+key)?.classList.contains('active'))window.distPane?.('protocols');
  }
  if(!content)continue;
  let pane=$('dist-pane-'+key);
  if(!pane){
   pane=element('div',null,'dist-pane');pane.id='dist-pane-'+key;root.append(pane);
   const button=element('button',label,'dist-tab');button.type='button';button.dataset.distPane=key;
   button.onclick=()=>window.distPane?.(key);nav.append(button);
  }
  if(content.parentElement!==pane)pane.append(content);
 }
 const filters=$('dist-query')?.closest('.dist-controls'),metrics=root.querySelector(':scope > .dist-kpis');
 if(filters&&metrics&&filters.nextElementSibling!==metrics)filters.after(metrics);
 const active=root.querySelector('.dist-pane.active');
 for(const button of nav.querySelectorAll('[data-dist-pane]'))button.setAttribute('aria-current',String('dist-pane-'+button.dataset.distPane===active?.id));
 // A navegação de uma única aba ativa não agrega ação à distribuição.
 const visible=[...nav.children].filter(el=>!el.hidden&&getComputedStyle(el).display!=='none'&&getComputedStyle(el).visibility!=='hidden');
 const redundant=visible.length===1&&visible[0].dataset.distPane==='protocols'&&active?.id==='dist-pane-protocols';
 nav.classList.toggle('sri-dist-single-tab',redundant);
 if(redundant)nav.setAttribute('aria-hidden','true');else nav.removeAttribute('aria-hidden');
}
function settingsLayout(){
 const root=$('v20-settings'),monitor=$('sri-monitor-panel'),body=$('v20-settings-body'),contingency=$('v20-settings-contingency');
 const nav=root?.querySelector(':scope > .v20-row');if(!nav||!body)return;
 nav.classList.add('sri-layout-tabs');nav.setAttribute('aria-label','Configurações');
 let button=$('sri-settings-monitor');
 if(monitor&&!button){
  button=element('button','Monitor operacional','v20-button secondary');button.id='sri-settings-monitor';button.type='button';
  button.onclick=()=>{root.dataset.layoutSettings='monitor';settingsLayout();};nav.append(button);
 }
 if(button)button.hidden=!monitor;
 const monitorActive=!!monitor&&root.dataset.layoutSettings==='monitor';
 const contingencyActive=!monitorActive&&document.body.dataset.sriSettingsPage==='contingency';
 togglePanel(body,monitorActive||contingencyActive);togglePanel(monitor,!monitorActive);togglePanel(contingency,!contingencyActive);
 if(button)button.setAttribute('aria-current',String(monitorActive));
 for(const item of nav.querySelectorAll('[data-v20^="settings"]'))item.setAttribute('aria-current',!monitorActive&&item.dataset.v20===(contingencyActive?'settingsContingency':document.body.dataset.sriSettingsPage==='goals'?'settingsGoals':'settingsUsers')?'page':'false');
}
function tableActions(){
 for(const [source,table]of [['v3-export-agents','v3-agent-body'],['export-details','details-body']]){
  const button=$(source),body=$(table),card=body?.closest('.v3-card,.card');if(!button||!card)continue;
  let actions=card.querySelector(':scope > .sri-layout-table-actions');
  if(!actions){actions=element('div',null,'sri-layout-table-actions');card.append(actions);}
  if(button.parentElement!==actions)actions.append(button);
 }
 const priorities=$('priorities'),filters=$('v3-risk-search')?.closest('.v3-controls');
 const alerts=$('v3-sla-alerts')?.closest('.v3-card');
 if(priorities&&filters&&alerts&&filters.parentElement!==priorities){alerts.before(filters);filters.classList.add('sri-layout-filters');}
}
function install(){
 wallet();headers();qualityNavigation();distributionLayout();settingsLayout();tableActions();reportCatalog();window.sriInstallMenuHelp?.();
 for(const id of ['sri-monitor-panel','sri-movement-panel','sri-p03-productivity','sri-p03-integrated-reports'])resultActions($(id));
 resultActions($('v20-catalog-body'));
 for(const b of document.querySelectorAll('.v54-clear-trigger'))if(b.textContent.trim()!=='Limpar filtros de todas as áreas'){b.textContent='Limpar filtros de todas as áreas';b.title='Remove os filtros globais de todas as áreas do sistema';}
 const notice=$('notice-upload'),duplicate=document.querySelector('[data-v114-tab="import"]');
 if(notice&&duplicate)duplicate.hidden=notice.getClientRects().length>0;
}
let layoutQueued=false;
function scheduleLayout(){
 if(layoutQueued)return;
 layoutQueued=true;
 requestAnimationFrame(()=>{layoutQueued=false;install();});
}
function boot(){
 install();
 const observer=new MutationObserver(scheduleLayout);
 for(const section of document.querySelectorAll('.tab-content'))observer.observe(section,{attributes:true,attributeFilter:['class']});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
document.addEventListener('click',event=>{
 for(const choice of document.querySelectorAll('.sri-wallet-choice[open]'))if(!choice.contains(event.target))choice.open=false;
 if(event.target.closest?.('#v20-settings [data-v20^="settings"]'))delete $('v20-settings').dataset.layoutSettings;
 scheduleLayout();
});
// Modules are mounted after authentication and rebuilt when the account changes.
setInterval(install,1000);
})();
