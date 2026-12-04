
(()=>{'use strict';
const tabSel='.vop-tabs,.sri-overview-tabs,.dist-tabbar,.v49-tabs,.v46-subtabs,.v20-module-tabs,.sri-layout-tabs,#sri-ic-tabs,.v194-tabs,.v20-goals-tabs,.sri-common-tabs,.sri-quality-tabs,.ra-quick-tabs,#sri-report-operation-tabs,#sri-report-tabs,[role="tablist"]';
const filterSel='.ra-rpt-filters,.vop-filters,.ra-quick-filters,.ra-filter-grid,.dist-controls,.sri-layout-filters,.sri-p03-report-tools,.sri-pack-controls,.toolbar-right,.v20-controls,#sri-ic-history-tools,#v20-settings #sri-unified-search';
const exclusions='[id*="assign"],[id*="operator-search"],[id*="pass"],[id*="email"],[id*="target"],[id*="file"],[id*="note"],[id*="observation"]';
const ctl='input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]):not([type=password]),select';
const states=new WeakMap(),tools=new WeakMap(),defaults=new WeakMap();
let filterGroupSequence=0;
function active(b){if(b.hasAttribute('aria-selected'))return b.getAttribute('aria-selected')==='true';if(b.hasAttribute('aria-current'))return ['true','page','step'].includes(b.getAttribute('aria-current'));return b.classList.contains('active')||b.classList.contains('selected')||b.getAttribute('aria-selected')==='true'||['true','page','step'].includes(b.getAttribute('aria-current'))||b.getAttribute('aria-pressed')==='true';}
function tabs(root){
 for(const bar of root.querySelectorAll(tabSel)){
  const bs=[...bar.querySelectorAll(':scope>button')].filter(b=>!b.classList.contains('v194-launch')&&!b.dataset.layoutCatalog);
  if(!bs.length)continue;if(!bar.classList.contains('sri-common-tabs'))bar.classList.add('sri-common-tabs');
  for(const b of bs){if(!b.classList.contains('sri-common-tab'))b.classList.add('sri-common-tab');const selected=active(b);if(b.classList.contains('sri-common-tab-active')!==selected)b.classList.toggle('sri-common-tab-active',selected);}
 }
}
function eligible(g){return !g.closest('dialog,.v59-modal,.v20-modal')&&!!g.querySelector(ctl)&&(!g.matches('.dist-controls')||!!g.querySelector('input[type=search],#dist-query'));}
function label(e){return e.getAttribute('aria-label')||e.closest('label')?.firstChild?.textContent?.trim()||e.labels?.[0]?.textContent?.trim()||e.parentElement.querySelector('label')?.textContent?.trim()||e.placeholder||'Filtro';}
function val(e){return e.tagName==='SELECT'?(e.selectedOptions[0]?.textContent||e.value):e.value;}
function neutral(e){return !e.value||['all','todos','todas',''].includes(e.value.toLowerCase())||/^(todos|todas|selecione)/i.test(val(e));}
function updateChips(g){const info=tools.get(g);if(!info)return;const chips=info.chips;const fields=[...g.querySelectorAll(ctl)].filter(e=>!e.matches(exclusions)&&!e.disabled);const applied=fields.filter(e=>defaults.has(e)&&e.value!==defaults.get(e)&&!neutral(e));const key=applied.map(e=>e.id+':'+e.value+':'+val(e)).join('|');if(info.key===key)return;info.key=key;chips.replaceChildren();for(const e of applied){const b=document.createElement('button');b.type='button';b.textContent=label(e)+' : '+val(e)+' ×';b.title='Restaurar a seleção inicial; se houver botão Aplicar, confirme por ele';b.onclick=()=>{e.value=defaults.get(e);e.dispatchEvent(new Event(e.tagName==='SELECT'||e.type==='date'?'change':'input',{bubbles:true}));updateChips(g);};chips.append(b);}}

// Only filter controls: preserve neutral options, selected values and explicit workflow order.
const natural=new Intl.Collator('pt-BR',{numeric:true,sensitivity:'base'});
const semantic=/criticidade|prioridade|nível de atenção|periodo rápido|período rápido|ordenar|ordenação|visualização|modo de exibição|situação dos protocolos/i;
function orderFilterOptions(select){
 if(select.disabled||select.dataset.keepOrder==='true'||semantic.test(label(select))||select.querySelector('optgroup')||/favorite|favorit|period|sort|density|order|kind|format|report-choice|report-type|v55-source|v55-snapshot|v55-day|sri-p03-state/i.test(select.id))return;
 const options=[...select.options];if(options.length<2)return;
 const prefix=[],rest=[];
 for(const o of options){if(!o.value||/^(all|todos|todas)$/i.test(o.value)||/^(todos|todas|selecione)\b/i.test(o.textContent))prefix.push(o);else rest.push(o);}
 const key=o=>{const t=o.textContent.trim();return /^([A-Z][A-Z0-9_]{2,})\s*[-–—·]\s*.+/.test(t)?t.replace(/^([A-Z][A-Z0-9_]{2,})\s*[-–—·]\s*/,''):t;};
 const ordered=[...prefix,...rest.sort((a,b)=>natural.compare(key(a),key(b)))];if(ordered.every((o,i)=>o===options[i]))return;
 const selected=new Set(options.filter(o=>o.selected));select.append(...ordered);for(const o of ordered)o.selected=selected.has(o);
}
function sortFilters(root){
 for(const group of root.querySelectorAll(filterSel+',.v3-controls,.vop-between,.vop-roster-tools,.v199-tools,.ra-actions')){
  for(const sel of group.querySelectorAll('select'))if(!sel.matches(exclusions))orderFilterOptions(sel);
 }
}

function filters(root){
 const groups=[...root.querySelectorAll(filterSel)].map(g=>g.id==='sri-unified-search'?g.closest('.v20-row'):g).filter(Boolean);
 for(const g of [...new Set(groups)]){
  if(!eligible(g)||g.closest('[hidden],.sri-layout-panel-hidden')||g.closest('.sri-common-tabs'))continue;
  if(!g.classList.contains('sri-common-filter'))g.classList.add('sri-common-filter');if(g.matches('.vop-filters,.ra-quick-filters,.ra-filter-grid')&&!g.classList.contains('sri-filter-grid'))g.classList.add('sri-filter-grid');
  const fields=[...g.querySelectorAll(ctl)].filter(e=>!e.matches(exclusions)&&!e.disabled);if(fields.length<2)continue;
  for(const e of fields)if(!defaults.has(e))defaults.set(e,e.value);
  if(!tools.has(g)){
   const bar=document.createElement('div');bar.className='sri-filter-tools';const title=document.createElement('strong');title.textContent=g.matches('.ra-filter-grid')?'Filtros avançados':g.matches('.vop-filters')?'Seleções de filtros':'Filtros de consulta';const toggle=document.createElement('button');toggle.type='button';toggle.className='sri-filter-toggle';toggle.textContent='Recolher filtros';toggle.setAttribute('aria-expanded','true');const chips=document.createElement('div');chips.className='sri-filter-chips';bar.append(title,toggle,chips);g.before(bar);tools.set(g,{bar,chips,key:''});if(!g.id)g.id='sri-filter-group-'+(++filterGroupSequence);toggle.setAttribute('aria-controls',g.id);
   toggle.onclick=()=>{const collapsed=toggle.getAttribute('aria-expanded')==='true';g.classList.toggle('sri-filter-collapsed',collapsed);g.toggleAttribute('data-sri-filter-collapsed',collapsed);
    // The operator wallet's advanced filters must collapse with its basic filter panel.
    if(g.classList.contains('sri-clarity-basic')){const advanced=document.getElementById('sri-p03-advanced');if(advanced){advanced.toggleAttribute('data-sri-filter-collapsed',collapsed);if(collapsed)advanced.open=false;}}
    toggle.textContent=collapsed?'Expandir filtros':'Recolher filtros';toggle.setAttribute('aria-expanded',String(!collapsed));};
   g.addEventListener('change',()=>updateChips(g));g.addEventListener('input',()=>updateChips(g));
  }
  updateChips(g);
 }
}
let queued=false;function run(){queued=false;const root=document.querySelector('.tab-content.active');if(root){tabs(root);filters(root);sortFilters(root);}for(const d of document.querySelectorAll('dialog[open],.v194-modal.show,.v194-dialog'))tabs(d);}
function schedule(){if(!queued){queued=true;requestAnimationFrame(run);}}
function init(){const main=document.querySelector('.main');if(!main)return;new MutationObserver(schedule).observe(main,{subtree:true,childList:true,attributes:true,attributeFilter:['class','aria-current','aria-selected','aria-pressed','hidden']});document.addEventListener('click',schedule);schedule();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
