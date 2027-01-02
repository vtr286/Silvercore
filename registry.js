import {validatePersona} from './scene.js';
// Browser-local roster. No campaign or combat journals are read or written here.
import {validateCustom,blankActor} from './encounter.js';
import {getScenario} from './scenarios.js';
import {makeSeed} from './generator.js';
export const REGISTRY_KEY='silvercore.character-registry.v1';
export const REGISTRY_LIMIT=2000000;
const copy=structuredClone;
const check=(condition,msg)=>{if(!condition)throw new Error(msg)};
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const label=(v,max=80)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const keys=(obj,allowed,label)=>check(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(k=>allowed.includes(k)), 'Invalid '+label+' fields.');
const validId=(id,prefix)=>typeof id==='string'&&new RegExp('^'+prefix+'_[A-Za-z0-9_-]{1,28}$').test(id);
const bytes=s=>new TextEncoder().encode(s).length;
const canonical=v=>v&&typeof v==='object'?(Array.isArray(v)?v.map(canonical):Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]))):v;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export const emptyRegistry=()=>({version:1,revision:0,characters:[],parties:[]});
function newId(prefix,records){let id;do{id=prefix+'_'+makeSeed()}while(records.some(x=>x.id===id));return id}
export function newCharacter(registry,source=blankActor('ALLY',[])){
 const id=newId('C',registry.characters);
 return {id,revision:1,className:'',group:'',locked:false,level:1,exp:0,actor:{...copy(source),id,side:'ALLY',player:false,defending:false}};
}
export function newParty(registry){return {id:newId('P',registry.parties),revision:1,name:'New party',active:[],reserves:[],primaryId:'',formation:true,mode:'FULL_PARTY',companionIds:[]}}
export function validateCharacter(c){
 keys(c,['id','revision','className','group','locked','level','exp','actor','persona'],'character');
 check(validId(c.id,'C')&&integer(c.revision,1,Number.MAX_SAFE_INTEGER),'Invalid character identity or revision.');
 check(typeof c.className==='string'&&c.className.length<=80&&integer(c.level,1,1000000)&&integer(c.exp,0,Number.MAX_SAFE_INTEGER),'Invalid class, level or EXP.');
 check(!Object.hasOwn(c,'group')||(typeof c.group==='string'&&c.group.length<=80),'Invalid character group.');
 check(!Object.hasOwn(c,'locked')||typeof c.locked==='boolean','Invalid character lock.');
 const a=c.actor;
 check(a&&a.id===c.id&&a.side==='ALLY'&&a.player===false&&a.defending===false,'Character actor ID, side and persistent flags must match.');
 check(integer(a.hp,0,a.maxHP),'Invalid current HP.');
 // A downed character can be stored even if it cannot fight alone.
 const opponent=getScenario('SMOKE').actors.find(a=>a.side==='ENEMY');
 validateCustom({name:'Character validation',opening:'STANDARD',formation:true,actors:[{...a,hp:Math.max(1,a.hp),player:true},opponent]},{mode:'SOLO',companionIds:[]});
 const persona=c.persona===undefined?undefined:validatePersona(c.persona);return {...copy(c),group:c.group??'',locked:c.locked??false,...(persona===undefined?{}:{persona})};
}
export function validateParty(p,characters){
 keys(p,['id','revision','name','active','reserves','primaryId','formation','mode','companionIds'],'party');
 check(validId(p.id,'P')&&integer(p.revision,1,Number.MAX_SAFE_INTEGER)&&label(p.name)&&typeof p.formation==='boolean','Invalid party identity, name or formation.');
 check(Array.isArray(p.active)&&p.active.length>=1&&p.active.length<=6&&Array.isArray(p.reserves)&&p.reserves.length<=100,'Party needs 1–6 active members and up to 100 reserves.');
 const all=[...p.active,...p.reserves],ids=new Set(characters.map(c=>c.id));
 check(new Set(all).size===all.length&&all.every(id=>ids.has(id)),'Party membership must be unique and reference saved characters.');
 check(p.active.includes(p.primaryId),'Primary must be an active member.');
 check(['SOLO','FULL_PARTY','HYBRID'].includes(p.mode)&&Array.isArray(p.companionIds)&&new Set(p.companionIds).size===p.companionIds.length,'Invalid party control.');
 check(p.companionIds.every(id=>p.active.includes(id)&&id!==p.primaryId)&&(p.mode==='HYBRID'?p.companionIds.length>0:p.companionIds.length===0),'HYBRID needs at least one selected active companion; other modes accept none.');
 return copy(p);
}
export function validateRegistry(doc){
 keys(doc,['version','revision','characters','parties'],'registry');
 check(doc.version===1&&integer(doc.revision,0,Number.MAX_SAFE_INTEGER)&&Array.isArray(doc.characters)&&doc.characters.length<=100&&Array.isArray(doc.parties)&&doc.parties.length<=50,'Unsupported registry or limits exceeded.');
 check(bytes(JSON.stringify(doc))<=REGISTRY_LIMIT,'Registry exceeds 2 MB.');
 const characters=doc.characters.map(validateCharacter);
 check(new Set(characters.map(c=>c.id)).size===characters.length,'Duplicate character ID.');
 const parties=doc.parties.map(p=>validateParty(p,characters));
 check(new Set(parties.map(p=>p.id)).size===parties.length,'Duplicate party ID.');
 return {version:1,revision:doc.revision,characters,parties};
}
export function parseRegistry(raw){
 check(typeof raw==='string'&&bytes(raw)<=REGISTRY_LIMIT,'Registry JSON exceeds 2 MB.');
 return validateRegistry(JSON.parse(raw));
}
export function readRegistry(storage){const raw=storage.getItem(REGISTRY_KEY);return raw===null?emptyRegistry():parseRegistry(raw)}
function commitRegistry(storage,next,expectedRevision,unlockId=null){
 const current=readRegistry(storage);
 check(current.revision===expectedRevision,'Registry changed since opening. Reload it before saving.');
 const result=validateRegistry({...next,revision:current.revision+1});
 for(const c of current.characters.filter(c=>c.locked)){
  const after=result.characters.find(x=>x.id===c.id);
  const expected=c.id===unlockId?{...c,locked:false,revision:c.revision+1}:c;
  check(after&&same(after,expected),'Locked character '+c.actor.name+' must be explicitly unlocked before replacing or deleting it.');
 }
 storage.setItem(REGISTRY_KEY,JSON.stringify(result));return result;
}
export function writeRegistry(storage,next,expectedRevision){return commitRegistry(storage,next,expectedRevision)}
export function setCharacterLock(storage,id,locked,expectedRevision){
 const current=readRegistry(storage),c=current.characters.find(x=>x.id===id);
 check(c&&typeof locked==='boolean','Unknown character or invalid lock.');
 check(current.revision===expectedRevision,'Registry changed since opening. Reload it before saving.');
 if(c.locked===locked)return current;
 return commitRegistry(storage,{...current,characters:current.characters.map(x=>x.id===id?{...x,locked,revision:x.revision+1}:x)},expectedRevision,locked?null:id);
}
export function duplicateCharacter(registry,id){
 const source=registry.characters.find(c=>c.id===id);check(source,'Unknown character.');
 const next=newCharacter(registry,source.actor);
 return {...copy(source),id:next.id,revision:1,group:source.group??'',locked:false,actor:{...next.actor,name:source.actor.name.slice(0,73)+' (copy)'}};
}
export function putCharacter(registry,c){
 const original=registry.characters.find(x=>x.id===c.id);
 check(!original||c.revision===original.revision,'Character revision conflict.');
 check(!original?.locked,'Unlock this character before editing.');
 check(!original||!c.locked,'Use the explicit Lock control.');
 const item=validateCharacter({...c,revision:original?original.revision+1:1});
 return {...registry,characters:original?registry.characters.map(x=>x.id===item.id?item:x):[...registry.characters,item]};
}
export function putParty(registry,p){
 const original=registry.parties.find(x=>x.id===p.id);
 check(!original||p.revision===original.revision,'Party revision conflict.');
 const item=validateParty({...p,revision:original?original.revision+1:1},registry.characters);
 return {...registry,parties:original?registry.parties.map(x=>x.id===item.id?item:x):[...registry.parties,item]};
}
export function deleteCharacter(registry,id){
 check(!registry.characters.find(x=>x.id===id)?.locked,'Unlock this character before deleting.');
 check(!registry.parties.some(p=>p.active.includes(id)||p.reserves.includes(id)),'Remove this character from all saved parties first.');
 return {...registry,characters:registry.characters.filter(x=>x.id!==id)};
}
export function deleteParty(registry,id){return {...registry,parties:registry.parties.filter(x=>x.id!==id)}}
export function registerDraftParty(registry,config,control,name,group=''){
 check(label(name),'Enter a party name.');
 validateCustom(config,control);
 const map=new Map(),characters=[...registry.characters];
 for(const a of config.actors.filter(a=>a.side==='ALLY')){
  const c={...newCharacter({...registry,characters},a),group};map.set(a.id,c.id);characters.push(c);
 }
 const p={...newParty(registry),name:name.trim(),active:[...map.values()],primaryId:map.get(config.actors.find(a=>a.player).id),formation:config.formation,mode:control.mode??'SOLO',companionIds:(control.companionIds??[]).map(id=>map.get(id))};
 return {registry:validateRegistry({...registry,characters,parties:[...registry.parties,p]}),party:p};
}
export function snapshotParty(registry,partyId,config){
 const p=registry.parties.find(p=>p.id===partyId);
 check(p,'Party no longer exists.');
 validateParty(p,registry.characters);
 const allies=p.active.map(id=>({...copy(registry.characters.find(c=>c.id===id).actor),player:id===p.primaryId,defending:false}));
 const next={...copy(config),formation:p.formation,actors:[...allies,...copy(config.actors.filter(a=>a.side==='ENEMY'))]};
 const control={mode:p.mode,companionIds:copy(p.companionIds)};
 validateCustom(next,control);
 return {config:next,control};
}

export function fieldCharacter(registry,id,config){
 const c=registry.characters.find(x=>x.id===id);check(c,'Unknown character.');
 check(!config.actors.some(a=>a.id===id),'Character is already fielded or its ID conflicts with another actor.');
 check(config.actors.filter(a=>a.side==='ALLY').length<6,'Six fielded allies maximum.');
 return {...copy(config),actors:[...copy(config.actors),{...copy(c.actor),player:!config.actors.some(a=>a.side==='ALLY'&&a.player),defending:false}]};
}
export function saveFieldedLineup(registry,config,control,name){
 check(label(name),'Enter a lineup name.');
 const allies=config.actors.filter(a=>a.side==='ALLY'),ids=allies.map(a=>a.id);
 check(ids.every(id=>registry.characters.some(c=>c.id===id)),'Register or withdraw temporary allies before saving a persistent lineup.');
 return putParty(registry,{...newParty(registry),name:name.trim(),active:ids,primaryId:allies.find(a=>a.player)?.id,formation:config.formation,mode:control.mode,companionIds:copy(control.companionIds??[])});
}
