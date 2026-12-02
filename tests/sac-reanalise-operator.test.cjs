// node --test tests/sac-reanalise-operator.test.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../assets/sri-reanalise.js'),'utf8');
function harness(){
 const els={};
 function widget(id){
  const listeners={};return {id,innerHTML:'',value:'',textContent:'',hidden:true,validation:'',attrs:{},listeners,classList:{add(){},remove(){},toggle(){}},
   setCustomValidity(v){this.validation=v},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},focus(){},
   querySelectorAll(){return Array.from(this.innerHTML.matchAll(/id="(ra-area-option-\d+)"/g),m=>({id:m[1],classList:{toggle(){}},setAttribute(){},scrollIntoView(){}}))},
   addEventListener(k,fn){listeners[k]=fn},contains(){return true}
  }
 }
 for(const id of ['ra-area-search','ra-area-list','ra-area','ra-area-hint','ra-area-clear'])els[id]=widget(id);
 const root=widget('root'),win={},doc={getElementById:id=>els[id]||null,activeElement:null};
 const instrumented=code.replace(/\}\)\(\);\s*$/,'window.__testing={raAreaOptions,raAreaPicker,raStatus,raStatusBadge,raQuickTabs,sourceDisplay,state,metrics};})();');
 assert.notEqual(instrumented,code);
 new Function('window','document','setInterval',instrumented)(win,doc,()=>{});
 return {...win.__testing,els,root};
}
const fixture=[
 {code:'SACFIN',name:'FINANCEIRO'},
 {code:'SACCRED',name:'CREDENCIAMENTO MÉDICO'},
 {code:'SACATEND',name:'ATENDIMENTO'},
 {code:'SACCOB',name:'COBRANÇA'}
];
test('áreas ordenadas alfabeticamente sem alterar lista original',()=>{
 const t=harness();assert.deepEqual(t.raAreaOptions(fixture).map(a=>a.name),['ATENDIMENTO','COBRANÇA','CREDENCIAMENTO MÉDICO','FINANCEIRO']);
 assert.equal(fixture[0].name,'FINANCEIRO');
});
test('pesquisa por nome, código, maiúsculas e ausência de acentos',()=>{
 const t=harness();
 assert.equal(t.raAreaOptions(fixture,'medico')[0].code,'SACCRED');
 assert.equal(t.raAreaOptions(fixture,'sacatend')[0].name,'ATENDIMENTO');
 assert.equal(t.raAreaOptions(fixture,'cobranca')[0].code,'SACCOB');
 assert.equal(t.raAreaOptions(fixture,'inexistente').length,0);
});
test('busca integrada, seleção por teclado e invalidação ao alterar texto',()=>{
 const t=harness();t.raAreaPicker(t.root,fixture);
 const input=t.els['ra-area-search'],list=t.els['ra-area-list'],hidden=t.els['ra-area'];
 input.value='cred';input.listeners.input();
 assert.ok(list.innerHTML.includes('CREDENCIAMENTO MÉDICO'));
 assert.equal(list.hidden,false);assert.equal(hidden.value,'');
 const key=k=>input.listeners.keydown({key:k,preventDefault(){},stopPropagation(){}});
 key('ArrowDown');key('Enter');
 assert.equal(hidden.value,'SACCRED');assert.equal(input.value,'CREDENCIAMENTO MÉDICO');assert.equal(list.hidden,true);assert.equal(input.validation,'');
 input.value='incorreto';input.listeners.input();assert.equal(hidden.value,'');assert.ok(input.validation);assert.ok(list.innerHTML.includes('Nenhuma área encontrada'));
});
test('busca integrada seleciona resultado por clique e limpa a seleção',()=>{
 const t=harness();t.raAreaPicker(t.root,fixture);
 const input=t.els['ra-area-search'],list=t.els['ra-area-list'],hidden=t.els['ra-area'];
 input.value='cobranca';input.listeners.input();list.listeners.click({target:{closest:()=>({dataset:{raAreaIndex:'0'}})}});
 assert.equal(hidden.value,'SACCOB');assert.equal(input.value,'COBRANÇA');
 t.els['ra-area-clear'].onclick();assert.equal(hidden.value,'');assert.equal(input.value,'');assert.ok(list.innerHTML.includes('ATENDIMENTO'));
});
test('situação do operador diferencia pendência, conclusão SIGO e tratativa',()=>{
 const t=harness();t.state.profile={role:'operator_reanalise'};
 const row={source:{'Status Fechamento':'PENDENTE NO PRAZO'},assigned_to:'operador-1'};
 assert.equal(t.raStatus(row),'Pendente');assert.ok(t.raStatusBadge(row).includes('ra-status-pending'));
 assert.ok(t.raStatusBadge({...row,treated_at:'2026-12-02T14:00:00-03:00'}).includes('ra-status-treated'));
 assert.ok(t.raStatusBadge({...row,source:{'Status Fechamento':'CONCLUIDO'}}).includes('ra-status-closed'));
});
test('data de abertura sem horário e data hora em padrão brasileiro',()=>{
 const t=harness(),row={source:{'Data Abertura':'2026-12-01 00:00:00','Data Hora Abertura':'2026-12-01 08:42:30'}};
 assert.equal(t.sourceDisplay(row,'Data Abertura'),'01/12/2026');
 assert.equal(t.sourceDisplay(row,'Data Hora Abertura'),'01/12/2026 08:42');
});
test('modal preserva RPC, valida área cadastrada e usa formulário por resultado',()=>{
 assert.match(code,/rpc\('sri_ra_treat'/);
 assert.match(code,/state\.areas\.some\(a=>String\(a\.code\)===area\)/);
 assert.match(code,/maxlength="4000"/);
 assert.match(code,/ra-modern-footer/);
 assert.match(code,/ra-timeline-item/);
});
