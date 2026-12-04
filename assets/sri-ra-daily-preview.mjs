import {AREA_FIELDS,areaKey,buildAreaIndex,reviewAreas} from './sri-ra-import-areas.mjs';

const REQUIRED=['Nº do Registro','STATUS',...AREA_FIELDS];
export async function readDailyWorkbook(file,{readZip,cellValues,tags}){
 if(!/\.xlsx$/i.test(file.name)||file.size>50*1024*1024)throw Error('Selecione um XLSX de até 50 MB.');
 const read=await readZip(file);
 const workbook=await read('xl/workbook.xml'),rels=await read('xl/_rels/workbook.xml.rels');
 if(!workbook||!rels)throw Error('Estrutura do arquivo Excel inválida.');
 const xmlDoc=s=>{const d=new DOMParser().parseFromString(s,'application/xml');if(d.querySelector('parsererror'))throw Error('XML inválido no arquivo Excel.');return d;};
 const sheet=[...xmlDoc(workbook).getElementsByTagNameNS('*','sheet')].find(s=>areaKey(s.getAttribute('name'))==='BASE');
 if(!sheet)throw Error('A aba BASE não foi encontrada.');
 const rid=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||sheet.getAttribute('r:id');
 const rel=[...xmlDoc(rels).getElementsByTagNameNS('*','Relationship')].find(x=>x.getAttribute('Id')===rid);
 const target=rel?.getAttribute('Target')||'';
 const path=target.startsWith('/')?target.slice(1):'xl/'+target;
 if(!/^xl\/worksheets\/sheet\d+\.xml$/.test(path))throw Error('Referência inválida da aba BASE.');
 const xml=await read(path),shared=await read('xl/sharedStrings.xml');
 if(!xml)throw Error('Conteúdo da aba BASE não encontrado.');
 const ss=shared?Array.from(shared.matchAll(/<(?:[\w.-]+:)?si\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?si\s*>/g),m=>tags(m[1],'t').join('')):[];
 let header=null;const rows=[];
 for(const m of xml.matchAll(/<(?:[\w.-]+:)?row\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?row\s*>/g)){
  const values=cellValues(m[1],ss);
  if(!header){if(!values.some(v=>areaKey(v)===areaKey(REQUIRED[0])))continue;header=values.map(v=>String(v??'').trim());const missing=REQUIRED.filter(k=>!header.some(h=>areaKey(h)===areaKey(k)));if(missing.length)throw Error('Colunas ausentes: '+missing.join(', '));continue;}
  const data=Object.fromEntries(header.map((k,i)=>[k,String(values[i]??'').trim()]).filter(([k])=>k));
  const protocol=String(data[header.find(k=>areaKey(k)===areaKey(REQUIRED[0]))]??'').trim();
  if(!protocol)continue;
  rows.push({protocol,source:data});
 }
 if(!header)throw Error('Cabeçalho da aba BASE não localizado.');
 if(!rows.length)throw Error('Nenhum protocolo encontrado na aba BASE.');
 return rows;
}
export function reviewDailyRows(rows,currentRows,catalog){
 const index=buildAreaIndex(catalog),current=new Map(currentRows.map(r=>[String(r.protocol),r])),groups=new Map();
 for(const row of rows){if(!groups.has(row.protocol))groups.set(row.protocol,[]);groups.get(row.protocol).push(row);}
 const result=[];
 for(const [protocol,group] of groups){
  const duplicate=group.length>1;
  const conflict=duplicate&&new Set(group.map(r=>JSON.stringify(r.source))).size>1;
  for(const row of conflict?group:[group[0]]){
   const prior=current.get(protocol);
   result.push({...row,duplicate,conflict,exists:!!prior,protected:!!(prior?.treated_at||prior?.assigned_to),review:reviewAreas(row.source,prior,index)});
  }
 }
 return {total:rows.length,unique:groups.size,duplicates:[...groups.values()].filter(g=>g.length>1).length,rows:result};
}

