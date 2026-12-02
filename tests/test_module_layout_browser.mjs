import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {startChromium} from './helpers/chromium_cdp.mjs';

const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=read('index.html');
const main=html.slice(html.indexOf('<main class="main">'),html.indexOf('</main>')+7);
const inline=[...html.slice(0,html.indexOf('<main class="main">')).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
const files=['gestao-operacional-refinado.css','refinamento-operacional-etapa2.css','refinamento-analitico-relatorios-etapa3.css','refinamento-bases-qualidade-etapa4.css','revisao-visual-integrada.css','sri-mobile-navigation.css','sri-integrated-improvements.css','sri-p03-reporting.css','sri-layout-clarity.css','sri-interface.css'];
const styles=inline+'\n'+files.map(file=>read('assets/'+file)).join('\n');
const ticker=html.match(/<script id="sri-import-ticker-script">([\s\S]*?)<\/script>/)[1];
const routing=html.split('\n').find(line=>line.startsWith('function v46SetPane('))+'\n'+html.split('\n').find(line=>line.startsWith('function distPane('));
const binder=html.slice(html.indexOf('function sriBindInfoPopover('),html.indexOf('\nfunction initPriorityScoreHelp('));
const shortcutStart=html.indexOf("document.getElementById('v55-prior-day-shortcut')?.addEventListener");
const shortcut=html.slice(shortcutStart,html.indexOf('\nv55RefreshDays();v55RefreshView();',shortcutStart));
const setup=`
const ui={tab:'overview'},distState={};function dmManagerRender(){}
let v47History=[{at:'2026-12-02T13:00:00Z'},{at:'2026-12-02T12:00:00Z'}];
function sriFormatImportMoment(v){return new Date(v).toISOString()+' (Brasília)';}
document.body.dataset.v20Role='manager';
document.querySelector('.sidebar').innerHTML='<nav id="nav"><button class="v20-nav-entry" data-tab="overview">Início</button><button class="v20-nav-entry" data-tab="distribution">Distribuição</button><button class="v20-nav-entry" data-tab="intelligence">Indicadores</button><button class="v20-nav-entry" data-tab="v20-mine">Minha Carteira</button><button class="v20-nav-entry" data-tab="v20-mine-history">Histórico</button></nav>';
document.querySelector('#nav').addEventListener('click',e=>{const btn=e.target.closest('[data-tab]');if(btn){document.querySelectorAll('#nav button').forEach(b=>b.removeAttribute('aria-current'));btn.setAttribute('aria-current','page');window.switchTab(btn.dataset.tab);}});
document.getElementById('dist-table-body').innerHTML='<tr>'+['<input type="checkbox" aria-label="Selecionar protocolo" data-dist-id="1234567890">','<strong>1234567890</strong>','02/12','Hapvida','SACRPR','NO PRAZO','NIP','<select aria-label="Status"><option>Pendente</option><option>Concluído</option></select>','<input aria-label="Operador" value="Sem responsável">','Supervisor','<select aria-label="Criticidade"><option>Alto</option></select>','6','D6','WHATSAPP','—'].map(x=>'<td>'+x+'</td>').join('')+'</tr>';
let v2History=[{timestamp:'2026-12-02T12:00:00-03:00',sacName:'SAC.csv',ativoName:'ATIVO.csv',added:3,retained:8,missing:1}];
window.sriRaImportHistory=()=>[{imported_at:'2026-12-02T13:00:00-03:00',source_name:'RA.xlsx',new_count:2,updated_count:4,conflict_count:1,incomplete:false}];
document.querySelector('#import .upload-grid').insertAdjacentHTML('beforeend','<div id="ra-import-panel" class="source-upload"><label id="ra-drop" class="dropzone"><strong>Reanálise</strong><input id="ra-file" type="file" hidden></label><button id="ra-import">Processar</button></div>');
window.layoutErrors=[];
window.addEventListener('error',event=>window.layoutErrors.push(event.message));
window.switchTab=id=>{
 ui.tab=id;
 document.querySelectorAll('.tab-content').forEach(el=>el.classList.toggle('active',el.id===id));
 document.getElementById('global-controls').hidden=!['details','agents','intelligence','priorities'].includes(id);
};
document.getElementById('v20-login')?.remove();
document.getElementById('reports').insertAdjacentHTML('beforeend',
 '<section id="sri-p03-integrated-reports"><h3>Resultados</h3><input id="saved-period" value="2026-11-27"></section>'+
 '<section id="sri-p03-productivity"><h3>Produtividade</h3></section>'+
 '<section id="sri-movement-panel"><h3>Movimentações</h3></section>');
document.getElementById('import').insertAdjacentHTML('beforeend','<section id="sri33-progress">Acompanhamento autorizado</section>');
document.getElementById('distribution').insertAdjacentHTML('beforeend','<section id="sri-distribution-history">Histórico autorizado</section>');
document.getElementById('overview').insertAdjacentHTML('afterbegin','<div id="v20-goals-overview">Metas e Desempenho</div>');
document.getElementById('intelligence').insertAdjacentHTML('afterbegin','<section id="sri-prd-analytics">Indicadores centralizados</section>');
document.getElementById('reports').insertAdjacentHTML('afterbegin','<section id="sri-prd-reports">Relatórios operacionais A4</section>');
document.getElementById('dist-pane-protocols').insertAdjacentHTML('afterbegin','<div id="sri-cloud-treatment-toolbar"><p id="sri-cloud-treatment-info">Atualizado</p><button id="sri-cloud-treatment-refresh">Atualizar protocolos</button></div>');
window.refreshClicks=0;document.getElementById('sri-cloud-treatment-refresh').onclick=()=>window.refreshClicks++;
document.getElementById('v20-settings').insertAdjacentHTML('beforeend','<section id="sri-monitor-panel">Monitor autorizado</section>');
for(const id of ['overview','details','reports']){
 document.getElementById(id).insertAdjacentHTML('afterbegin','<nav class="v20-module-tabs"><button>Seção</button></nav>');
}
document.getElementById('overview').insertAdjacentHTML('beforeend','<section id="sri-p03-go-history">Consulta histórica</section>');
for(const id of ['overview','agents','priorities','intelligence']){
 document.getElementById(id).insertAdjacentHTML('beforeend','<nav class="sri-p03-chart-nav">Categorias dos gráficos</nav>');
}
window.switchTab('overview');
const v55Elements={source:document.getElementById('v55-source'),day:document.getElementById('v55-day')},v55CloudPromise=null;
function v55RefreshSnapshots(){}function v55RefreshView(){}
${shortcut}
${binder}
window.sriPriorityScoreHelp=sriBindInfoPopover(document.getElementById('sri-priority-score-help'),document.getElementById('sri-priority-score-info'));

`;
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sri-module-layout-'));
const fixture=path.join(dir,'fixture.html');
fs.writeFileSync(fixture,'<!doctype html><meta charset="utf-8"><style>'+styles+'</style><div class="app v5-app"><aside class="sidebar"></aside>'+main+'</div><script>'+routing+setup+'</script><script>'+read('assets/sri-layout-clarity.js')+'</script><script>'+read('assets/sri-menu-help.js')+'</script><script>'+read('assets/sri-import-center.js')+'</script><script>'+ticker+'</script><script>'+read('assets/sri-mobile-navigation.js')+'</script>');
const browser=await startChromium(process.env.CHROME_BIN||'/usr/bin/chromium',path.join(dir,'profile'));
try {
 for(const width of [1440,768,390]){
  const page=await browser.page('file://'+fixture,width,900);
  await page.waitFor("document.querySelector('#sri-report-tabs button')");
  const run=expression=>page.evaluate(expression);
  assert.equal(await run("document.getElementById('sri-import-ticker').hidden"),false,'Letreiro visível para gestão');
  assert.equal(await run("document.getElementById('sri-ticker-dist-time').textContent"),'2026-12-02T13:00:00.000Z (Brasília)','Data mais recente, não última posição');
  assert.equal(await run("document.getElementById('sri-ticker-ra-time').textContent"),'2026-12-02T16:00:00.000Z (Brasília)');
  assert.equal(await run("document.querySelectorAll('#update-clock').length"),1,'Clone sem IDs duplicados');
  assert.equal(await run("document.querySelector('#sri-ticker-copy').children.length"),3);
  await run("document.getElementById('sri-ticker-pause').click()");
  assert.equal(await run("document.getElementById('sri-import-ticker').dataset.paused"),'true');
  await run("document.getElementById('update-clock').textContent='Nova importação'");
  await page.waitFor("document.getElementById('sri-ticker-copy').textContent.includes('Nova importação')");
  await run("document.body.dataset.v20Role='operator'");
  await page.waitFor("document.querySelector('#sri-ticker-copy').children.length===1");
  assert.equal(await run("document.getElementById('sri-ticker-dist-time').textContent"),'—','Sem horário de distribuição em perfil não autorizado');
  await run("delete document.body.dataset.v20Role");
  await page.waitFor("document.getElementById('sri-import-ticker').hidden");
  await run("document.body.dataset.v20Role='manager'");
  await page.waitFor("!document.getElementById('sri-import-ticker').hidden");
  assert.equal(await run("document.documentElement.scrollWidth<=innerWidth+5"),true,'Letreiro sem overflow horizontal');
  await page.waitFor("document.getElementById('sri-mobile-bottom')");
  if(width<=760){
   assert.equal(await run("getComputedStyle(document.getElementById('sri-mobile-bottom')).display"),'flex','Menu inferior no celular');
   await run("document.querySelector('#sri-mobile-bottom [data-shortcut=wallet]').click()");
   assert.equal(await run("document.getElementById('distribution').classList.contains('active')"),true,'Atalho usa rota autorizada');
   assert.equal(await run("getComputedStyle(document.getElementById('dist-filter-group')).display"),'none','Filtros inicialmente recolhidos');
   await run("document.getElementById('sri-mobile-filter-toggle').click()");
   assert.equal(await run("getComputedStyle(document.getElementById('dist-filter-group')).display"),'grid','Filtros expansíveis');
   assert.equal(await run("getComputedStyle(document.querySelector('#dist-table-body tr')).display"),'grid','Cartões no celular');
   await run("document.querySelector('#dist-table-body input[type=checkbox]').checked=true;document.querySelector('#dist-table-body select').value='Concluído';document.getElementById('sri-mobile-view-toggle').click()");
   assert.equal(await run("getComputedStyle(document.querySelector('#dist-table-body tr')).display"),'table-row','Tabela tradicional disponível');
   assert.equal(await run("document.querySelector('#dist-table-body input[type=checkbox]').checked"),true,'Seleção preservada');
   assert.equal(await run("document.querySelector('#dist-table-body select').value"),'Concluído','Controle original preservado');
   await run("document.body.dataset.v20Role='operator'");
   await page.waitFor("document.querySelector('#sri-mobile-bottom [data-shortcut=home]').dataset.target==='v20-mine'");
   assert.equal(await run("document.querySelector('#sri-mobile-bottom [data-shortcut=chart]').hidden"),true,'Operador sem atalho gerencial');
   await run("document.body.dataset.v20Role='manager';window.switchTab('overview')");
  }else{
   assert.equal(await run("getComputedStyle(document.getElementById('sri-mobile-bottom')).display"),'none','Desktop preservado');
   assert.equal(await run("getComputedStyle(document.querySelector('#dist-table-body tr')).display"),'table-row','Tabela desktop preservada');
  }
  assert.equal(await run("getComputedStyle(document.querySelector('.main > .hero')).display"),'none','Título da tela sem banner duplicado');
  assert.equal(await run("document.getElementById('hero-upload').closest('.tab-content').id"),'overview','Atalho de importação preservado');
  for(const id of ['overview','details','agents','intelligence','priorities']){
   await run(`window.switchTab('${id}')`);
   if(id==='overview'){
    assert.equal(await run("getComputedStyle(document.getElementById('global-controls')).display"),'none','Filtros gerais ocultos na Gestão Operacional');
    assert.equal(await run("getComputedStyle(document.getElementById('state-banner')).display"),'none','Aviso de importação oculto na Gestão Operacional');
    assert.equal(await run("document.getElementById('sri-reconcile-overview')===null"),true,'Resumo de conciliação fora da Gestão Operacional');
   }else await page.waitFor(`document.getElementById('global-controls').parentElement.id==='${id}'`);
   assert.equal(await run(`document.getElementById('${id}').firstElementChild.classList.contains('sri-module-header')`),true,'Título antes dos filtros em '+id);
   await run('window.sriInstallMenuHelp()');
   const help=id==='priorities'?'#sri-priority-score-help':'#'+id+' .sri-menu-help-button';
   assert.equal(await run(`document.querySelectorAll('${help}').length`),1,'Uma ajuda por título em '+id);
   await run(`document.querySelector('${help}').dispatchEvent(new PointerEvent('pointerenter'))`);
   assert.equal(await run(`document.getElementById(document.querySelector('${help}').getAttribute('aria-controls')).matches(':popover-open')`),true,'Ajuda pelo mouse');
   await run(`document.querySelector('${help}').click()`);
   assert.equal(await run(`document.activeElement.id===document.querySelector('${help}').getAttribute('aria-controls')`),true,'Leitura e rolagem por teclado');
   assert.equal(await run(`document.activeElement.getBoundingClientRect().right<=innerWidth`),true,'Caixa dentro da tela');
   await run("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
   assert.equal(await run(`document.querySelector('${help}').getAttribute('aria-expanded')`),'false','Escape fecha a ajuda');

  }
  for(const selector of ['#overview .v114-journey','#sri-p03-go-history','.sri-p03-chart-nav']){
   assert.equal(await run(`[...document.querySelectorAll('${selector}')].every(el=>getComputedStyle(el).display==='none')`),true,'Bloco auxiliar oculto '+selector);
  }
  await run("window.switchTab('distribution');document.getElementById('v198-source-banner').className='v198-source-banner good';document.getElementById('v198-totals').innerHTML='<b>Totais atualizados</b>'");
  for(const id of ['dist-import-hint','v198-source-banner','v198-totals']){
   assert.equal(await run(`getComputedStyle(document.getElementById('${id}')).display`),'none','Bloco da distribuição oculto após atualização '+id);
  }
  assert.equal(await run("document.querySelector('#dist-pane-protocols .dist-table-wrap').getBoundingClientRect().height>0"),true,'Tabela operacional visível');
  await run("document.getElementById('dist-go-import').hidden=true");
  assert.equal(await run("getComputedStyle(document.querySelector('#distribution .dist-intro')).display"),'none','Sem faixa vazia após carregar a base');
  await run("window.switchTab('reports')");
  for(const [key,target]of [['period','sri-p03-integrated-reports'],['pdf','sri-layout-pdf'],['productivity','sri-p03-productivity'],['movements','sri-movement-panel']]){
   await run(`document.querySelector('#sri-report-tabs [data-layout-view="${key}"]').click()`);
   assert.equal(await run(`getComputedStyle(document.getElementById('${target}')).display!=='none'`),true,key+' visível');
   assert.equal(await run("document.querySelectorAll('#sri-reports-retorno > [role=tabpanel]:not(.sri-layout-panel-hidden)').length"),1,'Uma consulta por vez');
   assert.equal(await run("document.documentElement.scrollWidth<=innerWidth+5"),true,'Sem overflow em relatórios '+key+' '+width);
  }
  assert.equal(await run("document.querySelectorAll('#reports > [role=tabpanel]:not(.sri-layout-panel-hidden)').length"),1,'Uma operação de relatórios por vez');
  await run("document.getElementById('v55-prior-day-shortcut').click()");
  assert.equal(await run("document.querySelector('#sri-report-tabs [data-layout-view=pdf]').getAttribute('aria-selected')"),'true','Atalho de dias anteriores abre PDF');
  await run("window.sriShowReportSection('period')");
  assert.equal(await run("document.getElementById('saved-period').value"),'2026-11-27','Trocar abas preserva o filtro');
  await run("document.querySelector('#sri-report-tabs [data-layout-view=period]').dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}))");
  // Explicit focus exercises keyboard navigation independently of pointer focus behavior.
  await run("document.querySelector('#sri-report-tabs [data-layout-view=period]').focus();document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))");
  assert.equal(await run("document.activeElement.dataset.layoutView"),'pdf');
  await run("window.switchTab('details');document.getElementById('sri-quality-alerts-link').click()");
  assert.equal(await run("document.querySelector('.tab-content.active').id"),'v20-alerts');
  await run("document.querySelector('#sri-quality-return button').click()");
  assert.equal(await run("document.getElementById('v46-pane-records').classList.contains('active')"),true);
  await run("window.switchTab('distribution');document.querySelector('[data-dist-pane=history]').click()");
  assert.equal(await run("document.getElementById('sri-distribution-history').closest('.dist-pane').classList.contains('active')"),true);
  assert.equal(await run("getComputedStyle(document.querySelector('[data-dist-pane=followup]')).display"),'none','Acompanhamento ocultado');
  assert.equal(await run("getComputedStyle(document.getElementById('dist-pane-followup')).display"),'none');
  assert.equal(await run("document.getElementById('sri-cloud-treatment-refresh').parentElement.classList.contains('v110-entry-buttons')"),true,'Atualização reposicionada');
  await run("window.distPane('protocols');document.getElementById('sri-cloud-treatment-refresh').click()");
  assert.equal(await run('window.refreshClicks'),1,'Handler de atualização preservado');
  assert.equal(await run("getComputedStyle(document.getElementById('v194-from-distribution')).display"),'none');
  assert.equal(await run("getComputedStyle(document.getElementById('v20-goals-overview')).display"),'none');
  assert.equal(await run("getComputedStyle(document.querySelector('#overview > .v20-module-tabs')).display"),'none');
  assert.equal(await run("getComputedStyle(document.getElementById('sri-prd-analytics')).display"),'none');
  assert.equal(await run("getComputedStyle(document.getElementById('sri-prd-reports')).display"),'none');
  assert.equal(await run("getComputedStyle(document.querySelector('#reports .v194-report-block')).display"),'none');
  assert.equal(await run("getComputedStyle(document.getElementById('v57-last-import')).display"),'none');
  await run("window.switchTab('v20-settings');document.getElementById('sri-settings-monitor').click()");
  assert.equal(await run("getComputedStyle(document.getElementById('v20-settings-body')).display"),'none');
  await run("document.querySelector('#v20-settings [data-v20=settingsUsers]').click()");
  await page.waitFor("getComputedStyle(document.getElementById('v20-settings-body')).display!=='none'");
  await new Promise(resolve=>setTimeout(resolve,1100));
  assert.equal(await run("document.querySelectorAll('[data-layout-catalog]').length"),1,'Sem duplicação em remontagens');
  assert.equal(await run("document.querySelectorAll('#sri-report-tabs').length"),1);
  await run("document.body.dataset.sriOperatorView='history';window.sriInstallMenuHelp()");
  assert.equal(await run("document.querySelector('#v20-mine .sri-menu-help-button').getAttribute('aria-label')"),'Ajuda sobre Meu Histórico');
  await run("document.body.dataset.sriOperatorView='pending';window.sriInstallMenuHelp()");
  assert.equal(await run("document.querySelector('#v20-mine .sri-menu-help-button').getAttribute('aria-label')"),'Ajuda sobre Pendências anteriores');
  await run("window.sriInstallMenuHelp();window.sriInstallMenuHelp()");
  assert.equal(await run("document.querySelectorAll('#overview .sri-menu-help-button').length"),1,'Ajuda sem duplicação');

  await run("window.switchTab('import')");
  await page.waitFor("document.querySelectorAll('#sri-ic-tabs [role=tab]').length===4");
  assert.equal(await run("document.querySelectorAll('#sri-ic-tabs [role=tab]:not([hidden])').length"),4,'Quatro abas autorizadas');
  assert.equal(await run("document.getElementById('drop-sac').closest('[role=tabpanel]').id"),'sri-ic-retorno');
  assert.equal(await run("document.getElementById('ra-import-panel').closest('[role=tabpanel]').id"),'sri-ic-reanalise');
  await run("document.getElementById('sri-ic-tab-historico').click()");
  assert.equal(await run("document.querySelectorAll('#sri-ic-history-body tr').length"),2);
  await run("document.getElementById('sri-ic-op').value='reanalise';document.getElementById('sri-ic-op').dispatchEvent(new Event('change'))");
  assert.equal(await run("document.querySelectorAll('#sri-ic-history-body tr').length"),1);
  await run("document.getElementById('sri-ic-from').value='2026-12-03';document.getElementById('sri-ic-from').dispatchEvent(new Event('change'))");
  assert.equal(await run("document.querySelectorAll('#sri-ic-history-body tr').length"),0);
  await run("document.getElementById('sri-ic-tab-seguranca').click()");
  assert.equal(await run("document.getElementById('v42-backup-all').closest('[role=tabpanel]').id"),'sri-ic-seguranca');
  assert.equal(await run("document.getElementById('remove-active-extraction').closest('#sri-ic-sensitive').id"),'sri-ic-sensitive');
  assert.equal(await run("document.documentElement.scrollWidth<=innerWidth+5"),true,'Sem overflow na Central de Importações');
  await run("document.getElementById('sri-ic-tab-retorno').click();window.sriImportCenter.begin('retorno')");
  assert.equal(await run("window.sriImportCenter.begin('reanalise')"),false,'Trava entre operações');
  await run("window.pendingImport=window.sriImportCenter.confirmPreview('retorno',{total:5,newCount:2,existing:3,files:'SAC.csv / ATIVO.csv'});true");
  await page.waitFor("document.querySelector('#sri-ic-confirm[open]')");
  assert.equal(await run("document.querySelector('#sri-ic-confirm .sri-ic-preview').textContent.includes('5')"),true);
  await run("document.querySelector('#sri-ic-confirm button').click()");
  assert.equal(await run("window.pendingImport"),false,'Cancelar não confirma');
  await run("window.sriImportCenter.end('retorno')");
  assert.equal(await run("window.sriImportCenter.isBusy()"),false);
  assert.deepEqual(await run('window.layoutErrors'),[],'Sem erros de interface');
  await page.close();
  console.log('PASS organização dos módulos '+width+'px, navegação e preservação dos filtros.');
 }
} finally {await browser.close();}
