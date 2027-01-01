// Model-facing structured fields; canonical proposal format and engine validation stay unchanged.
import {STATUS_IDS} from './engine.js';
const en=(...v)=>({type:'string',enum:v});
const str={type:'string'},num={type:'number'},int={type:'integer'},bool={type:'boolean'};
const object=(properties,required)=>({type:'object',properties,required,additionalProperties:false});
const condition=object({subject:en('SOURCE','TARGET'),metric:en('HP_PERCENT','MP_PERCENT','ROUND','STATUS'),op:en('LT','LTE','EQ','GTE','GT'),value:num,status:en(...STATUS_IDS,'RESOLVE')},['subject','metric']);
const effect=object({operation:en('APPLY_STATUS','REMOVE_STATUS','RESTORE_HP','RESTORE_MP','DRAIN_MP'),condition:en('ON_USE','ON_DAMAGE'),recipient:en('SOURCE','TARGET'),chance:{type:'number',minimum:0,maximum:100},status:en(...STATUS_IDS),duration:int,flat:int,stat:en('ATK','MATK','WIS','MAX_HP','MAX_MP'),coefficient:num,cap:int,blocks:en(...STATUS_IDS),statuses:{type:'array',items:en(...STATUS_IDS)},category:en('POSITIVE','NEGATIVE','ALL'),when:condition},['operation','condition']);
export const draftFields={type:en('IMPROVISE','ABILITY_DRAFT'),title:str,rationale:str,target:str,kind:en('DAMAGE','HEAL','STATUS'),power:num,mpCost:int,category:en('PHYSICAL','MAGICAL'),form:en('SLASH','PIERCE','BLUNT','NONE'),element:en('FIRE','WATER','ICE','WIND','EARTH','LIGHTNING','LIGHT','DARK','ARCANE','NONE'),range:en('MELEE','RANGED','MAGIC'),hits:int,spell:bool,targetSide:en('ALLY','ENEMY','SELF'),targetMode:en('SINGLE','SELECTED','ROW','ALL','SELF'),maxTargets:int,cooldown:int,effects:{type:'array',items:effect,maxItems:5},requirements:condition,powerModifiers:{type:'array',items:object({factor:num,when:condition},['factor','when']),maxItems:4}};
export const draftRequired=['type','title','rationale','kind','power','mpCost'];
export const outcomeFields={title:str,rationale:str,target:str,outcome:en('ESCAPED','SURRENDERED','ENEMY_SURRENDERED','NEGOTIATED'),mpCost:int,requirements:condition};
export const outcomeRequired=['title','rationale','target','outcome','mpCost','requirements'];
const check=(v,m)=>{if(!v)throw new Error(m)};
const only=(o,fields)=>check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>Object.hasOwn(fields,k)),'Unsupported structured field; use only the tool parameters.');
const copyFields=(a,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(a,k)).map(k=>[k,a[k]]));
export function buildDraft(a,s){
 only(a,draftFields);check(draftRequired.every(k=>Object.hasOwn(a,k)),'Required: type, title, rationale, kind, power, mpCost.');
 check(['IMPROVISE','ABILITY_DRAFT'].includes(a.type),'Invalid draft type.');
 check(['DAMAGE','HEAL','STATUS'].includes(a.kind),'Choose DAMAGE, HEAL or STATUS.');
 const id=String(a.title).toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,32)||'custom_ability';
 const b={id,name:a.title,kind:a.kind,power:a.power,mpCost:a.mpCost,proficiency:0,...copyFields(a,['spell','targetMode','maxTargets','cooldown','effects','requirements','powerModifiers'])};
 if(a.kind==='DAMAGE'){
  check(['PHYSICAL','MAGICAL'].includes(a.category),'Damage requires category PHYSICAL or MAGICAL.');
  b.category=a.category;b.form=a.form==='NONE'||!a.form?null:a.form;b.element=a.element==='NONE'||!a.element?null:a.element;
  b.range=a.range??(a.category==='MAGICAL'?'MAGIC':'MELEE');b.hits=a.hits??1;b.spell??=a.category==='MAGICAL';
 }else if(a.kind==='STATUS'){check(a.targetSide,'STATUS requires targetSide.');b.targetSide=a.targetSide;b.range=a.range??'MAGIC';b.spell??=true;}
 else b.spell??=true;
 const p={type:a.type,title:a.title,rationale:a.rationale,definition:b};
 if(a.type==='IMPROVISE')Object.assign(p,{actor:s.next,round:s.round,actionIndex:s.actions,target:a.target});
 return p;
}
export function buildOutcome(a,s){only(a,outcomeFields);check(outcomeRequired.every(k=>Object.hasOwn(a,k)),'Outcome requires title, rationale, target, outcome, mpCost, requirements.');return {...a,type:'OUTCOME',actor:s.next,round:s.round,actionIndex:s.actions};}
