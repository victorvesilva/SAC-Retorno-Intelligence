/* Conversão local da extração bruta SIGO para o contrato diário do SAC Reanálise. */
(function(root){
'use strict';
const fields=['Nº do Registro','Status Fechamento','Setor','Motivo','Assunto','SubAssunto','Data Abertura','Data Hora Abertura','Data Limite Conclusão','Data Conclusão','Código Usuário','Operadora','UF','Cidade Endereço'];
const extra=['Código Especialidade','Especialidade','Sub-Especialidade','CD_PROCEDIMENTO_EXAME','NM_PROCEDIMENTO','CD_PLANO','NM_PLANO','NM_PLANO_PAI','CD_PRESTADOR','NM_LOCAL','Sigla de rede'];
const required=['NU_REGISTRO','DS_STATUS_SERVICO','CONCLUIDO A TEMPO','DS_MOTIVO','DS_ASSUNTO','SUB_ASSUNTO','DT REGISTRO ATENDIMENTO','DT_SAC','DT_LIMITE_CONCLUSAO','DT_CONCLUSAO','CD_USUARIO','OPERADORA','UF_PESSOA','DS_FILIAL'];
const reasons=['REANÁLISE DE SAC','REANÁLISE DE SAC NDI','REANÁLISE DE SAC PPO'];
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[–—]/g,'-').trim().replace(/\s+/g,' ').toUpperCase();
const reasonMap=new Map(reasons.map(r=>[norm(r),r]));
const trim=s=>String(s??'').trim();
const maxSize=50*1024*1024, maxRows=150000;
const pad=n=>String(n).padStart(2,'0');
const dateLabel=s=>s?s.slice(0,10).split('-').reverse().join('/'):'—';
function decode(buffer){
 const bytes=new Uint8Array(buffer);
 if(bytes[0]===0xff&&bytes[1]===0xfe)return {text:new TextDecoder('utf-16le',{fatal:true}).decode(bytes),encoding:'UTF-16 LE'};
 if(bytes[0]===0xfe&&bytes[1]===0xff)return {text:new TextDecoder('utf-16be',{fatal:true}).decode(bytes),encoding:'UTF-16 BE'};
 try{return {text:new TextDecoder('utf-8',{fatal:true}).decode(bytes),encoding:'UTF-8'};}
 catch{return {text:new TextDecoder('windows-1252').decode(bytes),encoding:'Windows-1252'};}
}
// Aceita campos CSV entre aspas, aspas duplicadas e quebras de linha dentro de campos.
function* records(text,sep){
 let values=[],value='',quoted=false,closed=false,line=1,start=1;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){
   if(c==='"'){if(text[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}
   else{value+=c;if(c==='\n'||c==='\r'&&text[i+1]!=='\n')line++;}
   continue;
  }
  if(c===sep||c==='\r'||c==='\n'){
   values.push(value);value='';closed=false;
   if(c!==sep){if(c==='\r'&&text[i+1]==='\n')i++;yield {line:start,values};values=[];line++;start=line;}
  }else if(closed){
   if(c!==' '&&c!=='\t')throw Error('CSV inválido: caractere após aspas na linha '+line+'.');
  }else if(c==='"'&&value===''){quoted=true;}
  else value+=c;
 }
 if(quoted)throw Error('CSV inválido: campo entre aspas sem fechamento na linha '+start+'.');
 if(values.length||value!==''||closed)yield {line:start,values:[...values,value]};
}
function chooseSeparator(text){
 const initial=text.replace(/^\uFEFF/,'').split(/\r?\n/,1)[0];
 const candidates=[';','\t',','].map(sep=>{
  let head=[];try{head=records(initial,sep).next().value?.values||[];}catch{}
  return {sep,score:head.map(norm).filter(h=>required.includes(h)).length};
 }).sort((a,b)=>b.score-a.score);
 if(!candidates[0].score)throw Error('Cabeçalho CSV do SIGO não reconhecido.');
 return candidates[0].sep;
}
function dateValue(value,{requireTime=false,xlsx=false,date1904=false}={}){
 const s=trim(value);if(!s)return '';
 if(xlsx&&/^\d+(?:\.\d+)?$/.test(s)){
  const serial=Number(s),epoch=date1904?Date.UTC(1904,0,1):Date.UTC(1899,11,30);
  if(!Number.isFinite(serial)||serial<(date1904?0:61)||serial>2958465)throw Error('Data Excel inválida');
  // DT_SAC can legitimately be midnight (integer Excel serial).
  return new Date(epoch+Math.round(serial*86400)*1000).toISOString().slice(0,19).replace('T',' ');
 }
 let y,m,d,hh,mm,ss;
 // SIGO XLSX may expose US-style mm/dd/yy text; CSV retains its existing dd/mm/yyyy contract.
 let a=xlsx?s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/):null;
 if(a){[,m,d,y,hh,mm,ss]=a;y=String(2000+Number(y));}
 else {
 a=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
 if(a){[,d,m,y,hh,mm,ss]=a;if(xlsx&&+m>12&&+d<=12)[d,m]=[m,d];}else{
  a=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if(a){[,y,m,d,hh,mm,ss]=a;}else throw Error('Formato de data inválido');
 }
 }
 if(requireTime&&hh==null)throw Error('Horário de abertura ausente');
 const [Y,M,D,H,I,S]=[+y,+m,+d,+(hh||0),+(mm||0),+(ss||0)];
 const check=new Date(Date.UTC(Y,M-1,D));
 if(Y<1900||Y>9999||check.getUTCFullYear()!==Y||check.getUTCMonth()!==M-1||check.getUTCDate()!==D||H>23||I>59||S>59)throw Error('Data ou horário inválido');
 return String(Y).padStart(4,'0')+'-'+pad(M)+'-'+pad(D)+' '+pad(H)+':'+pad(I)+':'+pad(S);
}
function dayNow(now){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;}
function reference(filename,now){
 const current=dayNow(now);
 const m=String(filename).match(/(?:^|\D)(\d{2})(\d{2})(\d{4})(\d{2})(\d{2})(\d{2})(?=\.(?:csv|xlsx)$)/i);
 if(m){try{const day=dateValue(m[1]+'/'+m[2]+'/'+m[3]+' '+m[4]+':'+m[5]+':'+m[6],{requireTime:true}).slice(0,10);if(day<=current)return {day,origin:'nome da extração'};}catch{}}
 return {day:current,origin:'data do processamento'};
}
function sector(sub){
 const s=norm(sub);
 if(s==='REANALISE DE SAC'||s==='REANALISE DE SAC NDI'||s==='REANALISE DE SAC PPO')return 'SAC RETORNO';
 const m=trim(sub).match(/^REAN[AÁ]LISE\s*[–—-]\s*(.+)$/i);return m?trim(m[1]).replace(/\s+/g,' ').toUpperCase():'';
}
function status(service,atTime,closed,deadline,ref){
 const raw=norm(service),time=norm(atTime);
 const open=/^(NOVA|NOVO|ABERTA|ABERTO|PENDENTE|EM ANDAMENTO|EM ATENDIMENTO|EM TRATATIVA|ATRIBUIDA|ATRIBUIDO|EM ANALISE|EM PROCESSAMENTO|PENDENTE NO PRAZO|PENDENTE VENCIDO|PENDENTE FORA DO PRAZO|BACKLOG)$/.test(raw);
 const done=/^(CONCLUID[AO]|FINALIZAD[AO]|ENCERRAD[AO]|ATENDID[AO])(?: .*)?$/.test(raw);
 const onTime=['SIM','S','NO PRAZO','A TEMPO','CONCLUIDO NO PRAZO','ATENDIDA A TEMPO','ATENDIDO A TEMPO','ATENDIDA NO PRAZO','ATENDIDO NO PRAZO'].includes(time)||/^(CONCLUID[AO]|FINALIZAD[AO]|ENCERRAD[AO]|ATENDID[AO]) NO PRAZO$/.test(raw);
 const late=['NAO','N','FORA DO PRAZO','CONCLUIDO FORA DO PRAZO','ATENDIDA FORA DO PRAZO','ATENDIDO FORA DO PRAZO','ATENDIDA EM ATRASO','ATENDIDO EM ATRASO','NAO ATENDIDA A TEMPO','NAO ATENDIDO A TEMPO'].includes(time)||/^(CONCLUID[AO]|FINALIZAD[AO]|ENCERRAD[AO]|ATENDID[AO]) FORA DO PRAZO$/.test(raw);
 if((open&&closed)||(!open&&!done)||onTime&&late)return {error:'Situação SIGO sem correspondência segura'};
 if(done){
  if(onTime)return {value:'CONCLUIDO NO PRAZO'};
  if(late)return {value:'CONCLUIDO FORA DO PRAZO'};
  if(closed&&deadline)return {value:closed.slice(0,10)<=deadline.slice(0,10)?'CONCLUIDO NO PRAZO':'CONCLUIDO FORA DO PRAZO'};
  return {value:'CONCLUIDO',uncertain:true};
 }
 if(!deadline)return {value:'PENDENTE SEM PRAZO',uncertain:true};
 return {value:deadline.slice(0,10)<ref?'BACKLOG':'PENDENTE NO PRAZO'};
}
function incompleteText(v){const s=norm(v);return /LIMITE|EXCED|OMITID|TRUNCAD/.test(s)&&/EXPORT|VOLUME|REGISTROS|DADOS|LINHAS/.test(s);}
async function parse(file,onProgress=()=>{},options={}){
 if(!file||!(/\.csv$/i.test(file.name))||!file.size||file.size>maxSize)throw Error('Selecione um CSV de até 50 MB.');
 const decoded=decode(await file.arrayBuffer()),text=decoded.text.replace(/^\uFEFF/,'');
 if(text.includes('\u0000'))throw Error('Codificação CSV não reconhecida.');
 const sep=chooseSeparator(text);
 return parseRecords(records(text,sep),file.name,onProgress,options,{format:'CSV bruto',encoding:decoded.encoding});
}
function isRawHeader(values){const set=new Set(values.map(norm));return required.every(k=>set.has(k));}
async function parseXlsxRows(rows,filename,onProgress=()=>{},options={}){
 return parseRecords(rows,filename,onProgress,{...options,xlsx:true},{format:'XLSX bruto',encoding:'Excel'});
}
async function parseRecords(recordsList,filename,onProgress,options,format){
 const ref=reference(filename,options.now||new Date());
 const details={...format,reference:ref.day,referenceLabel:dateLabel(ref.day),referenceOrigin:ref.origin,excluded:0,ambiguous:0,invalid:0,noSector:0,noDeadline:0,statusUncertain:0,dayMismatch:0,minutePrecision:0,duplicates:0,issueRows:[],motives:{}};
 const found=new Map(),conflicts=new Set(),invalidIds=new Set();let header=null,map=null,total=0,eligible=0,incomplete=false;
 const mark=(line,id,reason)=>{if(details.issueRows.length<50)details.issueRows.push({line,protocol:/^\d{1,40}$/.test(id)?id:'',reason});};
 const motiveCounts=new Map();
 for(const record of recordsList){
  const values=record.values;
  if(!values.some(v=>trim(v)))continue;
  if(!header){
   if(options.xlsx&&!isRawHeader(values))continue; // Ignore SIGO title/blank rows above the header.
   header=values.map(norm);map=new Map();
   header.forEach((h,i)=>{if(h&&map.has(h)&&required.includes(h))throw Error('Coluna obrigatória duplicada: '+h+'.');if(h&&!map.has(h))map.set(h,i);});
   const missing=required.filter(k=>!map.has(k));if(missing.length)throw Error('Colunas ausentes no CSV bruto: '+missing.join(', ')+'.');
   continue;
  }
  total++;
  if(total>maxRows)throw Error('CSV excede o limite de 150.000 linhas. Solicite uma extração menor.');
  if(total%1000===0){onProgress(total);await new Promise(resolve=>setTimeout(resolve,0));}
  if(!options.xlsx&&values.length!==header.length){
   if(values.length<=3&&incompleteText(values.join(' '))){incomplete=true;total--;continue;}
   throw Error('CSV inconsistente na linha '+record.line+': '+values.length+' campos para '+header.length+' colunas.');
  }
  const get=k=>trim(values[map.get(k)]??''),rawReason=get('DS_MOTIVO'),motive=reasonMap.get(norm(rawReason)),id=get('NU_REGISTRO');
  if(!motive){
   if(!/^\d{1,40}$/.test(id)&&values.filter(v=>trim(v)).length<=3&&incompleteText(values.join(' '))){incomplete=true;total--;continue;}
   details.excluded++;if(/^REANALISE DE SAC\b/.test(norm(get('DS_ASSUNTO')))){details.ambiguous++;mark(record.line,id,'Assunto de Reanálise com motivo fora da lista');}
   const key=rawReason||'(Sem motivo)';motiveCounts.set(key,(motiveCounts.get(key)||0)+1);continue;
  }
  eligible++;
  try{
   if(!/^\d{1,40}$/.test(id))throw Error('Nº do Registro inválido');
   const dateOptions={xlsx:!!options.xlsx,date1904:!!options.date1904};
   const openingDate=dateValue(get('DT REGISTRO ATENDIMENTO'),dateOptions),opening=dateValue(get('DT_SAC'),{...dateOptions,requireTime:true}),deadline=dateValue(get('DT_LIMITE_CONCLUSAO'),dateOptions),closed=dateValue(get('DT_CONCLUSAO'),dateOptions);
   if(!openingDate||!opening)throw Error('Data ou hora de abertura ausente');
   const outcome=status(get('DS_STATUS_SERVICO'),get('CONCLUIDO A TEMPO'),closed,deadline,ref.day);
   if(outcome.error)throw Error(outcome.error);
   const unit=sector(get('SUB_ASSUNTO'));
   if(!unit){details.noSector++;mark(record.line,id,'Setor não identificado no SubAssunto');}
   if(!deadline){details.noDeadline++;mark(record.line,id,'Data limite de conclusão ausente');}
   if(outcome.uncertain)details.statusUncertain++;
   if(openingDate.slice(0,10)!==opening.slice(0,10)){details.dayMismatch++;mark(record.line,id,'Datas de abertura divergentes');}
   if(/\d{1,2}:\d{2}$/.test(get('DT_SAC')))details.minutePrecision++;
   const source=Object.fromEntries([...fields,...extra].map(k=>[k,'']));
   Object.assign(source,{'Nº do Registro':id,'Status Fechamento':outcome.value,Setor:unit,Motivo:motive,Assunto:get('DS_ASSUNTO'),SubAssunto:get('SUB_ASSUNTO'),'Data Abertura':openingDate,'Data Hora Abertura':opening,'Data Limite Conclusão':deadline,'Data Conclusão':closed,'Código Usuário':get('CD_USUARIO'),Operadora:get('OPERADORA'),UF:get('UF_PESSOA'),'Cidade Endereço':get('DS_FILIAL'),Especialidade:get('ESPECIALIDADE1'),'Sub-Especialidade':get('SUB_ESPECIALIDADE'),CD_PROCEDIMENTO_EXAME:get('CD_EXAME'),NM_PROCEDIMENTO:get('DS_EXAME'),NM_LOCAL:get('NM_LOCAL')});
   const obj={protocol:id,source,opened_at:opening.replace(' ','T')+'-03:00',deadline_at:deadline?deadline.replace(' ','T')+'-03:00':null};
   if(conflicts.has(id)||invalidIds.has(id))continue;
   const prev=found.get(id);
   if(prev){
    if([...fields,...extra].some(k=>prev.source[k]!==source[k])){conflicts.add(id);found.delete(id);mark(record.line,id,'Versões divergentes no CSV');}
    else details.duplicates++;
   }else found.set(id,obj);
  }catch(e){
   details.invalid++;
   if(/^\d{1,40}$/.test(id)){found.delete(id);invalidIds.add(id);}
   mark(record.line,id,e.message);
  }
 }
 if(!header)throw Error(options.xlsx?'Cabeçalho XLSX bruto do SIGO não reconhecido.':'CSV vazio.');
 if(found.size>10000)throw Error('A extração possui mais de 10.000 protocolos elegíveis. Solicite uma extração menor.');
 if(!total)throw Error('Extração sem registros.');
 details.motives=Object.fromEntries([...motiveCounts].sort((a,b)=>b[1]-a[1]).slice(0,20));
 return {rows:[...found.values()],eligible,conflicts:[...conflicts],total,incomplete:incomplete||total>=maxRows||details.ambiguous>0||details.invalid>0||conflicts.size>0,conversion:details};
}
function describe(d){
 if(!d)return '';
 const parts=[d.format+' convertido localmente: '+d.encoding+'. Referência '+d.referenceLabel+' ('+d.referenceOrigin+').'];
 if(d.excluded)parts.push(d.excluded+' linha(s) fora dos motivos elegíveis. Motivos: '+Object.entries(d.motives).map(([name,count])=>name+' ('+count+')').join('; ')+'.');
 if(d.ambiguous)parts.push(d.ambiguous+' linha(s) com assunto de Reanálise e motivo diferente, retidas para conferência.');
 if(d.invalid)parts.push(d.invalid+' linha(s) com identificação, data ou situação inválida, retidas para conferência.');
 if(d.duplicates)parts.push(d.duplicates+' repetição(ões) idêntica(s) ignorada(s).');
 if(d.noSector)parts.push(d.noSector+' linha(s) sem setor reconhecido.');
 if(d.noDeadline)parts.push(d.noDeadline+' linha(s) sem data limite.');
 if(d.statusUncertain)parts.push(d.statusUncertain+' linha(s) com classificação de prazo incompleta.');
 if(d.dayMismatch)parts.push(d.dayMismatch+' linha(s) com datas de abertura divergentes.');
 if(d.minutePrecision)parts.push(d.minutePrecision+' horário(s) de abertura com precisão de minutos.');
 return parts.join(' ');
}
const api={parse,parseXlsxRows,isRawHeader,describe,dateValue,sector,status,reference,fields,extra};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.sriRaDailyCsv=api;
})(globalThis);
