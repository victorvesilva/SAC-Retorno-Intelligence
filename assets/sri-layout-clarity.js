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
 const caption=element('h4','Filtros da carteira');basic.before(caption);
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
 caption.before(summary);
 const advanced=$('sri-p03-advanced');
 advanced.classList.add('sri-wallet-more');advanced.querySelector('summary').textContent='Mais filtros';
 const more=element('button','Mais filtros','v20-button secondary');more.id='sri-wallet-more-button';more.type='button';
 more.setAttribute('aria-controls',advanced.id);more.setAttribute('aria-expanded',String(advanced.open));
 more.onclick=()=>{advanced.open=!advanced.open};basic.append(more);
 advanced.addEventListener('toggle',()=>more.setAttribute('aria-expanded',String(advanced.open)));
 const groups=[['Carteira',['channel','shift_label']],['Prioridade e prazo',['sla_band','priority_reason','sri-p03-due-from','sri-p03-due-to']],['Tratativa',['treatment_status','sri-p03-state']]];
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
const reportGroups=[
 ['ger','Gerencial',[['period:executive','Resumo executivo · eventos'],['pdf:gestao','Gestão operacional · extração'],['pdf:inteligencia','Inteligência e tendências · extração'],['pdf:completo','Relatório completo · extração']]],
 ['prod','Produtividade',[['period:operator','Produtividade por operador · eventos'],['period:team','Desempenho por equipe · eventos'],['period:goals','Metas e resultados'],['period:evolution','Evolução operacional · eventos'],['productivity:','Produtividade detalhada · acompanhamento'],['catalog:productivity','Tratativas e observações · registros legados'],['catalog:hourly','Evolução por horário · extrações']]],
 ['crit','SLA e criticidade',[['period:sla','SLA e criticidade · atribuições'],['pdf:prioridades','Central de prioridades · carteira']]],
 ['mov','Movimentações',[['catalog:distribution','Carteira atual por responsável'],['catalog:distribution_events','Distribuições e redistribuições · histórico legado'],['movements:','Movimentações · auditoria'],['period:imports','Histórico de importações · eventos'],['pdf:distribuicao','Distribuição · extração'],['pdf:carteira','Carteira por operador · extração'],['pdf:retornos','Retornos da filial'],['pdf:historico','Histórico do dia · extrações']]],
 ['qual','Qualidade',[['period:reconciliation','Conciliação e revisões · eventos'],['period:journey','Jornada do protocolo'],['period:audit','Auditoria operacional'],['pdf:qualidade','Base e qualidade · extração'],['catalog:quality','Conciliação e decisões · registros legados'],['catalog:access','Acessos por equipe']]]
];
const reportChoices=reportGroups.flatMap(([g,,items])=>items.map(([key,label])=>({g,key,label})));
let catalogActor=null,lastReportPanel=null,lastReportChoice='',lastReportActor='';
function reportSelection(root,key,apply=true){
 const item=reportChoices.find(x=>x.key===key);if(!item)return;
 root.dataset.reportGroup=item.g;root.dataset.reportChoice=key;root.dataset.layoutView=key.split(':')[0];if(apply)root.dataset.reportApply='true';
}
function reportCatalog(){
 const root=$('reports');if(!root)return;
 root.classList.add('sri-organized-reports','sri-reports-by-operation','sri-reports-unified');
 let retorno=$('sri-reports-retorno'),ra=$('sri-reports-reanalise');
 if(!retorno){retorno=element('section',null,'sri-reports-operation');retorno.id='sri-reports-retorno';ra=element('section',null,'sri-reports-operation');ra.id='sri-reports-reanalise';root.append(retorno,ra);}
 const selectedOp=root.dataset.reportOperation||'retorno';
 tabs(root,'sri-report-operation-tabs','Operação do relatório',[['retorno','SAC Retorno',retorno],['reanalise','SAC Reanálise',ra]],selectedOp,key=>{root.dataset.reportOperation=key;reportCatalog();});
 const pdf=$('sri-layout-pdf')||root.querySelector('.v55-shell');if(pdf)pdf.id='sri-layout-pdf';
 const catalog=$('v20-catalog-body');
 const panels={period:$('sri-p03-integrated-reports'),pdf,productivity:$('sri-p03-productivity'),movements:$('sri-movement-panel'),catalog};
 for(const panel of Object.values(panels))if(panel&&panel.parentElement!==retorno)retorno.append(panel);
 root.querySelector('[data-layout-catalog]')?.remove();
 if(!root.dataset.reportChoice)reportSelection(root,'period:executive');
 let nav=$('sri-report-tabs'),chooser=$('sri-report-unified-choice');
 if(!nav){nav=element('nav',null,'sri-layout-tabs');nav.id='sri-report-tabs';nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Categorias de relatórios SAC Retorno');for(const [key,label]of reportGroups){const b=element('button',label,'v20-button secondary');b.type='button';b.dataset.group=key;b.setAttribute('role','tab');b.onclick=()=>{const panelIds={period:'sri-p03-integrated-reports',pdf:'sri-layout-pdf',productivity:'sri-p03-productivity',movements:'sri-movement-panel',catalog:'v20-catalog-body'};const choice=reportChoices.find(x=>x.g===key&&$(panelIds[x.key.split(':')[0]]));if(choice){reportSelection(root,choice.key);reportCatalog();}};nav.append(b);}nav.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const bs=[...nav.querySelectorAll('button')],i=bs.indexOf(document.activeElement);if(i<0)return;e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(e.key==='ArrowRight'?1:-1)+bs.length)%bs.length;bs[n].focus();bs[n].click();};retorno.prepend(nav);}
 if(!chooser){chooser=element('div',null,'sri-report-unified-choice');chooser.id='sri-report-unified-choice';const label=element('label','Tipo de relatório');const select=element('select');select.id='sri-report-choice';label.append(select);chooser.append(label);nav.after(chooser);select.onchange=()=>{reportSelection(root,select.value);reportCatalog();};}
 let selected=reportChoices.find(x=>x.key===root.dataset.reportChoice)||reportChoices[0];if(!panels[selected.key.split(':')[0]]){const fallback=reportChoices.find(x=>x.g===selected.g&&panels[x.key.split(':')[0]])||reportChoices.find(x=>panels[x.key.split(':')[0]]);if(fallback){reportSelection(root,fallback.key);selected=fallback;}}
 const source=selected.key.split(':')[0],value=selected.key.split(':')[1];
 nav.querySelectorAll('button').forEach(b=>{const active=b.dataset.group===selected.g;if(b.getAttribute('aria-selected')!==String(active))b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;});
 const select=$('sri-report-choice'),options=reportChoices.filter(x=>x.g===selected.g),signature=options.map(x=>x.key+':'+!!panels[x.key.split(':')[0]]).join('|');
 if(select.dataset.signature!==signature){select.dataset.signature=signature;select.replaceChildren(...options.map(x=>{const o=new Option(x.label,x.key);o.disabled=!panels[x.key.split(':')[0]];return o;}));}
 if(select.value!==selected.key)select.value=selected.key;
 for(const [key,panel] of Object.entries(panels))if(panel)togglePanel(panel,key!==source);
 if(!root.classList.contains('active')||!window.sac20ActorId?.()){lastReportPanel=null;lastReportChoice='';lastReportActor='';return;}
 if(selectedOp==='reanalise'){const actor=window.sac20ActorId?.()||'';const refresh=lastReportPanel!==ra||lastReportActor!==actor;lastReportPanel=ra;lastReportChoice='reanalise';lastReportActor=actor;window.sriRaReportsMount?.(ra,{refresh});return;}
 if(source==='catalog'&&catalog){const actor=window.sac20ActorId?.()||'';if(catalogActor!==actor||!$('v20-report-type')){if(typeof window.sriUnifiedReportCatalog?.render==='function'){try{window.sriUnifiedReportCatalog.render();catalogActor=actor;}catch(e){catalog.textContent='Consulta indisponível para este perfil.';return;}}}}
 const control=source==='period'?$('sri-p03-report-kind'):source==='catalog'?$('v20-report-type'):null;
 if(root.dataset.reportApply==='true'&&panels[source]){
  delete root.dataset.reportApply;
  if(control&&value&&control.value!==value){control.value=value;control.dispatchEvent(new Event('change',{bubbles:true}));}
  if(source==='pdf'&&value){const radio=pdf.querySelector('[name="v55-kind"][value="'+value+'"]');if(radio?.disabled){const sourceControl=$('v55-source');if(sourceControl){sourceControl.value='current';sourceControl.dispatchEvent(new Event('change',{bubbles:true}));}}if(radio&&!radio.disabled&&!radio.checked){radio.checked=true;radio.dispatchEvent(new Event('change',{bubbles:true}));}else if(radio?.disabled){const actual=pdf.querySelector('[name="v55-kind"]:checked');if(actual){reportSelection(root,'pdf:'+actual.value,false);}}}
 }
 // Keep the existing engine selectors usable, but synchronize the unified catalog on a choice made by a shortcut.
 if(control){control.closest('label')?.classList.add('sri-unified-duplicate-type');}if(control&&!control.dataset.sriUnified){control.dataset.sriUnified='true';control.addEventListener('change',()=>{const key=source+':'+control.value;if(reportChoices.some(x=>x.key===key)){reportSelection(root,key,false);reportCatalog();}});}
 if(source==='pdf'&&pdf){const selectedRadio=pdf.querySelector('[name="v55-kind"]:checked');if(selectedRadio&&!selectedRadio.disabled&&root.dataset.reportChoice!=='pdf:'+selectedRadio.value){reportSelection(root,'pdf:'+selectedRadio.value,false);if(reportChoices.find(x=>x.key===root.dataset.reportChoice)?.g===selected.g)select.value=root.dataset.reportChoice;}}if(source==='pdf'&&pdf&&!pdf.dataset.sriUnified){pdf.dataset.sriUnified='true';pdf.addEventListener('change',e=>{if(e.target.name==='v55-kind'){reportSelection(root,'pdf:'+e.target.value,false);reportCatalog();}});}
 if(source==='catalog'&&catalog&&$('v20-report-type')&&!$('sri-catalog-pdf')){const b=element('button','Visualizar PDF','v20-button secondary');b.id='sri-catalog-pdf';b.type='button';b.onclick=()=>{try{const r=window.sriUnifiedReportCatalog.rows();const title=$('v20-report-type').selectedOptions[0].textContent;window.sriReportDocument.print({operation:'SAC Retorno',title,context:(r.type==='distribution'?'Carteira atual':'Data: '+r.d)+' · Equipe: '+($('v20-report-team')?.selectedOptions[0]?.textContent||'Todas'),generated:new Date().toLocaleString('pt-BR'),scope:'Fonte: '+(r.source||'Registros legados')+' · '+(r.note||'Mesma fonte e filtros do CSV.'),sections:[{title,subtitle:'Registros da consulta',kpis:[['Registros',r.rows.length]],tables:[{name:title,headers:r.cols,rows:r.rows}]}]});}catch(e){v2Toast(e.message);}};const excel=element('button','Exportar Excel','v20-button secondary');excel.type='button';excel.onclick=()=>{try{const r=window.sriUnifiedReportCatalog.rows();const title=$('v20-report-type').selectedOptions[0].textContent;window.sriReportDocument.excel({operation:'SAC Retorno',title,context:(r.type==='distribution'?'Carteira atual':'Data: '+r.d)+' · Equipe: '+($('v20-report-team')?.selectedOptions[0]?.textContent||'Todas'),generated:new Date().toLocaleString('pt-BR'),scope:'Fonte: '+(r.source||'Registros legados')+' · '+(r.note||'Mesma fonte e filtros do CSV.'),sections:[{title,subtitle:'Registros da consulta',kpis:[['Registros',r.rows.length]],tables:[{name:title,headers:r.cols,rows:r.rows}]}]},'SAC_RETORNO_'+r.type+'_'+r.d+'.xlsx');}catch(e){v2Toast(e.message);}};catalog.querySelector('.v20-controls')?.append(b,excel);}
 if(window.sriReportsV2){
  const descriptions={period:'Supabase · indicadores por eventos',pdf:'Supabase · última extração publicada',productivity:'Supabase · produtividade detalhada',movements:'Supabase · auditoria de movimentações',catalog:'Registros legados · fonte em revisão'};
  const items=reportChoices.map(x=>({key:x.key,label:x.label.replace(' · registros legados',window.sriReportCloudCatalog?.supports(x.key.split(':')[1])&&x.key.startsWith('catalog:')?' · Supabase':' · registros legados').replace(' · histórico legado',x.key==='catalog:distribution_events'?' · Supabase':' · histórico legado'),group:x.g,desc:x.key==='pdf:retornos'?'Histórico legado · fonte em revisão':x.key==='pdf:completo'?'Supabase + retornos da filial legados':x.key==='pdf:historico'?'Supabase · extrações publicadas':x.key.startsWith('catalog:')&&window.sriReportCloudCatalog?.supports(x.key.split(':')[1])?'Supabase · registros oficiais':descriptions[x.key.split(':')[0]],disabled:!panels[x.key.split(':')[0]]}));
  const close=$('v194-from-reports');if(close)items.push({key:'closure:',label:'Fechamento Diário',group:'history',desc:'Histórico operacional legado · fonte em revisão'});
  window.sriReportsV2.retorno(retorno,items,root.dataset.reportChoice,key=>{if(key==='closure:'){close?.click();return}reportSelection(root,key);reportCatalog();},panels);
 }
 const panel=panels[source],actor=window.sac20ActorId?.()||'';
 if(panel&&(lastReportPanel!==panel||lastReportChoice!==root.dataset.reportChoice||lastReportActor!==actor)){
  lastReportPanel=panel;lastReportChoice=root.dataset.reportChoice;lastReportActor=actor;
  if(['period','productivity','movements'].includes(source))panel.dispatchEvent(new Event('sri-report-activate'));
  if(source==='catalog')window.sriUnifiedReportCatalog?.preview?.();
  if(source==='pdf')window.sriRefreshOfficialExtractionReport?.();
 }
}
window.sriShowReportSection=key=>{const root=$('reports');if(root){root.dataset.reportOperation='retorno';const current=key==='period'?$('sri-p03-report-kind')?.value:key==='pdf'?document.querySelector('[name="v55-kind"]:checked')?.value:'';const choice=reportChoices.find(x=>x.key===key+':'+current)||reportChoices.find(x=>x.key.startsWith(key+':'));if(choice)reportSelection(root,choice.key);reportCatalog();}};
window.sriUnifiedReportsReset=()=>{catalogActor=null;lastReportPanel=null;lastReportChoice='';lastReportActor='';$('v20-catalog-body')?.replaceChildren();const root=$('reports');if(root){delete root.dataset.reportOperation;delete root.dataset.reportChoice;delete root.dataset.reportGroup;delete root.dataset.reportApply;}window.sriReportDocument?.closePreview?.();};
window.sriOpenUnifiedCatalog=()=>{const root=$('reports');if(root){root.dataset.reportOperation='retorno';reportSelection(root,'catalog:productivity');reportCatalog();}};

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
 for(const id of ['sri-monitor-panel','sri-movement-panel','sri-p03-productivity','sri-p03-integrated-reports']){const panel=$(id);if(!panel?.classList.contains('sri-r2-native'))resultActions(panel);}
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
