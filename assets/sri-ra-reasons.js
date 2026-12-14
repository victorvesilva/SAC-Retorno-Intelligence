/* Catálogo aprovado em 14/12/2026. Códigos estáveis. */
(function(root){
'use strict';
const catalog=Object.freeze([
 {
  "code": "01",
  "name": "ABERTURA INDEVIDA DE SAC REANÁLISE – NÃO SEGUIU O PROCEDIMENTO OPERACIONAL"
 },
 {
  "code": "02",
  "name": "AGENDAMENTO COM OFERTA DE TRASLADO"
 },
 {
  "code": "03",
  "name": "AGENDAMENTO COM OUTRO PROFISSIONAL"
 },
 {
  "code": "04",
  "name": "AGENDAMENTO DENTRO DO PRAZO ANS"
 },
 {
  "code": "05",
  "name": "AGENDAMENTO EM REGIÃO LIMÍTROFE"
 },
 {
  "code": "06",
  "name": "AUSÊNCIA DE SAC ORIGINAL"
 },
 {
  "code": "07",
  "name": "AUSÊNCIA DE SOLICITAÇÃO DE AUTORIZAÇÃO"
 },
 {
  "code": "08",
  "name": "BENEFICIÁRIO JÁ POSSUI AGENDAMENTO"
 },
 {
  "code": "09",
  "name": "BENEFICIÁRIO RECUSOU AGENDAMENTO"
 },
 {
  "code": "10",
  "name": "CARTA DE REDE DISPONÍVEL"
 },
 {
  "code": "11",
  "name": "COBRANÇA OU REAJUSTE CORRETO"
 },
 {
  "code": "12",
  "name": "DOCUMENTAÇÃO PENDENTE"
 },
 {
  "code": "13",
  "name": "DUPLICIDADE DE PROTOCOLO"
 },
 {
  "code": "14",
  "name": "FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE ARGUMENTAÇÃO JUNTO AO BENEFICIÁRIO"
 },
 {
  "code": "15",
  "name": "FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE CONSULTA ÀS INFORMAÇÕES DISPONÍVEIS EM SISTEMA"
 },
 {
  "code": "16",
  "name": "FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE ORIENTAÇÃO SOBRE OS PROCEDIMENTOS DA OPERADORA"
 },
 {
  "code": "17",
  "name": "FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE RESOLUTIVIDADE NO PRIMEIRO ATENDIMENTO"
 },
 {
  "code": "18",
  "name": "FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE SONDAGEM PARA ENTENDER A REAL NECESSIDADE DO BENEFICIÁRIO"
 },
 {
  "code": "19",
  "name": "MEDICAMENTO JÁ LIBERADO"
 },
 {
  "code": "20",
  "name": "NECESSIDADE DE AVALIAÇÃO MÉDICA PRÉVIA"
 },
 {
  "code": "21",
  "name": "ORIENTAÇÃO DE CONTATO COM PRESTADOR"
 },
 {
  "code": "22",
  "name": "OUTROS"
 },
 {
  "code": "23",
  "name": "PENDÊNCIA ADMINISTRATIVA OU FINANCEIRA"
 },
 {
  "code": "24",
  "name": "PRAZO DE ANÁLISE VIGENTE"
 },
 {
  "code": "25",
  "name": "PREFERÊNCIA POR MÉDICO, CLÍNICA, HORÁRIO OU DATA ESPECÍFICA"
 },
 {
  "code": "26",
  "name": "PROCEDIMENTO JÁ AUTORIZADO"
 },
 {
  "code": "27",
  "name": "PROCEDIMENTO REALIZADO EXCLUSIVAMENTE EM REDE PRÓPRIA"
 },
 {
  "code": "28",
  "name": "RESTRIÇÃO CONTRATUAL OU DE COBERTURA"
 },
 {
  "code": "29",
  "name": "RETORNO ANTERIOR CORRETO"
 },
 {
  "code": "30",
  "name": "SAC ABERTO COM INFORMAÇÕES INCOMPLETAS"
 },
 {
  "code": "31",
  "name": "SAC ABERTO SEM INFORMAÇÕES"
 },
 {
  "code": "32",
  "name": "SAC ORIGINAL EM ANDAMENTO – NÃO FINALIZADO"
 },
 {
  "code": "33",
  "name": "SOLICITAÇÃO JÁ ATENDIDA"
 }
].map(Object.freeze));
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
const get=code=>catalog.find(r=>r.code===String(code??''))||null;
const search=(q='')=>catalog.filter(r=>norm(q).split(/\s+/).every(t=>norm(r.code+' '+r.name).includes(t)));
function validate(code,observation){if(!get(code))return 'Selecione um motivo válido da lista.';if(code==='22'&&(!String(observation??'').trim()||String(observation).length>4000))return 'Informe a justificativa de OUTROS (até 4000 caracteres).';if(code!=='22'&&String(observation??'').trim())return 'Observação exclusiva de OUTROS.';return '';}
const label=r=>get(r?.reason_code)?.name||'Histórico sem motivo padronizado';
const observation=r=>r?.reason_code&&r.reason_code!=='22'?'':String(r?.observation??'');
const api=Object.freeze({catalog,get,search,validate,label,observation});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.sriRaReasons=api;
})(globalThis);