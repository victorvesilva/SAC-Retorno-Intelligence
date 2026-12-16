const test=require('node:test');
const assert=require('node:assert/strict');
const parser=require('../assets/sri-ra-daily-csv.js');
const header=['NU_REGISTRO','DS_STATUS_SERVICO','CONCLUIDO A TEMPO','DS_MOTIVO','DS_ASSUNTO','SUB_ASSUNTO','DT REGISTRO ATENDIMENTO','DT_SAC','DT_LIMITE_CONCLUSAO','DT_CONCLUSAO','CD_USUARIO','OPERADORA','UF_PESSOA','DS_FILIAL','OBSERVACAO','ESPECIALIDADE1'];
const base=['000123','PENDENTE','','REANÁLISE DE SAC','REANÁLISE DE SAC','REANÁLISE DE SAC','16/12/2026','16/12/2026 08:12','17/12/2026','','0009','OPERADORA TESTE','CE','FORTALEZA','DADO FICTÍCIO; texto com "aspas"\ne quebra','CARDIOLOGIA'];
const replace=(changes={})=>header.map((col,i)=>changes[col]??base[i]);
const csv=(rows,columns=header)=>[columns,...rows].map(c=>c.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n');
const file=(str,name='SIGO_16122026174612.csv',enc='utf8')=>{const buf=Buffer.from(str,enc);return {name,size:buf.length,arrayBuffer:async()=>buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)};};
const parse=(s,n,e)=>parser.parse(file(s,n,e),()=>{},{now:new Date('2026-12-17T03:30:00Z')});
test('CSV UTF-8 BOM: delimitação, aspas, linhas internas, IDs, correspondência e minimização',async()=>{
 const p=await parse('\uFEFF'+csv([base]));
 assert.equal(p.total,1);assert.equal(p.rows[0].protocol,'000123');assert.equal(p.rows[0].source['Código Usuário'],'0009');
 assert.equal(p.rows[0].source.Setor,'SAC RETORNO');assert.equal(p.rows[0].source['Status Fechamento'],'PENDENTE NO PRAZO');
 assert.equal(p.rows[0].opened_at,'2026-12-16T08:12:00-03:00');assert.equal(p.rows[0].deadline_at,'2026-12-17T00:00:00-03:00');
 assert.equal(p.rows[0].source.Especialidade,'CARDIOLOGIA');assert.ok(!JSON.stringify(p.rows).includes('FICTÍCIO'));assert.equal(p.incomplete,false);
});
test('Windows-1252, cabeçalhos reordenados, referência no nome e prazo do dia',async()=>{
 const r=replace({DT_LIMITE_CONCLUSAO:'16/12/2026'});
 const p=await parse(csv([r.slice().reverse()],header.slice().reverse()),'SIGO_16122026174612.csv','latin1');
 assert.equal(p.conversion.encoding,'Windows-1252');assert.equal(p.rows[0].source['Status Fechamento'],'PENDENTE NO PRAZO');
 assert.equal(p.conversion.reference,'2026-12-16');
});
test('motivo divergente retido, datas inválidas, status desconhecido, conflitos e repetição idêntica',async()=>{
 const p=await parse(csv([base,base,replace({NU_REGISTRO:'002',DS_MOTIVO:'RECLAMAÇÃO REINCIDENTE NDI'}),replace({NU_REGISTRO:'003',DT_SAC:'31/02/2026 08:00'}),replace({NU_REGISTRO:'004',DS_STATUS_SERVICO:'DESCONHECIDO'}),replace({NU_REGISTRO:'005'}),replace({NU_REGISTRO:'005',UF_PESSOA:'SP'})]));
 assert.equal(p.rows.length,1);assert.equal(p.conversion.duplicates,1);assert.equal(p.conversion.ambiguous,1);assert.equal(p.conversion.invalid,2);assert.deepEqual(p.conflicts,['005']);assert.equal(p.incomplete,true);
});
test('prazo vencido, conclusão no prazo e conclusão fora do prazo',async()=>{
 const p=await parse(csv([replace({DT_LIMITE_CONCLUSAO:'15/12/2026'}),replace({NU_REGISTRO:'002',DS_STATUS_SERVICO:'CONCLUÍDO','CONCLUIDO A TEMPO':'SIM',DT_CONCLUSAO:'16/12/2026'}),replace({NU_REGISTRO:'003',DS_STATUS_SERVICO:'FINALIZADO',DT_CONCLUSAO:'18/12/2026'})]));
 assert.deepEqual(p.rows.map(x=>x.source['Status Fechamento']),['BACKLOG','CONCLUIDO NO PRAZO','CONCLUIDO FORA DO PRAZO']);
});
test('CSV truncado e cabeçalho não reconhecido não são importados',async()=>{
 await assert.rejects(parse(csv([base.slice(0,-1)])),/inconsistente/);
 await assert.rejects(parse(csv([base.slice(0,2)],header.slice(0,2))),/Colunas ausentes/);
 await assert.rejects(parse(csv([base]).slice(0,-1)),/sem fechamento/);
});
