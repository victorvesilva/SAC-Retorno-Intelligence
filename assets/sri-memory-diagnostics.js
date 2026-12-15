/* Fase 9.6 — diagnóstico local, exclusivo da demonstração e opt-in (?perf=1).
 * Não registra dados operacionais, nomes de arquivos, protocolos, usuários ou credenciais.
 * Sem persistência ou transmissão; amostras limitadas. O heap JS não é Memory Commitment. */
(() => {
'use strict';
if(!/^(?:localhost|127\.0\.0\.1|sac-intelligence-.+-sac-retorno-intelligence\.vercel\.app)$/.test(location.hostname))return;
if(new URLSearchParams(location.search).get('perf')!=='1')return;
const LIMIT=900,INTERVAL=1000;
const marks=['início','após login','antes da importação','após importação','após navegação','antes do logout','após logout','medição manual','fim'];
let rows=[],timer=null,started=0,skipped=0;
const heap=()=>{const n=performance.memory?.usedJSHeapSize;return Number.isFinite(n)?n:null;};
function record(label,commitment=null){
 if(rows.length>=LIMIT){skipped++;stop();paint();return;}
 rows.push({elapsedMs:Math.round(performance.now()-started),label,jsHeapBytes:heap(),memoryCommitmentMB:Number.isFinite(commitment)&&commitment>=0?commitment:null});
 paint();
}
function stop(){if(timer!==null){clearInterval(timer);timer=null;}paint();}
function paint(){if(!status)return;const valid=rows.filter(r=>r.jsHeapBytes!==null);const first=valid[0]?.jsHeapBytes,last=valid.at(-1)?.jsHeapBytes,peak=valid.length?Math.max(...valid.map(r=>r.jsHeapBytes)):null;const mb=v=>v==null?'indisponível':(v/1048576).toFixed(1)+' MiB';status.textContent=(timer!==null?'Gravando':'Parado')+' · '+rows.length+'/'+LIMIT+' amostras | Heap JS inicial: '+mb(first)+' · pico amostrado: '+mb(peak)+' · atual: '+mb(last)+(skipped?' · limite atingido':'');startBtn.disabled=timer!==null;stopBtn.disabled=timer===null;exportBtn.disabled=!rows.length;markBtn.disabled=!rows.length;}
const panel=document.createElement('details');panel.id='sri-memory-diagnostic';panel.open=true;panel.setAttribute('aria-label','Diagnóstico de memória HML');panel.style.cssText='position:fixed;z-index:2147483000;right:12px;bottom:12px;width:min(380px,calc(100vw - 24px));background:#fff;color:#18335d;border:1px solid #b8c9e1;border-radius:9px;padding:10px;box-shadow:0 4px 18px #0002;font:12px/1.4 system-ui,sans-serif';
panel.innerHTML='<summary style="cursor:pointer;font-weight:700">Diagnóstico de memória · HML</summary><p style="margin:8px 0">Heap JS amostrado a cada segundo. Não equivale ao Memory Commitment; picos síncronos podem não ser capturados.</p><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" data-start>Iniciar</button><button type="button" data-stop>Parar</button><button type="button" data-export>Exportar JSON</button><button type="button" data-clear>Limpar</button></div><p data-status role="status"></p><label>Marco <select data-label></select></label><label style="display:block;margin:6px 0">Memory Commitment (MB, opcional)<input data-commitment type="number" min="0" step="0.1" style="width:100%" placeholder="Valor do gerenciador de tarefas"></label><button type="button" data-mark>Registrar marco</button>';
const status=panel.querySelector('[data-status]'),startBtn=panel.querySelector('[data-start]'),stopBtn=panel.querySelector('[data-stop]'),exportBtn=panel.querySelector('[data-export]'),markBtn=panel.querySelector('[data-mark]'),select=panel.querySelector('[data-label]'),input=panel.querySelector('[data-commitment]');
for(const name of marks){const option=document.createElement('option');option.value=name;option.textContent=name;select.append(option);}
startBtn.onclick=()=>{if(timer!==null)return;rows=[];skipped=0;started=performance.now();timer=setInterval(()=>record('amostra'),INTERVAL);record('início');};
stopBtn.onclick=()=>{if(timer===null)return;record('fim');stop();};
panel.querySelector('[data-clear]').onclick=()=>{stop();rows=[];skipped=0;paint();};
markBtn.onclick=()=>{if(!rows.length)return;const raw=input.value.trim(),n=raw===''?null:Number(raw);if(n!==null&&(!Number.isFinite(n)||n<0)){input.reportValidity();return;}record(marks.includes(select.value)?select.value:'medição manual',n);input.value='';};
exportBtn.onclick=()=>{if(!rows.length)return;const blob=new Blob([JSON.stringify({schema:1,environment:'HML',metric:'performance.memory.usedJSHeapSize',samplingIntervalMs:INTERVAL,maxSamples:LIMIT,truncated:skipped>0,samples:rows},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='sri-memory-hml.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
document.body.append(panel);paint();
})();
