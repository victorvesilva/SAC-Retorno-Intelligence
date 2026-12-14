/* Evolução de improcedências por gerência: abertura, vínculo QF pela tratativa. */
(function(root){
'use strict';
const unknown='Gerência não identificada',legacy='legacy';
const day=v=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v)):'';
const shift=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const color=i=>['#2863bd','#17a39e','#e99432','#a05db0','#d45868','#567b42','#6270ce','#a57442'][i]||'hsl('+Math.round(i*137.508%360)+' 58% 42%)';
function entries(rows,index,qf){
 const out=[],seen=new Set();
 for(const r of rows){if(!qf.eligible(r)||!r.protocol||seen.has(String(r.protocol)))continue;const date=day(r.opened_at);if(!date)continue;seen.add(String(r.protocol));const link=qf.lookup(r,index);out.push({protocol:String(r.protocol),date,gerencia:link.linked&&link.gerente!=='Não identificado'?link.gerente:unknown,reason:r.reason_code||legacy,login:link.login});}
 return out;
}
function build(rows,index,qf,filter={},maxDay=day(Date.now())){
 const all=entries(rows,index,qf).filter(r=>r.date<=maxDay);
 const from=filter.from||shift(maxDay,-13),to=filter.to||maxDay;
 const invalid=from>to||to>maxDay||!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||!Number.isFinite(Date.parse(from))||!Number.isFinite(Date.parse(to))||(Date.parse(to)-Date.parse(from))/86400000>365;
 const period=invalid?[]:all.filter(r=>r.date>=from&&r.date<=to);
 const options=[...new Set(period.map(r=>r.gerencia))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 const selected=period.filter(r=>(!filter.manager||r.gerencia===filter.manager)&&(!filter.reason||r.reason===filter.reason));
 const dates=[];if(!invalid)for(let d=from;d<=to;d=shift(d,1))dates.push(d);
 const by=new Map();for(const r of selected){if(!by.has(r.gerencia))by.set(r.gerencia,new Map());const counts=by.get(r.gerencia);counts.set(r.date,(counts.get(r.date)||0)+1);}
 const series=[...by].map(([name,counts])=>({name,values:dates.map(d=>counts.get(d)||0),total:[...counts.values()].reduce((a,b)=>a+b,0)})).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'pt-BR')).map((s,i)=>({...s,color:color(i)}));
 return {from,to,invalid,options,dates,series,selected,total:selected.length,leader:series[0]||null};
}
/* Dimensões reais do painel. Períodos longos preservam a separação dos pontos com rolagem local. */
function dimensions(width,count){
 const viewport=Math.max(1,Math.floor(Number(width)||320));
 return {width:Math.max(viewport,Math.min(320,viewport),count>31?count*18+58:viewport),height:Math.max(150,Math.min(200,Math.round(150+(viewport-320)*0.045)))};
}
function svg(m,interactive=true,availableWidth=0){
 if(!m.series.length)return '<p>Nenhum registro encontrado para este indicador.</p>';
 const size=dimensions(availableWidth||680,m.dates.length),w=interactive?size.width:900,h=interactive?size.height:270,left=interactive?36:42,right=interactive?18:20,top=interactive?12:18,bottom=interactive?28:42,plotW=w-left-right,plotH=h-top-bottom,max=Math.max(1,...m.series.flatMap(s=>s.values)),step=Math.max(1,Math.ceil(max/4)),ceiling=step*4;
 const x=i=>left+(m.dates.length===1?plotW/2:i*plotW/(m.dates.length-1)),y=v=>top+plotH*(1-v/ceiling);
 const grid=Array.from({length:5},(_,i)=>'<line x1="'+left+'" y1="'+y(i*step)+'" x2="'+(w-right)+'" y2="'+y(i*step)+'" stroke="#d9e3ef"/><text x="'+(left-8)+'" y="'+(y(i*step)+4)+'" font-size="11" text-anchor="end" fill="#64748b">'+i*step+'</text>').join('');
 const interval=Math.max(1,Math.ceil(m.dates.length/(interactive?Math.max(2,Math.floor(plotW/55)):12)));
 const labels=m.dates.map((d,i)=>(i===m.dates.length-1||(i%interval===0&&(m.dates.length-1-i>=interval||i===0)))?'<text x="'+x(i)+'" y="'+(h-15)+'" text-anchor="middle" font-size="10" fill="#64748b">'+esc(d.slice(8,10)+'/'+d.slice(5,7))+'</text>':'').join('');
 const series=m.series.map(s=>'<polyline fill="none" stroke="'+s.color+'" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="'+s.values.map((v,i)=>x(i)+','+y(v)).join(' ')+'"/>'+s.values.map((v,i)=>v||m.dates.length===1?'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="4" fill="'+s.color+'" stroke="white" stroke-width="1.2"'+(interactive?' tabindex="0" role="button" style="cursor:pointer" data-ra-chart-kind="management" data-ra-chart-key="'+esc(JSON.stringify([s.name,m.dates[i]]))+'" aria-label="'+esc(s.name+' · '+m.dates[i]+' · '+v+' improcedências')+'"':'')+'><title>'+esc(s.name+' · '+m.dates[i]+': '+v)+'</title></circle>':'').join('')).join('');
 return '<svg viewBox="0 0 '+w+' '+h+'" '+(interactive?'width="'+w+'" height="'+h+'" style="width:'+w+'px;height:'+h+'px;max-width:none;display:block;flex:none"':'style="width:100%;display:block"')+' role="img" aria-label="Evolução diária de improcedências por gerência">'+grid+labels+series+'</svg>';
}
/* Observe the plot itself, not its outer grid or the viewport. Redraw only the SVG. */
function mount(host,m){
 if(!host)return ()=>{};
 let disposed=false,last=0,observer=null;
 const draw=()=>{if(disposed)return;const width=Math.floor(host.clientWidth||0);if(width<1||width===last)return;last=width;
  const focused=host.querySelector?.(':focus'),key=focused?.getAttribute?.('data-ra-chart-key'),scroll=host.scrollLeft||0;
  host.innerHTML=svg(m,true,width);host.scrollLeft=scroll;
  if(key){const target=Array.from(host.querySelectorAll('[data-ra-chart-key]')).find(el=>el.getAttribute('data-ra-chart-key')===key);target?.focus({preventScroll:true});}
 };
 draw();
 if(typeof root.ResizeObserver==='function'){observer=new root.ResizeObserver(draw);observer.observe(host);}
 else root.addEventListener?.('resize',draw);
 return ()=>{disposed=true;observer?.disconnect();root.removeEventListener?.('resize',draw);};
}
function legend(m){return '<div style="display:flex;flex-wrap:wrap;gap:8px 15px;margin:8px 0">'+m.series.map(s=>'<span style="display:inline-flex;align-items:center;gap:5px;font-size:11px;overflow-wrap:anywhere"><i style="width:10px;height:10px;background:'+s.color+';border-radius:50%;display:inline-block"></i>'+esc(s.name)+'</span>').join('')+'</div>';}
function report(m,context=''){
 const rank=m.series.map(s=>[s.name,s.total,m.total?Math.round(s.total*1000/m.total)/10:0]);
 return {operation:'SAC Reanálise',title:'Evolução de improcedências por gerência',context,generated:new Date().toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}),scope:'Data de abertura; gerência do login SIGO pela competência da tratativa. Protocolos únicos; sem soma de extrações.',sections:[{id:'management',title:'Improcedências por gerência',subtitle:'Volume de protocolos improcedentes, não taxa de erro sobre todas as aberturas.',kpis:[['Total de improcedências',m.total],['Maior concentração',m.leader?.name||'—'],['Participação (%)',m.leader&&m.total?Math.round(m.leader.total*1000/m.total)/10:0]],managementTrend:m,tables:[{name:'Ranking por gerência',headers:['Gerência','Quantidade','Participação (%)'],rows:rank},{name:'Evolução diária por gerência',headers:['Data de abertura','Gerência','Improcedências'],rows:m.dates.flatMap((d,i)=>m.series.map(s=>[d,s.name,s.values[i]]))}]}]};
}
const api={build,entries,day,svg,legend,report,unknown,legacy,dimensions,mount};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.sriRaManagement=api;
})(typeof window!=='undefined'?window:globalThis);
