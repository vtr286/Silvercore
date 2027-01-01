// Model-facing structured fields; canonical proposal format and engine validation stay unchanged.
import {STATUS_IDS} from './engine.js';
const en=(...v)=>({type:'string',enum:v});
const str={type:'string'},num={type:'number'},int={type:'integer'},bool={type:'boolean'};
const object=(properties,required)=>({type:'object',properties,required,additionalProperties:false});
const condition=object({subject:en('SOURCE','TARGET'),metric:en('HP_PERCENT','MP_PERCENT','ROUND','STATUS'),op:en('LT','LTE','EQ','GTE','GT'),value:num,status:en(...STATUS_IDS,'RESOLVE')},['subject','metric']);
const effect=object({operation:en('APPLY_STATUS','REMOVE_STATUS','RESTORE_HP','RESTORE_MP','DRAIN_MP'),condition:en('ON_USE','ON_DAMAGE'),recipient:{...en('SOURCE','TARGET'),description:'DRAIN_MP must use TARGET or omit recipient; caster automatically receives available MP.'},chance:{type:'number',minimum:0,maximum:100},status:en(...STATUS_IDS),duration:int,flat:int,stat:en('ATK','MATK','WIS','MAX_HP','MAX_MP'),coefficientPercent:{type:'integer',minimum:0,maximum:10000,description:'Integer percent of potency stat. 25 means 0.25x.'},cap:int,blocks:en(...STATUS_IDS),statuses:{type:'array',items:en(...STATUS_IDS)},category:en('POSITIVE','NEGATIVE','ALL'),when:condition},['operation','condition']);
export const draftFields={type:en('IMPROVISE','ABILITY_DRAFT'),title:str,rationale:str,target:str,kind:en('DAMAGE','HEAL','STATUS'),powerPercent:{type:'integer',minimum:0,maximum:10000,description:'Base power as integer percent of ATK/MATK/WIS: 50 = 0.5x, 80 = 0.8x, 100 = 1x. STATUS = 0. Temporary moves max 300. Never enter raw damage.'},mpCost:int,category:en('PHYSICAL','MAGICAL'),form:en('SLASH','PIERCE','BLUNT','NONE'),element:en('FIRE','WATER','ICE','WIND','EARTH','LIGHTNING','LIGHT','DARK','ARCANE','NONE'),range:en('MELEE','RANGED','MAGIC'),hits:int,spell:bool,targetSide:en('ALLY','ENEMY','SELF'),targetMode:en('SINGLE','SELECTED','ROW','ALL','SELF'),maxTargets:int,cooldown:int,effects:{type:'array',items:effect,maxItems:5},requirements:condition,powerModifiers:{type:'array',items:object({factorPercent:{type:'integer',minimum:0,maximum:300,description:'100 = 1x, 200 = 2x.'},when:condition},['factorPercent','when']),maxItems:4}};
export const draftRequired=['type','title','rationale','kind','powerPercent','mpCost'];
export const outcomeFields={title:str,rationale:str,target:str,outcome:en('ESCAPED','SURRENDERED','ENEMY_SURRENDERED','NEGOTIATED'),mpCost:int,requirements:condition};
export const outcomeRequired=['title','rationale','target','outcome','mpCost','requirements'];
const check=(v,m)=>{if(!v)throw new Error(m)};
const only=(o,fields)=>{
 check(o&&typeof o==='object'&&!Array.isArray(o),'Expected structured object, not a JSON string or array.');
 const unknown=Object.keys(o).filter(k=>!Object.hasOwn(fields,k));
 if(unknown.includes('power')&&Object.hasOwn(fields,'powerPercent'))throw new Error('Use integer powerPercent, not power (80 = 0.8x).');
 if(unknown.includes('coefficient')&&Object.hasOwn(fields,'coefficientPercent'))throw new Error('Use integer coefficientPercent, not coefficient (25 = 0.25x).');
 if(unknown.includes('factor')&&Object.hasOwn(fields,'factorPercent'))throw new Error('Use integer factorPercent, not factor (175 = 1.75x).');
 check(!unknown.length,'Unsupported structured field(s): '+unknown.join(', ')+'. Use only the tool parameters.');
};
const asPercent=(n,max,label)=>{check(Number.isInteger(n)&&n>=0&&n<=max,label+' must be an integer percent from 0 to '+max+'.');return n/100;};
const copyFields=(a,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(a,k)).map(k=>[k,a[k]]));
export function buildDraft(a,s){
 only(a,draftFields);check(draftRequired.every(k=>Object.hasOwn(a,k)),'Required: type, title, rationale, kind, powerPercent (80 = 0.8x), mpCost.');
 check(['IMPROVISE','ABILITY_DRAFT'].includes(a.type),'Invalid draft type.');
 check(['DAMAGE','HEAL','STATUS'].includes(a.kind),'Choose DAMAGE, HEAL or STATUS.');
 check(Number.isInteger(a.powerPercent)&&a.powerPercent>=0&&a.powerPercent<=10000,'powerPercent must be an integer from 0 to 10000 (80 = 0.8x).');
 check(a.type!=='IMPROVISE'||a.powerPercent<=300,'Temporary powerPercent must be 0–300 (100 = 1x).');
 check(a.kind!=='STATUS'||a.powerPercent===0,'STATUS uses powerPercent 0.');
 const id=String(a.title).toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,32)||'custom_ability';
 const b={id,name:a.title,kind:a.kind,power:a.powerPercent/100,mpCost:a.mpCost,proficiency:0,...copyFields(a,['spell','targetMode','maxTargets','cooldown','effects','requirements','powerModifiers'])};
 if(Object.hasOwn(a,'effects')){
  check(Array.isArray(a.effects),'Effects must be an array.');
  b.effects=a.effects.map(e=>{
   only(e,effect.properties);const {coefficientPercent,...rest}=e;
   return Object.hasOwn(e,'coefficientPercent')?{...rest,coefficient:asPercent(coefficientPercent,10000,'coefficientPercent')}:rest;
  });
 }
 if(Object.hasOwn(a,'powerModifiers')){
  check(Array.isArray(a.powerModifiers),'Power modifiers must be an array.');
  b.powerModifiers=a.powerModifiers.map(m=>{only(m,{factorPercent:1,when:1});return {factor:asPercent(m.factorPercent,300,'factorPercent'),when:m.when};});
 }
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
