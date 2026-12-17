const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const csv=require('../assets/sri-ra-daily-csv.js'),hist=require('../assets/sri-ra-historical.js');
const header=["","NU_REGISTRO","PROTOCOLO","CD_OPERADOR","USUARIO DE REDE","DS_ASSUNTO","SUB_ASSUNTO","CD_USUARIO","DS_FILIAL","NM_PESSOA","NU_TELEFONE","WHATSAPP","DT REGISTRO ATENDIMENTO","DT_ATRIBUICAO","CONCLUIDO A TEMPO","DT_CONCLUSAO","DS_STATUS_SERVICO","DS_OBSERVACAO","DS_TRATATIVA","DS_RETORNO","DT_LIMITE","ESPECIALIDADE1","SUB_ESPECIALIDADE","ESPECIALIDADE2","CD_MEDICO","NM_MEDICO","CD_LOCAL","NM_LOCAL","CD_EXAME","DS_EXAME","DS_MOTIVO","DT_LIMITE_CONCLUSAO","FL_RETORNO_OUVIDORIA","VIA EMAIL?(OUVIDORIA)","TP_EMPRESA","COMPRA_CONVENIO","TURNO_RETORNO","CIDADE_CAPITAL","USUARIO_HIST_NIP","UF_PESSOA","DS_EMPRESA","DS_VENDEDOR","V_FL_AMEACA_NIP_LIMINAR","SAC_REINCIDENTE","V_FL_URGENCIA","V_FL_CLIENTE_ALTERADO","CANAL","CD_UF_PRESTADOR","NM_PESSOA_PRESTADOR","DS_TIPO_REDE","OPERADOR_CONCLUSAO","DATA_FINALIZACAO_OUVIDORIA\\SACNIP","CD_OPERADOR_SAC","DT_SAC","OPERADORA","TIPO_CONTATO","APOIO"];
const now=new Date('2026-12-17T19:00:00Z');
const make=(overrides={})=>header.map(k=>({...{'NU_REGISTRO':'1234567890','PROTOCOLO':'99999999999999999999','DS_STATUS_SERVICO':'NOVA','CONCLUIDO A TEMPO':'NAO ATENDIDA','DS_MOTIVO':'REANÁLISE DE SAC NDI','DS_ASSUNTO':'REANÁLISE DE SAC','SUB_ASSUNTO':'REANÁLISE DE SAC','DT REGISTRO ATENDIMENTO':'12/17/26','DT_SAC':'12/17/26 8:39','DT_LIMITE_CONCLUSAO':'12/21/26','CD_USUARIO':'00123','OPERADORA':'OPERADORA TESTE','UF_PESSOA':'SP','DS_FILIAL':'UNIDADE TESTE','NM_PESSOA':'DADO NÃO UTILIZADO'},...overrides}[k]||''));
const records=rows=>[['','',''],['SAC_EXPORTACAO'],header,...rows].map((values,i)=>({line:i+1,values}));
test('XLSX diário bruto do SIGO: título, coluna vazia, 56 cabeçalhos, datas textuais e identificador de registro',async()=>{
 const p=await csv.parseXlsxRows(records([make()]),'SAC_ROGERSOU_17122026160154.xlsx',()=>{},{now});
 assert.equal(p.total,1);assert.equal(p.rows.length,1);assert.equal(p.rows[0].protocol,'1234567890');
 assert.equal(p.rows[0].opened_at,'2026-12-17T08:39:00-03:00');assert.equal(p.rows[0].deadline_at,'2026-12-21T00:00:00-03:00');
 assert.equal(p.rows[0].source.Motivo,'REANÁLISE DE SAC NDI');assert.equal(p.rows[0].source['Status Fechamento'],'PENDENTE NO PRAZO');
 assert.equal(p.conversion.reference,'2026-12-17');assert.equal(p.incomplete,false);assert.ok(!JSON.stringify(p.rows).includes('DADO NÃO UTILIZADO'));
});
test('XLSX diário: datas como seriais do Excel e hora fracionária',async()=>{
 const day=(Date.UTC(2026,11,17)-Date.UTC(1899,11,30))/86400000;
 const p=await csv.parseXlsxRows(records([make({'DT REGISTRO ATENDIMENTO':String(day),'DT_SAC':String(day+(8*60+39)/1440),'DT_LIMITE_CONCLUSAO':String(day+4)})]),'SAC_TESTE_17122026160154.xlsx',()=>{},{now});
 assert.equal(p.rows[0].opened_at,'2026-12-17T08:39:00-03:00');assert.equal(p.rows[0].deadline_at,'2026-12-21T00:00:00-03:00');
});
test('histórico: divergência, origem desconhecida e ausência de abertura não excluem registros identificáveis',()=>{
 const line=(id,motive,date,outcome,h='')=>({line:1,v:hist.headers.map((_,i)=>({0:id,3:motive,6:date,7:h,16:outcome}[i]||''))});
 const result=hist.classify([line('1','REANÁLISE DE SAC','17/12/2026','PROCEDENTE'),line('1','REANÁLISE DE SAC','17/12/2026','IMPROCEDENTE'),line('2','OUTRO','',''),line('3','REANÁLISE DE SAC','ERRO','PROCEDENTE','17/12/2026 08:30:00'),line('','REANÁLISE DE SAC','17/12/2026','PROCEDENTE')],[]);
 assert.equal(result.unique.length,3);assert.equal(result.conflicts,1);assert.equal(result.unique.find(r=>r.id==='1').status,'');assert.equal(result.unique.find(r=>r.id==='2').date,'');assert.equal(result.unique.find(r=>r.id==='3').date,'2026-12-17');
 assert.equal(result.rows.filter(r=>r.excluded).length,1);
});
test('rota XLSX em sri-reanalise aciona conversor bruto a partir do cabeçalho real',async()=>{
 const src=fs.readFileSync(require.resolve('../assets/sri-reanalise.js'),'utf8');
 const start=src.indexOf('function decodeXML('),end=src.indexOf('/* Conferência pós-importação');
 const pre=src.slice(src.indexOf('const fields='),src.indexOf('const managers='));
 const escape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const col=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
 const xml='<worksheet><sheetData>'+records([make()]).map(({line,values})=>'<row r="'+line+'">'+values.map((v,i)=>v?'<c r="'+col(i)+line+'" t="inlineStr"><is><t>'+escape(v)+'</t></is></c>':'').join('')+'</row>').join('')+'</sheetData></worksheet>';
 const ctx={window:{sriRaDailyCsv:csv},distZipRead:async()=>async p=>p==='xl/worksheets/sheet1.xml'?xml:'',setTimeout,Date};vm.createContext(ctx);
 vm.runInContext(pre+src.slice(start,end)+'\nthis.parse=parse;',ctx);
 const res=await ctx.parse({name:'SAC_TESTE_17122026160154.xlsx',size:100});
 assert.equal(res.rows.length,1);assert.equal(res.rows[0].protocol,'1234567890');assert.equal(res.conversion.format,'XLSX bruto');
});