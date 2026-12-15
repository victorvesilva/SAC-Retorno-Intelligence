/* SRI — motion layer: presentation only. P2/G1/G2/G3/G4, Suave 1.5×. */
(function(){
'use strict';
if(!window.Element?.prototype.animate || !window.MutationObserver)return;
const reduce=matchMedia('(prefers-reduced-motion: reduce)'), easing='cubic-bezier(.22,.61,.36,1)';
const duration={page:975,bars:975,line:1200,counter:900,donut:1125};
const selectors={
 cards:'.section-heading,.go-head,.hero,.card,.go-focus-item,.kpi-card,.ra-kpi,.viz-card,.ra-graph-card,.dm-card,.dist-kpi,.v20-stat,.v49-stat,.v20-panel,.dist-panel,.v2-kpi,.v3-stat,.v47-kpi,.v48-kpi,.v51-kpi,.v52-stat,.v113-stat,.vop-kpi,.v38-card',
 horizontal:'.bar-fill,.ra-bar-fill,.go-focus-bar-fill,.go-age-fill,.v51-bar-fill,.dm-fill,.v49-fill,.v38-fill,.v3-bar>i,.ra-dash-productivity-track>span,.ra-progress-track>i,.vop-track>span,.sri-rpt-chart-track>span',
 stacks:'.dm-stack-track,.ra-bar-stack,.go-channel-track',
 vertical:'.vbar-rect,.projected-track,.ra-dash-column-bar',
 svgBars:'#v52-day-chart svg rect',
 lines:".line-chart :is(path,polyline)[fill=\"none\"],.trend-svg :is(path,polyline)[fill=\"none\"],.v3-trendchart :is(path,polyline)[fill=\"none\"],.v38-trend :is(path,polyline)[fill=\"none\"],.v51-trend :is(path,polyline)[fill=\"none\"],.ra-line-svg :is(path,polyline)[fill=\"none\"],#v47-chart svg :is(path,polyline)[fill=\"none\"],#v49-bko-trend svg :is(path,polyline)[fill=\"none\"],[data-ra-management-plot] svg :is(path,polyline)[fill=\"none\"],.vop-graphs svg :is(path,polyline)[fill=\"none\"]",
 points:".line-chart circle[fill]:not([fill=\"none\"]):not([stroke-dasharray]),.trend-svg circle[fill]:not([fill=\"none\"]):not([stroke-dasharray]),.v3-trendchart circle[fill]:not([fill=\"none\"]):not([stroke-dasharray]),.v38-trend circle[fill]:not([fill=\"none\"]):not([stroke-dasharray]),.v51-trend circle[fill]:not([fill=\"none\"]):not([stroke-dasharray]),.ra-line-svg circle[fill]:not([fill=\"none\"]):not([stroke-dasharray]),#v47-chart svg circle[fill]:not([fill=\"none\"]):not([stroke-dasharray]),#v49-bko-trend svg circle[fill]:not([fill=\"none\"]):not([stroke-dasharray]),[data-ra-management-plot] svg circle[fill]:not([fill=\"none\"]):not([stroke-dasharray]),.vop-graphs svg circle[fill]:not([fill=\"none\"]):not([stroke-dasharray])",
 donuts:'.donut-visual circle[stroke-dasharray],.ra-donut-figure circle[stroke-dasharray],.dm-donut circle[stroke-dasharray],.vop-graphs circle[stroke-dasharray]',
 cssDonuts:'.v38-donut',
 numbers:'.kpi-value,.ra-kpi>b,.dist-kpi>strong,.donut-center>strong,.ra-donut-center>strong,.dm-donut-center>strong,.v49-stat>strong,.v20-stat>strong,.v3-stat>strong,.v2-kpi>strong,.v47-kpi>strong,.v47-kpi>b,.v48-kpi>strong,.v48-kpi>b,.v51-kpi>b,.v52-stat>b,.v113-stat>b,.vop-kpi>strong,.go-focus-number,.v38-kpi>strong,.v38-kpi>b,.v38-hole>b,#dm-total,#dm-coverage,#dm-pending,#dm-opcount,#dm-risk'
};
let active=null, queued=0, lastY=window.scrollY, direction=0;const seen=new Set(),running=new Set(),counters=new Map();
const style=document.createElement('style');
style.textContent='.tab-content.active.fade-in{animation:none!important}.sri-motion-num{position:relative;color:transparent!important}.sri-motion-num::after{content:attr(data-sri-motion-text) / "";position:absolute;inset:0;color:var(--sri-motion-ink);text-align:inherit;pointer-events:none;font:inherit;letter-spacing:inherit;white-space:nowrap}@media(prefers-reduced-motion:reduce){.sri-motion-num{color:var(--sri-motion-ink)!important}.sri-motion-num::after{display:none!important}}';
document.head.append(style);
function visible(el){if(!el.isConnected||el.closest('[hidden],[aria-hidden="true"],dialog:not([open])'))return false;const r=el.getBoundingClientRect();const overlap=Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0));return r.width>0&&r.height>0&&overlap>=Math.min(40,r.height*.25)&&r.right>0&&r.left<innerWidth&&getComputedStyle(el).visibility!=='hidden'}
// Stable page/anchor/slot keys survive DOM replacement by filters and charts.
function fresh(root,selector,kind,svg=false){
 const slots=new Map(),entries=[];
 for(const el of root.querySelectorAll(selector)){
  if(kind==='card'&&el.querySelector(selectors.cards))continue;
  const anchor=el.closest('[id]')?.id||root.id;
  const slot=slots.get(anchor)||0;slots.set(anchor,slot+1);
  const key=JSON.stringify([root.id,kind,anchor,slot]);
  const target=svg?(el.closest('svg')||el):el;
  if(!visible(target)||seen.has(key))continue;
  seen.add(key);entries.push(el);
 }
 return entries;
}
function play(el,frames,ms,delay=0){if(reduce.matches)return;try{const a=el.animate(frames,{duration:ms,delay,easing,fill:'backwards'});running.add(a);a.onfinish=a.oncancel=()=>running.delete(a)}catch(_){}}
function clearCounter(el){const entry=counters.get(el);if(!entry)return;cancelAnimationFrame(entry.frame);counters.delete(el);el.classList.remove('sri-motion-num');el.removeAttribute('data-sri-motion-text');el.style.removeProperty('--sri-motion-ink')}
function stop(){for(const a of running)a.cancel();running.clear();for(const el of [...counters.keys()])clearCounter(el)}
function count(el){if(el.childElementCount||counters.has(el))return;
 const final=el.textContent.trim(),match=final.match(/^(-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?)(\s*%)?$/);if(!match)return;
 const v=Number(match[1].replace(/\./g,'').replace(',','.'));if(!Number.isFinite(v)||v===0)return;
 const decimal=match[1].split(',')[1]?.length||0,format=new Intl.NumberFormat('pt-BR',{useGrouping:match[1].includes('.'),minimumFractionDigits:decimal,maximumFractionDigits:decimal});
 const ink=getComputedStyle(el).color;if(!ink||ink==='transparent')return;
 el.style.setProperty('--sri-motion-ink',ink);el.dataset.sriMotionText=format.format(0)+(match[2]||'');el.classList.add('sri-motion-num');
 const entry={frame:0,start:performance.now()};counters.set(el,entry);
 const tick=now=>{if(reduce.matches||!el.isConnected||el.textContent.trim()!==final){clearCounter(el);return}const p=Math.min(1,(now-entry.start)/duration.counter);if(p>=1){clearCounter(el);return}el.dataset.sriMotionText=format.format(v*(1-Math.pow(1-p,3)))+(match[2]||'');entry.frame=requestAnimationFrame(tick)};
 entry.frame=requestAnimationFrame(tick)
}
function scan(){
 queued=0;const movement=direction;let down=movement>0;direction=0;
 const login=document.getElementById('v20-login');
 if(login&&!login.hidden){stop();active=null;seen.clear();lastY=window.scrollY;return}
 const root=document.querySelector('.tab-content.active');
 if(!root)return;
 if(active!==root){stop();active=root;lastY=window.scrollY;return}
 if(!visible(root))return;
 if(reduce.matches){stop();return}
 // Static on load and on filter/render updates; consume only on actual scrolling.
 // First downward visibility animates once; upward visibility stays static.
 if(movement===0||active!==root)return;
 const cards=fresh(root,selectors.cards,'card');
 const horizontal=fresh(root,selectors.horizontal,'bar-x');
 const vertical=fresh(root,selectors.vertical,'bar-y');
 const stacks=fresh(root,selectors.stacks,'stack');
 const svgBars=fresh(root,selectors.svgBars,'svg-bar',true);
 const cssDonuts=fresh(root,selectors.cssDonuts,'css-donut');
 const lines=fresh(root,selectors.lines,'line',true);
 const points=fresh(root,selectors.points,'point',true);
 const donuts=fresh(root,selectors.donuts,'donut',true);
 const numbers=fresh(root,selectors.numbers,'number');
 if(!down)return;
 cards.forEach((el,i)=>play(el,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],Math.round(duration.page*.58),Math.min(i,4)*Math.round(duration.page*.10)));
 for(const [list,axis] of [[horizontal,'X'],[vertical,'Y']]){
 list.forEach((el,i)=>play(el,[{transform:'scale'+axis+'(0)',transformOrigin:axis==='X'?'left center':'center bottom'},{transform:'scale'+axis+'(1)',transformOrigin:axis==='X'?'left center':'center bottom'}],Math.round(duration.bars*.72),Math.min(i,4)*Math.round(duration.bars*.07)))}
 stacks.forEach(el=>play(el,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],duration.bars));
 svgBars.forEach((el,i)=>play(el,[{transform:'scaleY(0)',transformBox:'fill-box',transformOrigin:'center bottom'},{transform:'scaleY(1)',transformBox:'fill-box',transformOrigin:'center bottom'}],duration.bars,Math.min(i,4)*50));
 cssDonuts.forEach(el=>play(el,[{clipPath:'circle(0% at 50% 50%)'},{clipPath:'circle(72% at 50% 50%)'}],duration.donut));
 lines.forEach(el=>{if(el.getAttribute('stroke-dasharray')){play(el,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],duration.line);return}let len;try{len=el.getTotalLength()}catch(_){}if(!(len>0))return;play(el,[{strokeDasharray:len+'px '+len+'px',strokeDashoffset:len+'px'},{strokeDasharray:len+'px '+len+'px',strokeDashoffset:'0px'}],duration.line)});
 points.forEach((el,i)=>play(el,[{opacity:0},{opacity:1}],180,Math.min(i,6)*150));
 donuts.forEach((el,i)=>{const dash=(el.getAttribute('stroke-dasharray')||'').trim().split(/[\s,]+/).map(Number);if(dash.length!==2||dash.some(v=>!Number.isFinite(v)||v<0))return;play(el,[{strokeDasharray:'0px '+(dash[0]+dash[1])+'px'},{strokeDasharray:dash.map(v=>v+'px').join(' ')}],Math.round(duration.donut*.7),Math.min(i,2)*Math.round(duration.donut*.15))});
 numbers.forEach(count)
}
function schedule(){if(!queued)queued=requestAnimationFrame(scan)}
function onScroll(){const y=window.scrollY;const delta=y-lastY;lastY=y;if(delta!==0)direction=Math.sign(delta);schedule()}
const observer=new MutationObserver(records=>{if(records.some(r=>r.type==='childList'||(r.type==='attributes'&&!r.target.classList?.contains('sri-motion-num')&&(r.target.matches?.('.tab-content,.v49-pane,.dist-pane,#v20-login,[hidden]')||r.attributeName==='hidden'))))schedule()});
observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','aria-hidden']});
window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',schedule,{passive:true});
reduce.addEventListener?.('change',()=>{if(reduce.matches)stop();else schedule()});
schedule();
})();