export function buildConfirmation(report,choices,catalog){
 const valid=new Set(catalog.map(a=>a.code)),confirmed=[],blocked=new Set(),pending=[];
 for(const row of report.rows){
  if(row.conflict){blocked.add(row.protocol);continue;}
  const areas={};
  for(const f of row.review.fields){
   const choice=choices.get(row.protocol+'|'+f.field);
   if(f.issue){
    if(choice==='preserve')continue;
    const code=choice==='accept'?f.incoming.area?.code:choice?.startsWith('area:')?choice.slice(5):null;
    if(!valid.has(code)){pending.push({protocol:row.protocol,field:f.field});continue;}
    areas[f.field]=code;
   }else if(f.action==='accept'&&valid.has(f.proposedCode))areas[f.field]=f.proposedCode;
  }
  confirmed.push({protocol:row.protocol,areas});
 }
 return {confirmed,blocked:[...blocked],pending};
}

export function installDailyPreview(root,{getAreas,getRows,readZip,cellValues,tags,dayKey,isAuthorized}){
 if(!root||root.querySelector('#ra-daily-preview')||!window.sriLocalDemoClient)return;
 const section=document.createElement('section');section.id='ra-daily-preview';section.className='dist-panel ra-daily-panel';
 section.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h3 style="margin:0">Importar planilha de tratativas</h3><p class="v20-muted">Homologação · conferência da aba BASE e das três classificações de área.</p></div><span class="mini-pill">HOMOLOGAÇÃO LOCAL</span></div><p role="note" style="padding:10px;background:#fff3cd;color:#664d03;border-radius:8px">Homologação local: as classificações confirmadas ficam no navegador, por período. Nenhuma informação é enviada ao Supabase. Utilize dados fictícios ou anonimizados.</p><div class="ra-filter-grid ra-daily-fields"><label class="v20-field">Período de referência<input type="date" id="ra-daily-period"></label><label class="v20-field">Atualização Manual de Status<input type="file" id="ra-daily-file" accept=".xlsx"></label><button type="button" class="dist-btn primary" id="ra-daily-check">Conferir planilha</button></div><p id="ra-daily-msg" role="status" aria-live="polite"></p><p id="ra-daily-saved" class="v20-muted" role="status"></p><div id="ra-daily-results"></div>';
 const anchor=root.querySelector('#ra-dashboard');root.insertBefore(section,anchor||null);
 const $=id=>section.querySelector('#'+id), period=$('ra-daily-period');period.value=dayKey(Date.now());
 const labels={AREA_NAO_CADASTRADA:'Área não cadastrada',AREA_AMBIGUA:'Área ambígua',DIVERGENCIA_COM_SISTEMA:'Divergência com o sistema'};
 let latest=null;
 const storageKey='sri_demo_ra_daily_confirm_v2';
 const readSaved=()=>{const raw=localStorage.getItem(storageKey);return raw?JSON.parse(raw):{};};
 function savedNotice(){try{const saved=readSaved()[period.value];$('ra-daily-saved').textContent=saved?'Conferência local confirmada: '+Object.keys(saved.protocols||{}).length+' protocolo(s) neste período · '+new Date(saved.at).toLocaleString('pt-BR'):'Nenhuma conferência confirmada para este período.';}catch(e){$('ra-daily-saved').textContent='Não foi possível consultar o histórico local: '+e.message;}}
 function invalidate(){latest=null;$('ra-daily-results').replaceChildren();$('ra-daily-msg').textContent='';savedNotice();}
 period.onchange=invalidate;$('ra-daily-file').onchange=invalidate;savedNotice();
 const elt=(tag,value)=>{const node=document.createElement(tag);node.textContent=String(value??'');return node;};
 function show(report,catalog,date){
  const target=$('ra-daily-results');target.replaceChildren();
  const flagged=report.rows.filter(r=>r.conflict||r.review.requiresReview),issues=report.rows.flatMap(r=>r.review.fields.filter(f=>f.issue));
  const summary=document.createElement('div');summary.className='ra-kpis';
  for(const [label,value] of [['Linhas lidas',report.total],['Protocolos distintos',report.unique],['Protocolos repetidos',report.duplicates],['Alertas de área',issues.length],['Protocolos com alerta',new Set(flagged.map(r=>r.protocol)).size]]){
   const card=document.createElement('div');card.className='ra-kpi';card.append(elt('span',label),elt('b',value));summary.append(card);
  }target.append(summary);
  target.append(elt('p','Período conferido: '+date+' · Campos vazios preservam dados existentes. Protocolos duplicados divergentes permanecem bloqueados.'));
  const label=document.createElement('label');label.className='v20-field';label.append(elt('span','Exibir'));const filter=document.createElement('select');
  for(const [v,t] of [['issues','Somente divergências'],['all','Todos os protocolos']]){const op=elt('option',t);op.value=v;filter.append(op);}label.append(filter);target.append(label);
  const scroll=document.createElement('div');scroll.className='table-scroll';scroll.style.maxHeight='580px';target.append(scroll);
  const table=document.createElement('table');table.className='v20-table';scroll.append(table);
  const head=document.createElement('thead'),hr=document.createElement('tr');for(const t of ['Protocolo','Campo','Importado','Atual no sistema','Conferência','Classificação / decisão'])hr.append(elt('th',t));head.append(hr);table.append(head);const body=document.createElement('tbody');table.append(body);
  const choices=new Map();
  function render(){
   body.replaceChildren();const displayed=filter.value==='all'?report.rows:flagged;
   for(const [ri,row] of displayed.entries()){
    for(const f of row.review.fields){
     if(filter.value==='issues'&&!row.conflict&&!f.issue)continue;
     const tr=document.createElement('tr');const current=f.prior.area?f.prior.area.code+' · '+f.prior.area.name:f.prior.raw||'—';
     const imported=f.incoming.raw||'—';const status=row.conflict?'Duplicidade divergente':f.issue?labels[f.issue]:f.action==='preserve'?'Vazio · preservar':f.incoming.area.code+' · reconhecida';
     for(const t of [row.protocol,f.field,imported,current,status])tr.append(elt('td',t));
     const action=document.createElement('td');
     if(row.conflict){action.textContent='Bloqueado · revisar linhas duplicadas';}
     else if(f.issue){
      const id=row.protocol+'|'+f.field,select=document.createElement('select');select.className='ra-daily-select';select.setAttribute('aria-label','Decisão de '+f.field+' para '+row.protocol);
      const opts=[['','Selecione uma ação'],['preserve','Manter valor atual']];if(f.incoming.area)opts.push(['accept','Aceitar área importada']);
      for(const a of [...catalog].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true,sensitivity:'base'})||a.code.localeCompare(b.code,'pt-BR')))opts.push(['area:'+a.code,a.code+' - '+a.name]);
      for(const [v,t] of opts){const opt=elt('option',t);opt.value=v;select.append(opt);}select.value=choices.get(id)||'';select.disabled=committed;select.onchange=()=>{choices.set(id,select.value);update();};action.append(select);
     }else action.textContent=f.action==='preserve'?'Preservar':'Validado';
     tr.append(action);body.append(tr);
    }
   }
   if(!body.children.length){const tr=document.createElement('tr'),td=elt('td','Nenhuma divergência para exibir.');td.colSpan=6;tr.append(td);body.append(tr);}
  }
  const actions=document.createElement('div');actions.className='ra-daily-actions';const footer=elt('p','');footer.className='v20-muted';footer.setAttribute('role','status');const confirmBtn=elt('button','Confirmar alterações');confirmBtn.type='button';confirmBtn.className='dist-btn primary';actions.append(footer,confirmBtn);target.append(actions);
  let committed=false;
  function update(){const plan=buildConfirmation(report,choices,catalog);footer.textContent=committed?'Alterações confirmadas localmente.':plan.pending.length+' decisão(ões) pendente(s) · '+plan.blocked.length+' protocolo(s) bloqueado(s) por duplicidade · '+plan.confirmed.length+' protocolo(s) elegível(is).';confirmBtn.disabled=committed||plan.pending.length>0||!plan.confirmed.length;}
  confirmBtn.onclick=()=>{
   if(!isAuthorized()||!window.sriLocalDemoClient||period.value!==date||committed)return;
   const plan=buildConfirmation(report,choices,catalog);if(plan.pending.length||!plan.confirmed.length)return;
   const dialog=document.createElement('dialog');dialog.className='ra-modal ra-daily-dialog';dialog.setAttribute('aria-labelledby','ra-daily-confirm-title');
   dialog.innerHTML='<div class="ra-modal-heading"><div><h3 id="ra-daily-confirm-title">Confirmar classificações</h3><p class="v20-muted">Gravação local de homologação · sem alterações na produção.</p></div></div><p class="ra-daily-confirm-summary"></p><div class="ra-modal-actions"><button class="dist-btn" type="button" data-cancel>Voltar</button><button class="dist-btn primary" type="button" data-confirm>Confirmar alterações</button></div><p role="alert" data-error></p>';
   dialog.querySelector('.ra-daily-confirm-summary').textContent='Período '+date+': '+plan.confirmed.length+' protocolo(s) serão confirmados. '+plan.blocked.length+' protocolo(s) com duplicidade divergente permanecerão bloqueados. Campos vazios e decisões de preservar não serão sobrescritos.';
   section.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
   dialog.querySelector('[data-confirm]').onclick=()=>{
    if(!isAuthorized()||!window.sriLocalDemoClient||period.value!==date||committed){dialog.close();return;}
    try{const history=readSaved(),previous=history[date]?.protocols||{},protocols=Object.assign(Object.create(null),previous);for(const row of plan.confirmed){protocols[row.protocol]={...(Object.hasOwn(protocols,row.protocol)?protocols[row.protocol]:{}),...row.areas};}const reporting=Object.assign(Object.create(null),history[date]?.reporting||{});
    const importedByProtocol=new Map(report.rows.filter(r=>!r.conflict).map(r=>[r.protocol,r.source]));
    const fields=['Operadora','Motivo','Status Fechamento','STATUS','MOTIVO DE IMPROCEDENCIA','LOGIN SIGO QUE FEZ ABERTURA SAC REANALISE','OBSERVAÇÃO'];
    for(const row of plan.confirmed){
     const raw=importedByProtocol.get(row.protocol)||{},prior=Object.hasOwn(reporting,row.protocol)?reporting[row.protocol]:{},values={...prior};
     for(const field of fields){const key=Object.keys(raw).find(k=>areaKey(k)===areaKey(field)||(field==='OBSERVAÇÃO'&&/^OBSERVAC(?:AO|OES)(?:\s|$)/.test(areaKey(k))));const value=key===undefined?'':String(raw[key]??'').trim();if(value)values[field]=value;}
     reporting[row.protocol]=values;
    }
    history[date]={at:new Date().toISOString(),protocols,reporting};localStorage.setItem(storageKey,JSON.stringify(history));window.dispatchEvent(new CustomEvent('sri-ra-local-confirmed',{detail:{date}}));committed=true;dialog.close();target.querySelectorAll('tbody select').forEach(el=>el.disabled=true);update();savedNotice();$('ra-daily-msg').textContent='Classificações confirmadas no navegador e disponíveis nos relatórios complementares do período. Nenhuma alteração foi enviada ao banco.';}
    catch(e){dialog.querySelector('[data-error]').textContent='Não foi possível salvar localmente: '+e.message;}
   };dialog.showModal();
  };
  filter.onchange=render;render();update();
 }
 $('ra-daily-check').onclick=async()=>{
  if(!isAuthorized())return;const file=$('ra-daily-file').files?.[0],date=period.value,msg=$('ra-daily-msg'),button=$('ra-daily-check');
  if(!file||!date){msg.textContent='Selecione a planilha e o período.';return;}
  button.disabled=true;msg.textContent='Lendo a aba BASE localmente…';$('ra-daily-results').replaceChildren();
  try{const catalog=getAreas().slice(),rows=await readDailyWorkbook(file,{readZip,cellValues,tags});if(!section.isConnected||!isAuthorized()||period.value!==date||$('ra-daily-file').files?.[0]!==file)return;const saved=readSaved()[date]?.protocols||{};const prior=new Map(getRows().map(r=>[String(r.protocol),r]));for(const [protocol,areas] of Object.entries(saved)){const old=prior.get(protocol)||{protocol,source:{}};prior.set(protocol,{...old,source:{...old.source,...areas},area_code:areas[AREA_FIELDS[2]]||old.area_code});}latest=reviewDailyRows(rows,[...prior.values()],catalog);show(latest,catalog,date);msg.textContent='Conferência concluída. Revise as divergências e confirme as alterações.';}
  catch(e){msg.textContent=String(e?.message||e);}finally{button.disabled=false;}
 };
}
