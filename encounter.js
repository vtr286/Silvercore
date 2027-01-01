// Custom encounter format: explicit, data-only, no scripts, imports or guessed stats.
import {createBattle,CONTROL_MODES} from './engine.js';
import {getScenario,SCENARIO_IDS} from './scenarios.js';
export const MAX_ACTORS_PER_SIDE=6;
export const MAX_CONFIG_BYTES=180000;
const own=(o,k)=>Object.hasOwn(o,k);
export function validateCustom(config,control){
 const size=new TextEncoder().encode(JSON.stringify(config)).length;
 if(size>MAX_CONFIG_BYTES)throw new Error('Encounter exceeds 180 KB.');
 if(!config||!Array.isArray(config.actors))throw new Error('Expected an encounter object with an actors array.');
 for(const a of config.actors){
  if(!a||typeof a.id!=='string'||!/^[A-Za-z0-9_-]{1,32}$/.test(a.id)||(['FRONT','BACK'].includes(a.id.toUpperCase())||Object.hasOwn(Object.prototype,a.id)))throw new Error('Actor IDs: 1–32 letters, numbers, underscores or hyphens; FRONT/BACK reserved.');
  if(!Array.isArray(a.abilities))throw new Error('Explicit ability array required for '+a.id);
  for(const b of a.abilities)if(!b||typeof b.id!=='string'||!/^[A-Za-z0-9_-]{1,32}$/.test(b.id))throw new Error('Ability IDs: 1–32 letters, numbers, underscores or hyphens.');
 }
 return createBattle(config,control);
}
export function setupBattle(setup){
 const control={mode:setup.mode,companionIds:setup.companionIds};
 if(setup.scenario==='CUSTOM')return validateCustom(setup.config,control);
 if(!SCENARIO_IDS.includes(setup.scenario)||own(setup,'config'))throw new Error('Invalid preset setup.');
 return createBattle(getScenario(setup.scenario),control);
}
export function blankActor(side,actors){
 let i=1,prefix=side==='ALLY'?'A':'E';while(actors.some(a=>a.id===prefix+i))i++;
 return {id:prefix+i,name:side==='ALLY'?'New ally':'New enemy',side,player:side==='ALLY'&&!actors.some(a=>a.player),row:'FRONT',hp:30,maxHP:30,mp:0,maxMP:0,atk:10,matk:0,def:5,mdef:5,spd:10,per:0,grd:0,guardProficiency:0,wis:0,healBonus:0,defending:false,affinities:{},susceptibilities:{},abilities:[blankAbility('DAMAGE',[])]};
}
export function blankAbility(kind,abilities){
 let i=1;while(abilities.some(a=>a.id==='skill_'+i))i++;
 const a={id:'skill_'+i,name:'New ability',kind,power:1,mpCost:0,proficiency:0};
 if(kind==='DAMAGE')return {...a,category:'PHYSICAL',form:'SLASH',element:null,range:'MELEE',hits:1,spell:false};
 if(kind==='HEAL')return {...a,spell:true};
 return {...a,power:0,targetSide:'ENEMY',range:'MAGIC',spell:true,effects:[{status:'SLOW',duration:1,condition:'ON_USE'}]};
}
export function parseConfig(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_CONFIG_BYTES)throw new Error('JSON must be under 180 KB.');
 const config=JSON.parse(text);
 validateCustom(config,{mode:'SOLO',companionIds:[]});
 return config;
}

// Current HP/MP only. Original loadouts, maxima and formation remain authoritative.
export function copyPartyCondition(config, live){
 const party=config.actors.filter(a=>a.side==='ALLY');
 if(!Array.isArray(live)||live.length!==party.length||new Set(live.map(a=>a.id)).size!==live.length)throw new Error('Current party does not match starting party.');
 return party.map(a=>{
  const c=live.find(x=>x.id===a.id);
  if(!c||!Number.isInteger(c.hp)||!Number.isInteger(c.mp)||c.hp<0||c.hp>a.maxHP||c.mp<0||c.mp>a.maxMP)throw new Error('Invalid current HP/MP for '+a.id);
  return {...structuredClone(a),hp:c.hp,mp:c.mp,defending:false};
 });
}
