/* Central de Relatórios 2.0 — layout only. Native report engines remain authoritative. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
const button=(text,cls,fn)=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const iconPaths={ger:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',prod:'M4 20V12 M10 20V7 M16 20V4 M22 20H2',crit:'M12 3 2 7v5c0 5 4 8 10 10 6-2 10-5 10-10V7z M12 8v5 M12 16v1',mov:'M3 7h15 M15 4l3 3-3 3 M21 17H6 M9 14l-3 3 3 3',qual:'M8 3h8l4 4v14H4V3z M8 14l3 3 5-6',history:'M3 5v5h5 M3 10a9 9 0 1 1 2 8 M12 7v6l4 2'};
function icon(group){const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.65');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');const p=document.createElementNS(ns,'path');p.setAttribute('d',iconPaths[group]||iconPaths.ger);s.append(p);return s}
const groupLabels={ger:'Gerencial',prod:'Produtividade',crit:'SLA e criticidade',mov:'Movimentações',qual:'Qualidade',history:'Histórico e fechamento'};
const preferences=new WeakMap();
function sessionKey(scope){return 'sri.reports.v2.favorites:'+(window.sac20ActorId?.()||'session')+':'+scope}
function readFav(key){try{const v=JSON.parse(localStorage.getItem(key)||'[]');return new Set(Array.isArray(v)?v.filter(x=>typeof x==='string'):[])}catch{return new Set()}}
function writeFav(p){try{localStorage.setItem(p.key,JSON.stringify([...p.favorites]))}catch{}}
function makeLibrary(parent,scope,items,selected,choose){
 let root=parent.querySelector(':scope > .sri-r2-library');
 if(!root){root=el('aside','sri-r2-library');root.setAttribute('aria-label','Biblioteca de relatórios');parent.prepend(root)}
 let p=preferences.get(root),key=sessionKey(scope);
 if(!p||p.key!==key){root.replaceChildren();p={key,scope,query:'',group:'all',only:false,favorites:readFav(key),signature:'',items:[],selected:'',choose};preferences.set(root,p);
  const head=el('div','sri-r2-library-head');head.append(el('span','sri-r2-step','01'),el('h3','','Biblioteca de relatórios'));root.append(head);
  root.append(el('p','sri-r2-sub','Encontre o relatório por assunto ou pelos favoritos.'));
  const search=el('input','sri-r2-search');search.type='search';search.placeholder='Pesquisar relatório…';search.setAttribute('aria-label','Pesquisar relatório');search.oninput=()=>{p.query=search.value;paintLibrary(root,p)};root.append(search);
  const tools=el('div','sri-r2-library-tools');const count=el('span','sri-r2-count');count.setAttribute('role','status');const fav=button('☆ Favoritos','sri-r2-fav-toggle',()=>{p.only=!p.only;paintLibrary(root,p)});fav.setAttribute('aria-pressed','false');tools.append(count,fav);root.append(tools);p.count=count;p.fav=fav;
  const groups=el('div','sri-r2-groups');groups.setAttribute('aria-label','Categorias de relatórios');root.append(groups);p.groups=groups;
  const cards=el('div','sri-r2-cards');root.append(cards);p.cards=cards;
 }
 p.choose=choose;p.items=items;p.selected=selected;
 const sig=JSON.stringify([items.map(i=>[i.key,i.label,i.desc,i.group,!!i.disabled]),selected]);
 if(p.signature!==sig){p.signature=sig;paintLibrary(root,p)}
 return root;
}
function renderOverview(root,p){
 const parent=root.parentElement;if(!parent)return;
 let overview=parent.querySelector(':scope > .sri-r2-overview');
 if(!overview){
  overview=el('div','sri-r2-overview');overview.setAttribute('aria-label','Resumo da biblioteca');
  for(const [group,title] of [['ger','Relatórios disponíveis'],['prod','Meus favoritos'],['mov','Exportação']]){
   const tile=el('div','sri-r2-overview-card'),symbol=el('span','sri-r2-overview-icon'),copy=el('div','sri-r2-overview-copy');
   if(title==='Meus favoritos'){symbol.textContent='☆';symbol.classList.add('sri-r2-overview-star')}else symbol.append(icon(group));
   copy.append(el('small','',title),el('strong'));tile.append(symbol,copy);overview.append(tile);
  }
  parent.insertBefore(overview,root);
 }
 const available=p.items.filter(x=>!x.disabled),values=[String(available.length),String(available.filter(x=>p.favorites.has(x.key)).length),p.scope==='retorno'?'PDF · Excel · CSV':'PDF · Excel'];
 [...overview.querySelectorAll('strong')].forEach((node,i)=>{if(node.textContent!==values[i])node.textContent=values[i]});
}
function paintLibrary(root,p){
 renderOverview(root,p);
 const groupKeys=['all',...new Set(p.items.map(x=>x.group))];if(!groupKeys.includes(p.group))p.group='all';
 p.groups.replaceChildren(...groupKeys.map(g=>{const b=button(g==='all'?'Todos':groupLabels[g]||g,'sri-r2-chip',()=>{p.group=g;paintLibrary(root,p)});b.setAttribute('aria-pressed',String(g===p.group));return b}));
 const available=p.items.filter(x=>!x.disabled),items=p.items.filter(x=>(p.group==='all'||p.group===x.group)&&(!p.only||p.favorites.has(x.key))&&normalize(x.label+' '+x.desc+' '+(groupLabels[x.group]||'')).includes(normalize(p.query)));
 p.count.textContent=items.length+' de '+p.items.length+' relatórios';p.fav.textContent=(p.only?'★':'☆')+' Favoritos ('+available.filter(x=>p.favorites.has(x.key)).length+')';p.fav.setAttribute('aria-pressed',String(p.only));
 const scroll=p.cards.scrollTop;
 p.cards.replaceChildren(...items.map(item=>{
  const card=el('div','sri-r2-card');card.classList.toggle('sri-r2-selected',item.key===p.selected);card.classList.toggle('sri-r2-disabled',!!item.disabled);
  const pick=button('','sri-r2-pick',()=>{if(!item.disabled)p.choose(item.key)});pick.disabled=!!item.disabled;pick.setAttribute('aria-pressed',String(item.key===p.selected));pick.setAttribute('aria-label','Selecionar '+item.label);
  const emblem=el('span','sri-r2-icon');emblem.append(icon(item.group));
  const title=el('span','sri-r2-card-label');title.append(el('strong','',item.label),el('small','',item.disabled?'Disponível após carregar o módulo':item.desc||groupLabels[item.group]||''));pick.append(emblem,title);
  const star=button(p.favorites.has(item.key)?'★':'☆','sri-r2-star',()=>{if(p.favorites.has(item.key))p.favorites.delete(item.key);else p.favorites.add(item.key);writeFav(p);paintLibrary(root,p)});star.setAttribute('aria-label',(p.favorites.has(item.key)?'Remover dos favoritos: ':'Favoritar: ')+item.label);star.setAttribute('aria-pressed',String(p.favorites.has(item.key)));star.disabled=!!item.disabled;
  card.append(pick,star);return card;
 }));
 if(!items.length)p.cards.append(el('p','sri-r2-empty','Nenhum relatório encontrado. Ajuste a pesquisa ou os filtros.'));
 p.cards.scrollTop=scroll;
}
function heading(number,title){const h=el('div','sri-r2-panel-heading');h.append(el('span','sri-r2-step',number),el('h3','',title));return h}
function selectedTitle(config,label,scope){
 let row=config.querySelector(':scope > .sri-r2-selected-title');
 if(!row){row=el('div','sri-r2-selected-title');row.append(el('small','','Relatório selecionado'),el('strong'),el('span'));config.insertBefore(row,config.children[1]||null)}
 if(row.children[1].textContent!==label)row.children[1].textContent=label;
 if(row.children[2].textContent!==scope)row.children[2].textContent=scope;
}
function advanced(title,children){const d=el('details','sri-r2-advanced');d.append(el('summary','',title));for(const child of children)if(child)d.append(child);return d}
function areas(panel){
 const work=el('div','sri-r2-split'),config=el('section','sri-r2-config'),preview=el('section','sri-r2-preview');
 config.append(heading('02','Configuração'));preview.append(heading('03','Prévia e resultados'));work.append(config,preview);panel.append(work);return {work,config,preview}
}
function periodPanel(panel,label){
 let work=panel.querySelector(':scope > .sri-r2-split');
 if(!work){
  const children=[...panel.children],controls=children.find(x=>x.classList.contains('sri-pack-controls')&&x.querySelector('#sri-p03-report-kind')),filters=children.find(x=>x.classList.contains('sri-pack-controls')&&x.querySelector('#sri-p03-report-team')),compare=children.find(x=>x.tagName==='DETAILS'&&x.querySelector('#sri-p03-report-compareFrom'));
  if(!controls||!filters)return;
  const {config,preview}=areas(panel);
  moveNative(controls,config);
  const extra=advanced('Filtros avançados',[]);moveNative(filters,extra);config.append(extra);
  if(compare)config.append(compare);
  for(const child of children)if(child.parentElement===panel&&child!==controls&&child!==filters&&child!==compare){
   if(child.tagName==='H3'||child.tagName==='P'&&!child.hasAttribute('role')){config.append(child);child.classList.add('sri-r2-native-context')}
   else preview.append(child);
  }
  const exportActions=el('div','sri-r2-retorno-actions');
  for(const b of preview.querySelectorAll(':scope > .sri-pack-controls > button'))if(/^(visualizar pdf|exportar )/.test(normalize(b.textContent).trim()))exportActions.append(b);
  if(exportActions.childElementCount)config.append(exportActions);
  panel.classList.add('sri-r2-native');
  work=panel.querySelector(':scope > .sri-r2-split');
 }
 selectedTitle(work.querySelector('.sri-r2-config'),label,'SAC Retorno · eventos');
}
function pdfPanel(panel,label){
 let work=panel.querySelector(':scope > .sri-r2-split');
 if(!work){
  const children=[...panel.children],grid=panel.querySelector(':scope > .v55-main-grid'),ref=grid?.querySelector('.v55-right-panel');
  if(!grid||!ref)return;
  const {config,preview}=areas(panel);
  grid.classList.add('sri-r2-native-picker');config.append(ref);
  const actions=el('div','sri-r2-export-actions');
  for(const child of children){
   if(child===grid)continue;
   if(child.classList.contains('v55-runbar')||child.classList.contains('sri-p03-report-tools'))actions.append(child);
   else if(child.classList.contains('v194-report-block'))config.append(child);
   else preview.append(child);
  }
  config.append(actions);panel.classList.add('sri-r2-native');
  work=panel.querySelector(':scope > .sri-r2-split');
 }
 selectedTitle(work.querySelector('.sri-r2-config'),label,'SAC Retorno · extrações');
}
function reanalisePanel(host,items,selected,choose){
 host.classList.add('sri-r2-operation','sri-r2-reanalise');
 $('reports')?.classList.add('sri-reports-v2');
 makeLibrary(host,'reanalise',items,selected,choose);
 let work=host.querySelector(':scope > .sri-r2-split');
 if(!work){
  const grid=host.querySelector(':scope > .ra-rpt-config'),ref=grid?.querySelector(':scope > section:nth-child(2)'),previewNode=$('ra-report-preview'),status=$('ra-report-message'),intro=host.querySelector(':scope > .ra-rpt-intro');
  if(!ref||!previewNode||!status)return;
  const {config,preview}=areas(host);
  if(intro){intro.classList.add('sri-r2-native-picker');const refresh=$('ra-report-refresh');if(refresh)config.append(refresh)}
  grid.classList.add('sri-r2-native-picker');config.append(ref);
  const filterGrid=ref.querySelector('.ra-rpt-filters');
  if(filterGrid){const extra=el('div','ra-rpt-filters sri-r2-extra-filters');for(const id of ['ra-report-operadora','ra-report-supervisor','ra-report-operator','ra-report-critical','ra-report-outcome']){const label=$(id)?.closest('label');if(label)extra.append(label)}filterGrid.after(advanced('Filtros avançados',[extra]))}
  preview.append(status,previewNode);work=host.querySelector(':scope > .sri-r2-split');
 }
 const item=items.find(x=>x.key===selected);selectedTitle(work.querySelector('.sri-r2-config'),item?.label||'Relatório gerencial','SAC Reanálise');
}
function moveNative(node,destination){
 if(!node||!destination)return;
 const bar=node.previousElementSibling;
 if(bar?.classList.contains('sri-filter-tools'))destination.append(bar);
 destination.append(node);
}
function splitNativeActions(controls,config,preview){
 const actions=el('div','sri-r2-retorno-actions'),paging=el('div','sri-r2-retorno-paging');
 for(const child of [...controls.children]){
  if(child.tagName!=='BUTTON')continue;
  const name=normalize(child.textContent).trim();
  if(/^(anterior|proxima|carregar mais)$/.test(name))paging.append(child);
  else if(/^(consultar|exportar |gerar pdf|visualizar pdf|copiar diagnostico)/.test(name))actions.append(child);
 }
 if(actions.childElementCount)config.append(actions);
 if(paging.childElementCount)preview.append(paging);
}
function legacyPanel(panel,label,source){
 let work=panel.querySelector(':scope > .sri-r2-split');
 if(!work){
  const children=[...panel.children];
  const catalog=source==='catalog';
  const controls=catalog?panel.querySelector('#v20-report-type')?.closest('.v20-controls'):panel.querySelector(':scope > .v20-row');
  if(!controls)return;
  const wrapper=catalog?controls.closest('.v20-panel'):null;
  const controlRoot=wrapper?.parentElement===panel?wrapper:controls;
  const {config,preview}=areas(panel);
  controls.classList.add('sri-r2-retorno-controls');
  moveNative(controlRoot,config);
  for(const child of children){
   if(child.parentElement!==panel||child===controlRoot)continue;
   if(child.tagName==='H3'||(child.tagName==='P'&&!child.hasAttribute('role'))){
    config.append(child);child.classList.add('sri-r2-native-context');
   }else preview.append(child);
  }
  // Keep legacy catalog buttons in their native delegated control group.
  // Other engines use existing direct listeners, so moving them preserves behavior.
  if(!catalog)splitNativeActions(controls,config,preview);
  panel.classList.add('sri-r2-native','sri-r2-retorno-legacy');
  work=panel.querySelector(':scope > .sri-r2-split');
 }
 const context={catalog:'SAC Retorno · registros legados',productivity:'SAC Retorno · acompanhamento',movements:'SAC Retorno · auditoria'};
 selectedTitle(work.querySelector('.sri-r2-config'),label,context[source]);
}
function retorno(parent,items,selected,choose,panels){
 $('reports')?.classList.add('sri-reports-v2');parent.classList.add('sri-r2-operation','sri-r2-retorno');
 makeLibrary(parent,'retorno',items,selected,choose);
 for(const panel of Object.values(panels))if(panel)panel.classList.add('sri-r2-workspace');
 const current=items.find(x=>x.key===selected),source=selected.split(':')[0];if(!current)return;
 if(source==='period'&&panels.period)periodPanel(panels.period,current.label);
 if(source==='pdf'&&panels.pdf)pdfPanel(panels.pdf,current.label);
 if(['productivity','movements','catalog'].includes(source)&&panels[source])legacyPanel(panels[source],current.label,source);
}
window.sriReportsV2=Object.freeze({retorno,reanalise:reanalisePanel});
})();
