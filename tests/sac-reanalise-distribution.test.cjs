// node --test tests/sac-reanalise-distribution.test.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../assets/sri-reanalise.js'),'utf8');
const start=code.indexOf('function updateSelectionUI(){'),end=code.indexOf('function sourceDisplay(',start);
assert.ok(start>=0&&end>start,'A função de atualização de seleção deve existir');
const updateCode=code.slice(start,end);
function setup(selected,candidates,selectedOperators){
 const widgets={
 'ra-selected':{textContent:''},
 'ra-open-distribution':{disabled:true},
 'ra-assign':{disabled:true},
 'ra-operators':{selectedOptions:Array.from({length:selectedOperators},()=>({value:'operator'}))},
 'ra-modal-selected':{textContent:''}
 };
 const state={selected:new Set(Array.from({length:selected},(_,i)=>String(i+1))),candidates:Array.from({length:candidates},(_,i)=>({id:'operator'+i}))};
 const $=id=>widgets[id]||null,fmt=n=>String(n);
 const update=new Function('state','$','fmt',updateCode+'\nreturn updateSelectionUI;')(state,$,fmt);
 update();
 return {widgets,state,update};
}
test('com protocolo selecionado e sem operador elegível, permite consultar a causa no modal',()=>{
 const {widgets}=setup(1,0,0);
 assert.equal(widgets['ra-open-distribution'].disabled,false);
 assert.equal(widgets['ra-assign'].disabled,true);
 assert.equal(widgets['ra-selected'].textContent,'1 selecionado');
});
test('nenhum protocolo selecionado mantém a abertura da distribuição desabilitada',()=>{
 const {widgets}=setup(0,0,0);
 assert.equal(widgets['ra-open-distribution'].disabled,true);
});
test('com operador disponível e selecionado, a distribuição pode ser confirmada',()=>{
 const {widgets}=setup(2,1,1);
 assert.equal(widgets['ra-open-distribution'].disabled,false);
 assert.equal(widgets['ra-assign'].disabled,false);
});
test('operadores elegíveis, mas nenhum escolhido: não permite confirmar',()=>{
 const {widgets}=setup(2,2,0);
 assert.equal(widgets['ra-open-distribution'].disabled,false);
 assert.equal(widgets['ra-assign'].disabled,true);
});
test('aviso identifica perfil específico e encaminha para Gestão de usuários',()=>{
 assert.match(code,/Nenhum operador SAC Reanálise disponível/);
 assert.match(code,/Operador - SAC Reanálise/);
 assert.match(code,/ra-go-users/);
 assert.match(code,/data-v20="settingsUsers"/);
});
