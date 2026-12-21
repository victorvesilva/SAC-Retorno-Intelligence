import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const require=createRequire(import.meta.url);
const M=require('../assets/sri-deadline-monitor-model.js');
const row=(id,where,sla,diasAgente,historico,extra={})=>({id,where,sla,diasAgente,historico,area:'SACCRED',bko:'HAPVIDA',tipo:'SAC',envio:20800,...extra});
const rows=[row('A','SAC RETORNO','D6',1,'N'),row('B','WHATSSAC','D7',2,'S'),row('A','SAC RETORNO','D7',3,'N'),row('C','ÁREA DE NEGÓCIO','D7',5,'S'),row('D','WHATSSAC','BACKLOG',2,'N'),row('E','SAC RETORNO','D6',null,'N'),row('F','WHATSSAC','D0',-1,'N'),row('G','FILIAL','D2',0,'N'),row('H','WHATSSAC','D6',3,'N',{tipo:'OUVIDORIA',bko:'CCG'}),row('I','SAC RETORNO','D7',0,'N'),row('I','ÁREA DE NEGÓCIO','D5',0,'N'),row('','WHATSSAC','D7',3,'S'),row('J','SAC RETORNO','',0,'N',{especialidade:'TEA'})];
const canonical=M.unique(rows), scoped=M.filter(canonical,{tipo:'SAC'});
assert.equal(canonical.length,10);
assert.deepEqual(M.metrics(scoped),{total:6,retorno:3,whatsapp:3,d7:2,d6:1,backlog:1,excedido:2,semTempo:2,critico:2});
assert.ok(M.select(scoped,'excedido').every(x=>M.bucket(x)==='D7'));
assert.equal(M.bucket(canonical.find(x=>x.id==='J')),'FORA DA FAIXA');
assert.equal(M.metrics(M.filter(canonical,{bko:'CCG'})).total,1);
assert.equal(M.metrics(M.filter(canonical,{where:'ÁREA DE NEGÓCIO'})).total,0);
assert.equal(M.metrics([]).total,0);
for(const channel of ['SAC RETORNO','WHATSSAC']){
 for(const [h,days,expected] of [['S',1,'NO PRAZO'],['S',2,'TEMPO EXCEDIDO'],['N',2,'NO PRAZO'],['N',3,'TEMPO EXCEDIDO'],['',3,'SEM INFORMAÇÃO'],['N',null,'SEM INFORMAÇÃO'],['N',-1,'SEM INFORMAÇÃO']])assert.equal(M.timeStatus(row('x',channel,'D7',days,h)),expected);
}
assert.equal(M.timeStatus(row('x','ÁREA DE NEGÓCIO','D7',9,'S')),'NÃO SE APLICA');
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const script=readFileSync(new URL('../assets/sri-deadline-monitor.js',import.meta.url),'utf8');
new vm.Script(script);
assert.equal((index.match(/id="sri-deadline-monitor"/g)||[]).length,1);
assert.ok(index.indexOf('sri-deadline-monitor-model.js?v=')<index.indexOf('sri-deadline-monitor.js?v='));
assert.ok(index.includes('sri-deadline-monitor.css?v='));
console.log('Monitoramento: regras, contagem única, limites dos canais, filtros, integração e sintaxe validados.');
