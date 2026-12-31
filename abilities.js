// Reusable, data-only, version-independent ability definitions.
// Active encounter snapshots never depend on the mutable catalogue.
import {validateAbility} from './engine.js';
import {abilityHelp} from './help.js';
const damage=(id,name,description,category,power,mpCost,form,element,range,extra={})=>({id,name,description,kind:'DAMAGE',category,power,mpCost,form,element,range,proficiency:0,hits:1,spell:category==='MAGICAL',...extra});
const status=(id,name,description,mpCost,targetSide,effects,extra={})=>({id,name,description,kind:'STATUS',power:0,mpCost,proficiency:0,spell:true,targetSide,range:'MAGIC',effects,...extra});
const effect=(status,duration,condition='ON_USE',extra={})=>({status,duration,condition,...extra});
const fixed=[
 damage('bracing_cut','Bracing Cut','A measured strike that protects the wielder.', 'PHYSICAL',.9,3,'SLASH',null,'MELEE',{effects:[effect('PROTECT',1,'ON_USE',{recipient:'SOURCE'})]}),
 damage('bastion_bash','Bastion Bash','A crushing shield blow grants a modest barrier if it deals HP damage.','PHYSICAL',.9,5,'BLUNT',null,'MELEE',{cooldown:1,effects:[effect('STUN',1,'ON_DAMAGE'),effect('BARRIER',2,'ON_DAMAGE',{recipient:'SOURCE',stat:'ATK',coefficient:.25})]}),
 damage('twin_fang','Twin Fang','Two quick piercing strikes, with mitigation for each hit.','PHYSICAL',.65,3,'PIERCE',null,'MELEE',{hits:2}),
 damage('pinning_bolt','Pinning Bolt','A ranged shot that slows the victim if it wounds them.','PHYSICAL',.85,3,'PIERCE',null,'RANGED',{effects:[effect('SLOW',2,'ON_DAMAGE')]}),
 damage('sundering_hammer','Sundering Hammer','Heavy impact weakens the enemy’s physical defense.','PHYSICAL',1.25,4,'BLUNT',null,'MELEE',{cooldown:1,effects:[effect('ARMOR_BREAK',2,'ON_DAMAGE')]}),
 damage('glacial_prison','Glacial Prison','Freezes a wounded target. A recovery window prevents repeated casting.','MAGICAL',.8,6,null,'ICE','MAGIC',{cooldown:2,effects:[effect('FREEZE',1,'ON_DAMAGE')]}),
 damage('cinder_brand','Cinder Brand','Marks a wounded enemy with lingering fire.','MAGICAL',.85,4,null,'FIRE','MAGIC',{effects:[effect('BURN',3,'ON_DAMAGE',{stat:'MATK',coefficient:.2})]}),
 damage('storm_focus','Storm Focus','A lightning spell that empowers its caster after use.','MAGICAL',.8,5,null,'LIGHTNING','MAGIC',{cooldown:1,effects:[effect('EMPOWER',2,'ON_USE',{recipient:'SOURCE'})]}),
 damage('dawn_ray','Dawn Ray','A radiant strike that can interfere with spellcasting.','MAGICAL',1,5,null,'LIGHT','MAGIC',{cooldown:1,effects:[effect('SILENCE',1,'ON_DAMAGE')]}),
 {id:'restoring_gleam',name:'Restoring Gleam',description:'Heals a single living ally and grants regeneration.',kind:'HEAL',power:.8,mpCost:6,proficiency:0,spell:true,effects:[effect('REGEN',2,'ON_USE',{stat:'WIS',coefficient:.15})]},
 status('sanctuary','Sanctuary','Shields one ally against physical and magical attacks.',6,'ALLY',[effect('PROTECT',2),effect('SHELL',2)],{cooldown:2}),
 status('battle_rhythm','Battle Rhythm','A nonmagical stance that improves attack and speed.',4,'SELF',[effect('MIGHT',2),effect('HASTE',2)],{spell:false,cooldown:2})
];
const clone=x=>structuredClone(x);
export function verifyTemplate(a){
 validateAbility(a);
 if(!/^[A-Za-z0-9_-]{1,32}$/.test(a.id)||Object.hasOwn(Object.prototype,a.id))throw new Error('Ability ID must contain 1–32 letters, digits, underscores or hyphens; reserved IDs not allowed.');
 return clone(a);
}
export function builtInAbilities(){return fixed.map(verifyTemplate);}
export function instantiateAbility(template,proficiency=0){
 return verifyTemplate({...clone(template),proficiency});
}
export function parseAbilityLibrary(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>180000)throw new Error('Ability library must be at most 180 KB.');
 const items=JSON.parse(text);
 if(!Array.isArray(items)||items.length>150)throw new Error('Expected array of up to 150 ability definitions.');
 const valid=items.map(verifyTemplate);
 if(new Set(valid.map(a=>a.id)).size!==valid.length)throw new Error('Duplicate ability ID in library.');
 return valid;
}
const libraryKey=scope=>{if(typeof scope!=='string'||!scope.trim()||scope.trim().length>80)throw new Error('Enter an explicit campaign/library name (1–80 characters).');return 'silvercore.abilities.v1:'+encodeURIComponent(scope.trim());};
export function readAbilityLibrary(storage,scope){
 const raw=storage.getItem(libraryKey(scope));return raw===null?[]:parseAbilityLibrary(raw);
}
export function writeAbilityLibrary(storage,scope,items){
 const valid=parseAbilityLibrary(JSON.stringify(items));storage.setItem(libraryKey(scope),JSON.stringify(valid));return valid;
}
export function describeAbility(a){return abilityHelp(verifyTemplate(a));}
