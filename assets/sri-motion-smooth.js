/* SRI — motion layer: presentation only. P2/G1/G2/G3/G4, Suave 1.5×. */
(function(){
'use strict';
if(!window.Element?.prototype.animate || !window.MutationObserver)return;
const reduce=matchMedia('(prefers-reduced-motion: reduce)'), easing='cubic-bezier(.22,.61,.36,1)';
const duration={page:975,bars:975,line:1200,counter:900,donut:1125};
const selectors={
 cards:'.section-heading,.go-head,.hero,.kpi-card,.ra-kpi,.viz-card,.ra-graph-card,.dist-kpi,.v20-stat,.v49-stat,.v20-panel,.dist-panel',
 horizontal:'.bar-fill,.ra-bar-fill,.go-focus-bar-fill,.v51-bar-fill',
 vertical:'.vbar-rect',
 lines:'.line-chart path[fill="none"],.ra-line-svg polyline,[data-ra-management-plot] svg polyline',
 points:'.line-chart circle[fill],.ra-line-svg circle,[data-ra-management-plot] svg circle',
 donuts:'.donut-visual circle[stroke-dasharray],.ra-donut-figure circle[stroke-dasharray],.dm-donut circle[stroke-dasharray],.v38-donut circle[stroke-dasharray]',
 numbers:'.kpi-value,.ra-kpi>b,.dist-kpi>strong,.donut-center>strong,.ra-donut-center>strong,.dm-donut-center>strong,.v49-stat>strong,.v20-stat>strong,.v3-stat>strong'
};
let active=null, epoch=0, queued=0;const seen=new WeakMap(),running=new Set(),counters=new Map();
const style=document.createElement('style');
style.textContent='.tab-content.active.fade-in{animation:none!important}.sri-motion-num{position:relative;color:transparent!important}.sri-motion-num::after{content:attr(data-sri-motion-text) / "";position:absolute;inset:0;color:var(--sri-motion-ink);text-align:inherit;pointer-events:none;font:inherit;letter-spacing:inherit;white-space:nowrap}@media(prefers-reduced-motion:reduce){.sri-motion-num{color:var(--sri-motion-ink)!important}.sri-motion-num::after{display:none!important}}';
document.head.append(style);
function visible(el){if(!el.isConnected||el.closest('[hidden],[aria-hidden="true"],dialog:not([open])'))return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth&&getComputedStyle(el).visibility!=='hidden'}
function mark(el,key){let m=seen.get(el);if(!m){m={};seen.set(el,m)}if(m[key]===epoch)return false;m[key]=epoch;return true}
function play(el,frames,ms,delay=0){if(reduce.matches)return;try{const a=el.animate(frames,{duration:ms,delay,easing,fill:'backwards'});running.add(a);a.onfinish=a.oncancel=()=>running.delete(a)}catch(_){}}
function clearCounter(el){const entry=counters.get(el);if(!entry)return;cancelAnimationFrame(entry.frame);counters.delete(el);el.classList.remove('sri-motion-num');el.removeAttribute('data-sri-motion-text');el.style.removeProperty('--sri-motion-ink')}
function stop(){for(const a of running)a.cancel();running.clear();for(const el of [...counters.keys()])clearCounter(el)}
function count(el){if(!mark(el,'number')||el.childElementCount||counters.has(el))return;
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
 queued=0;if(reduce.matches){stop();return}
 const root=document.querySelector('.tab-content.active');if(!root||!visible(root))return;
 if(active!==root){stop();active=root;epoch++;
 const targets=[...root.querySelectorAll(selectors.cards)].filter(visible).filter(el=>!el.parentElement?.closest(selectors.cards)).slice(0,10);
 targets.forEach((el,i)=>play(el,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],Math.round(duration.page*.58),Math.min(i,4)*Math.round(duration.page*.10)))}
 const find=(selector)=>[...root.querySelectorAll(selector)].filter(visible);
 for(const [sel,axis] of [[selectors.horizontal,'X'],[selectors.vertical,'Y']]){
 const list=find(sel);list.forEach((el,i)=>{if(!mark(el,'bar'))return;play(el,[{transform:'scale'+axis+'(0)',transformOrigin:axis==='X'?'left center':'center bottom'},{transform:'scale'+axis+'(1)',transformOrigin:axis==='X'?'left center':'center bottom'}],Math.round(duration.bars*.72),Math.min(i,4)*Math.round(duration.bars*.07))})}
 find(selectors.lines).forEach(el=>{if(!mark(el,'line'))return;let len;try{len=el.getTotalLength()}catch(_){}if(!(len>0))return;play(el,[{strokeDasharray:len+'px '+len+'px',strokeDashoffset:len+'px'},{strokeDasharray:len+'px '+len+'px',strokeDashoffset:'0px'}],duration.line)});
 find(selectors.points).forEach((el,i)=>{if(mark(el,'point'))play(el,[{opacity:0},{opacity:1}],180,Math.min(i,6)*150)});
 find(selectors.donuts).forEach((el,i)=>{if(!mark(el,'donut'))return;const dash=(el.getAttribute('stroke-dasharray')||'').trim().split(/[\s,]+/).map(Number);if(dash.length!==2||dash.some(v=>!Number.isFinite(v)||v<0))return;play(el,[{strokeDasharray:'0px '+(dash[0]+dash[1])+'px'},{strokeDasharray:dash.map(v=>v+'px').join(' ')}],Math.round(duration.donut*.7),Math.min(i,2)*Math.round(duration.donut*.15))});
 find(selectors.numbers).forEach(count)
}
function schedule(){if(!queued)queued=requestAnimationFrame(scan)}
const observer=new MutationObserver(records=>{if(records.some(r=>r.type==='childList'||(r.type==='attributes'&&!r.target.classList?.contains('sri-motion-num')&&(r.target.matches?.('.tab-content,.v49-pane,.dist-pane,[hidden]')||r.attributeName==='hidden'))))schedule()});
observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','aria-hidden']});
window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule,{passive:true});
reduce.addEventListener?.('change',()=>{if(reduce.matches)stop();else schedule()});
schedule();
})();