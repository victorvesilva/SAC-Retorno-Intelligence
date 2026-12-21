/* Painel gerencial integrado à base SAC + ATIVO já apurada. Nenhuma consulta ou gravação adicional. */
(()=>{
'use strict';
const M=window.sriDeadlineMonitor, root=document.getElementById('sri-deadline-monitor');
if(!M||!root)return;
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=x=>Number(x).toLocaleString('pt-BR');
const date=x=>x!==null&&x!==''&&Number.isFinite(Number(x))?new Date(Number(x)*86400000).toLocaleDateString('pt-BR',{timeZone:'UTC'}):'Sem data';
const label=x=>x==='WHATSSAC'?'WhatsSAC':x==='SAC RETORNO'?'SAC Retorno':x;
const definitions=[['total','Protocolos monitorados','blue','SAC Retorno + WhatsSAC'],['d7','Vencendo hoje · D7','red','Vencimento na data-base'],['d6','D6 · Vencem amanhã','orange','Um dia para o vencimento'],['backlog','Backlog','pink','Prazo já vencido'],['excedido','Tempo excedido','purple','NIP: 2 dias · demais: 3 dias'],['critico','Criticidade','teal','Pode coincidir com outros alertas']];
const options=[['tipo','Tipo de demanda'],['bko','Operadora'],['area','Área de negócio'],['where','Onde está o SAC'],['envio','Data de envio']];
const lanes=['D0','D1','D2','D3','D4','D5','D6','D7','BACKLOG','FORA DA FAIXA'];
const knownColors={'ÁREA DE NEGÓCIO':'#2d74e8','SAC RETORNO':'#ff7900','WHATSSAC':'#14a398','OUVIDORIA':'#8663ba','FILIAL':'#7590af','SEM INFORMAÇÃO':'#a9b6c8'};
const filters={tipo:'SAC',bko:'',area:'',where:'',envio:''};
let matrixKey='total',drill=[],drillPage=0,actions=[],dataRef=null,lastLive=null,lastReference=null,scheduled=false,dialogTrigger=null;
const buttons=(rows,title,text,extra='')=>{if(!rows.length)return '<span class="dm-zero">'+esc(text)+'</span>';const id=actions.push({rows,title})-1;return '<button type="button" class="dm-count '+extra+'" data-dm-drill="'+id+'" title="'+esc(title)+'">'+esc(text)+'</button>'};
const empty=text=>'<div class="dm-empty">'+esc(text)+'</div>';
function card(title,sub,body,cls=''){return '<article class="card dm-card '+cls+'"><header><h4>'+esc(title)+'</h4><p>'+esc(sub)+'</p></header>'+body+'</article>'}
function countGroups(rows,fn){return [...M.group(rows,fn)].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'pt-BR'))}
function setOptions(rows){
 for(const [key,title] of options){
  const el=$('dm-filter-'+key);
  const values=[...new Set(rows.map(r=>M.value(r,key)))];
  if(key==='tipo'&&!values.includes('SAC'))values.push('SAC');
  values.sort((a,b)=>key==='envio'?(Number(b)||-Infinity)-(Number(a)||-Infinity):a.localeCompare(b,'pt-BR'));
  if(filters[key]&&!values.includes(filters[key]))filters[key]='';
  el.innerHTML='<option value="">'+(key==='tipo'?'Todos os tipos':'Todos')+'</option>'+values.map(v=>'<option value="'+esc(v)+'">'+esc(key==='envio'?(v==='SEM INFORMAÇÃO'?v:date(v)):label(v))+'</option>').join('');
  el.value=filters[key];el.disabled=!ui.live;
 }
}
function barRows(rows,group,keyName,sort){
 const groups=[...M.group(rows,group)];if(sort)groups.sort(sort);else groups.sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'pt-BR'));
 if(!groups.length)return empty('Nenhum protocolo no recorte.');
 const max=Math.max(1,...groups.map(g=>g[1].length));
 return '<div class="dm-bars">'+groups.map(([key,items])=>'<div class="dm-bar-row"><span>'+esc(label(key))+'</span>'+buttons(items,keyName+' · '+label(key),n(items.length))+'<div class="dm-track"><span style="width:'+100*items.length/max+'%"></span></div></div>').join('')+'</div>';
}
function slaChart(rows){
 const byLane=M.group(rows,M.bucket),responsibilities=[...new Set(rows.map(r=>M.value(r,'where')))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 if(!rows.length)return empty('Nenhum protocolo no recorte.');
 const max=Math.max(1,...[...byLane.values()].map(v=>v.length));
 const legend='<div class="dm-legend">'+responsibilities.map(k=>'<span><i style="background:'+(knownColors[k]||'#8a9aad')+'"></i>'+esc(label(k))+'</span>').join('')+'</div>';
 const body=lanes.map(k=>{const items=byLane.get(k)||[], groups=M.group(items,r=>M.value(r,'where'));return '<div class="dm-sla-row"><span>'+esc(k==='FORA DA FAIXA'?'Fora da faixa':k)+'</span><div class="dm-stack">'+responsibilities.map(resp=>{const g=groups.get(resp)||[];if(!g.length)return '';const id=actions.push({rows:g,title:k+' · '+label(resp)})-1;return '<button type="button" data-dm-drill="'+id+'" aria-label="'+esc(k+' · '+label(resp)+' · '+n(g.length))+'" title="'+esc(label(resp)+': '+n(g.length))+'" style="width:'+100*g.length/max+'%;background:'+(knownColors[resp]||'#8a9aad')+'"></button>'}).join('')+'</div>'+buttons(items,k+' · todas as responsabilidades',n(items.length))+'</div>'}).join('');
 return legend+'<div class="dm-sla">'+body+'</div>';
}
function dateTable(rows){
 if(!rows.length)return empty('Nenhuma demanda dos dois canais.');
 const groups=[...M.group(rows,r=>Number.isFinite(r.envio)?String(r.envio):'SEM INFORMAÇÃO')].sort((a,b)=>(Number(b[0])||-Infinity)-(Number(a[0])||-Infinity));
 const line=(key,items)=>'<tr><th scope="row">'+esc(key)+'</th>'+['SAC RETORNO','WHATSSAC'].map(c=>{const group=items.filter(r=>r.where===c);return '<td>'+buttons(group,key+' · '+label(c),n(group.length))+'</td>'}).join('')+'<td>'+buttons(items,key+' · total',n(items.length))+'</td></tr>';
 return '<div class="dm-table-scroll"><table><thead><tr><th>Data de envio</th><th>SAC Retorno</th><th>WhatsSAC</th><th>Total</th></tr></thead><tbody>'+groups.map(([k,v])=>line(k==='SEM INFORMAÇÃO'?'Sem data':date(k),v)).join('')+'</tbody><tfoot>'+line('Total',rows)+'</tfoot></table></div>';
}
function actionCard(key,title,sub,rows,tone){
 const groups=countGroups(rows,r=>M.value(r,'area'));
 const body=groups.length?'<div class="dm-action-areas">'+groups.map(([area,items])=>'<details><summary><span>'+esc(area)+'</span><span>'+n(items.length)+'</span></summary><div class="dm-age-list">'+countGroups(items,M.age).sort((a,b)=>(Number(a[0])||0)-(Number(b[0])||0)).map(([age,group])=>'<div><span>'+esc(age==='SEM INFORMAÇÃO'?'Sem informação':age+' dia(s)')+'</span>'+buttons(group,title+' · '+area+' · '+age,n(group.length))+'</div>').join('')+'<div class="dm-area-total"><span>Todos da área</span>'+buttons(items,title+' · '+area,n(items.length))+'</div></div></details>').join('')+'</div>':empty('Nenhum protocolo.');
 return '<article class="card dm-card dm-action '+tone+'"><header><h4>'+esc(title)+'</h4><p>'+esc(sub)+'</p><div class="dm-action-total">'+buttons(rows,title+' · total',n(rows.length))+'</div></header>'+body+'</article>';
}
function matrix(rows){
 const chosen=M.select(rows,matrixKey), cols=[...new Set(chosen.map(r=>M.value(r,'bko')))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 const byArea=countGroups(chosen,r=>M.value(r,'area'));
 const line=(area,items)=>{const byBko=M.group(items,r=>M.value(r,'bko'));return '<tr><th scope="row">'+esc(area)+'</th>'+cols.map(c=>{const group=byBko.get(c)||[];return '<td>'+buttons(group,area+' · '+c,n(group.length),group.length?'dm-matrix-value':'')+'</td>'}).join('')+'<td>'+buttons(items,area+' · total',n(items.length))+'</td></tr>'};
 const select='<label class="dm-matrix-filter">Indicador <select id="dm-matrix-select">'+definitions.map(([key,title])=>'<option value="'+key+'"'+(matrixKey===key?' selected':'')+'>'+esc(title)+'</option>').join('')+'</select></label>';
 return select+(!chosen.length?empty('Nenhum protocolo para este indicador.'):'<div class="dm-table-scroll dm-matrix"><table><thead><tr><th>Área</th>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'<th>Total</th></tr></thead><tbody>'+byArea.map(([area,items])=>line(area,items)).join('')+'</tbody><tfoot>'+line('Total geral',chosen)+'</tfoot></table></div>');
}
function render(force=false){
 // Read only when the Retorno panel is visible; no new network requests or polling.
 const pane=$('sri-overview-pane-retorno');
 if(pane?.hidden||!$('overview')?.classList.contains('active')||!['admin','manager','supervisor','assistant'].includes(document.body.dataset.v20Role)||document.body.classList.contains('v20-not-logged'))return;
 const live=Boolean(ui.live),reference=ui.reference,source=ui.apured;
 if(!force&&dataRef===source&&lastLive===live&&lastReference===reference)return;
 dataRef=source;lastLive=live;lastReference=reference;
 const canonical=live?M.unique(source):[];
 setOptions(canonical);
 const scoped=M.filter(canonical,filters),own=M.select(scoped,'total'),metric=M.metrics(scoped);
 actions=[];
 $('dm-reference').textContent='Data-base: '+date(reference);
 $('dm-status').textContent=live?n(own.length)+' protocolos únicos nos dois canais · '+n(scoped.length)+' em todas as responsabilidades filtradas':'Importe e processe as bases SAC e ATIVO para visualizar os indicadores.';
 $('dm-kpis').innerHTML=definitions.map(([key,title,tone,sub])=>{const items=M.select(scoped,key);return '<article class="dm-kpi '+tone+'"><span>'+esc(title)+'</span><strong>'+buttons(items,title,n(metric[key]))+'</strong><small>'+esc(sub)+'</small></article>'}).join('');
 $('dm-channels').innerHTML='<span>SAC Retorno '+buttons(M.select(scoped,'retorno'),'SAC Retorno',n(metric.retorno))+'</span><span>WhatsSAC '+buttons(M.select(scoped,'whatsapp'),'WhatsSAC',n(metric.whatsapp))+'</span><span>Tempo sem informação '+buttons(M.select(scoped,'semTempo'),'Tempo sem informação',n(metric.semTempo))+'</span>';
 $('dm-chart').innerHTML=slaChart(scoped);
 $('dm-dates').innerHTML=dateTable(own);
 $('dm-age').innerHTML=barRows(own,M.age,'Dias no agente',(a,b)=>a[0]==='SEM INFORMAÇÃO'?1:b[0]==='SEM INFORMAÇÃO'?-1:Number(a[0])-Number(b[0]));
 $('dm-actions').innerHTML=[['d7','Vencendo hoje','D7 · prazo final hoje','red'],['d6','D6','Prazo final amanhã','orange'],['backlog','Backlog','Prazo final vencido','pink'],['excedido','Tempo excedido','Prazo interno no agente','purple']].map(([key,title,sub,tone])=>actionCard(key,title,sub,M.select(scoped,key),tone)).join('');
 $('dm-matrix').innerHTML=matrix(scoped);
 if($('dm-dialog').open)closeDrill();
}
function openDrill(id,trigger){
 const action=actions[id];if(!action)return;
 drill=action.rows;drillPage=0;dialogTrigger=trigger;$('dm-drill-title').textContent=action.title;$('dm-search').value='';$('dm-dialog').showModal();renderDrill();$('dm-search').focus();
}
function renderDrill(){
 const term=$('dm-search').value.trim().toLowerCase(), rows=drill.filter(r=>[r.id,r.area,r.bko,r.where].some(v=>String(v??'').toLowerCase().includes(term)));
 const size=50,pages=Math.max(1,Math.ceil(rows.length/size));drillPage=Math.min(drillPage,pages-1);
 $('dm-drill-count').textContent=n(rows.length)+' protocolo(s) · Página '+(drillPage+1)+' de '+pages;
 $('dm-prev').disabled=drillPage===0;$('dm-next').disabled=drillPage>=pages-1;
 $('dm-drill-body').innerHTML=rows.slice(drillPage*size,(drillPage+1)*size).map(r=>'<tr>'+[r.id,label(M.value(r,'where')),M.value(r,'area'),M.value(r,'bko'),date(r.envio),date(r.limite),M.age(r),M.bucket(r),M.timeStatus(r)].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="9">Nenhum protocolo encontrado.</td></tr>';
}
function closeDrill(){const dialog=$('dm-dialog');if(dialog.open)dialog.close();}
function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;render();});}
root.innerHTML='<header class="dm-head"><div><h3>Monitoramento de prazos</h3><p>Acompanhamento de demandas · SAC Retorno e WhatsSAC</p></div><span class="mini-pill" id="dm-reference"></span></header><div class="card dm-filters">'+options.map(([key,title])=>'<label>'+esc(title)+'<select id="dm-filter-'+key+'"></select></label>').join('')+'<button class="btn btn-ghost" type="button" id="dm-reset">Limpar filtros</button><p>Filtros deste painel; a distribuição e os demais módulos não são alterados.</p></div><p id="dm-status" role="status"></p><div class="dm-kpis" id="dm-kpis"></div><div class="dm-channels" id="dm-channels"></div><div class="dm-main-grid">'+card('Volume por situação e responsabilidade','D0 a D7, backlog e demandas fora da faixa · todas as responsabilidades','<div id="dm-chart"></div>','dm-sla-card')+card('Data de envio por canal','SAC Retorno e WhatsSAC · protocolos únicos','<div id="dm-dates"></div>')+card('Dias no agente','Dias corridos desde o envio · os dois canais','<div id="dm-age"></div>')+'</div><h3 class="dm-section">Prioridades por área de negócio</h3><div class="dm-action-grid" id="dm-actions"></div><p class="dm-note">O mesmo protocolo pode aparecer em tempo excedido e criticidade, além da sua faixa de prazo. Os totais de alertas não devem ser somados.</p>'+card('Área por operadora','Selecione um indicador e clique no volume para consultar os protocolos.','<div id="dm-matrix"></div>','dm-matrix-card')+'<dialog id="dm-dialog" aria-labelledby="dm-drill-title"><div class="dm-dialog-head"><h3 id="dm-drill-title"></h3><button class="btn btn-ghost" type="button" id="dm-close">Fechar</button></div><label>Buscar protocolo, área, canal ou operadora<input type="search" id="dm-search" placeholder="Digite para buscar"></label><div class="dm-table-scroll dm-drill-table"><table><thead><tr><th>Protocolo</th><th>Responsabilidade</th><th>Área</th><th>Operadora</th><th>Envio</th><th>Vencimento</th><th>Dias no agente</th><th>Faixa</th><th>Prazo interno</th></tr></thead><tbody id="dm-drill-body"></tbody></table></div><div class="dm-paging"><span id="dm-drill-count" role="status"></span><button class="btn btn-ghost" type="button" id="dm-prev">Anterior</button><button class="btn btn-ghost" type="button" id="dm-next">Próxima</button></div></dialog>';
 root.addEventListener('click',e=>{const btn=e.target.closest('[data-dm-drill]');if(btn)openDrill(Number(btn.dataset.dmDrill),btn)});
 for(const [key] of options)$('dm-filter-'+key).addEventListener('change',e=>{filters[key]=e.target.value;render(true)});
 $('dm-reset').onclick=()=>{for(const key of Object.keys(filters))filters[key]='';render(true)};
 $('dm-matrix').addEventListener('change',e=>{if(e.target.id==='dm-matrix-select'){matrixKey=e.target.value;render(true);$('dm-matrix-select').focus()}});
 $('dm-search').oninput=()=>{drillPage=0;renderDrill()};
 $('dm-prev').onclick=()=>{drillPage--;renderDrill()};$('dm-next').onclick=()=>{drillPage++;renderDrill()};
 $('dm-close').onclick=closeDrill;
 $('dm-dialog').addEventListener('close',()=>{drill=[];$('dm-drill-body').textContent='';dialogTrigger?.focus();dialogTrigger=null});
 function init(){
  const pane=$('sri-overview-pane-retorno'), overview=$('overview');
  const obs=new MutationObserver(schedule);
  if($('kpis-primary'))obs.observe($('kpis-primary'),{childList:true});
  if(pane)obs.observe(pane,{attributes:true,attributeFilter:['hidden']});
  if(overview)obs.observe(overview,{attributes:true,attributeFilter:['class']});
  // The existing render pipeline remains authoritative, including reference changes and imports.
  const previous=updatePage;
  updatePage=function(...args){const result=previous.apply(this,args);schedule();return result};
  new MutationObserver(()=>{if(!['admin','manager','supervisor','assistant'].includes(document.body.dataset.v20Role)||document.body.classList.contains('v20-not-logged')){closeDrill();dataRef=null;root.hidden=true;drill=[];actions=[];$('dm-kpis').replaceChildren();$('dm-channels').replaceChildren();$('dm-chart').replaceChildren();$('dm-dates').replaceChildren();$('dm-age').replaceChildren();$('dm-actions').replaceChildren();$('dm-matrix').replaceChildren()}else{root.hidden=false;schedule()}}).observe(document.body,{attributes:true,attributeFilter:['data-v20-role','class']});
  root.hidden=!['admin','manager','supervisor','assistant'].includes(document.body.dataset.v20Role);const legacy=$('dm-legacy');if(legacy)legacy.open=false;schedule();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
