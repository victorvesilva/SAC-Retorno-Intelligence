// Validação de áreas para a futura importação complementar SAC Reanálise.
// Funções puras: não alteram carteira, tratativa nem banco.
export const AREA_FIELDS=Object.freeze(["ÁREA QUE FINALIZOU A DEMANDA","AREA ANTERIOR A DEMANDA","ÁREA ENVIADA PARA TRATATIVAS"]);
export function areaKey(v){return String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().replace(/\s+/g," ").toUpperCase()}

export function buildAreaIndex(catalog){if(!Array.isArray(catalog)||!catalog.length)throw Error("Cadastro oficial de áreas indisponível. Não é possível validar a importação.");const index=new Map();for(const a of catalog){if(!a?.code||!a?.name)continue;for(const key of new Set([areaKey(a.code),areaKey(a.name)])){if(!index.has(key))index.set(key,new Map());index.get(key).set(a.code,{code:a.code,name:a.name});}}if(!index.size)throw Error("Cadastro oficial de áreas vazio.");return index}

export function resolveArea(index,value){const raw=String(value??"").trim();if(!raw)return {status:"empty",raw,area:null};const matches=[...(index.get(areaKey(raw))?.values()||[])];return {status:matches.length===1?"valid":matches.length?"ambiguous":"unknown",raw,area:matches.length===1?matches[0]:null,options:matches}}

export function fieldValue(source,field){if(!source)return "";const key=Object.keys(source).find(k=>areaKey(k)===areaKey(field));return key===undefined?"":source[key]}

export function reviewAreas(imported,current,index){const fields=AREA_FIELDS.map(field=>{const incoming=resolveArea(index,fieldValue(imported,field));const prior=resolveArea(index,field===AREA_FIELDS[2]&&current?.area_code?current.area_code:fieldValue(current?.source,field));let issue=null;if(incoming.status==="unknown")issue="AREA_NAO_CADASTRADA";else if(incoming.status==="ambiguous")issue="AREA_AMBIGUA";else if(incoming.status==="valid"&&prior.status!=="empty"&&(prior.status!=="valid"||incoming.area.code!==prior.area.code))issue="DIVERGENCIA_COM_SISTEMA";return {field,incoming,prior,issue,proposedCode:issue||incoming.status!=="valid"?null:incoming.area.code,action:issue?"review":incoming.status==="empty"?"preserve":"accept"}});return {fields,requiresReview:fields.some(f=>f.issue!==null)}}
