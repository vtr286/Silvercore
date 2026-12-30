// Contextual, seeded sandbox encounter drafts. No campaign reads/writes or model calls.
import {validateCustom,MAX_CONFIG_BYTES} from './encounter.js';
export const BIOMES=Object.freeze(['FOREST','PLAINS','CAVES','RUINS','SWAMP','MOUNTAINS','URBAN','COAST','DESERT','OTHER']);
export const FAMILIES=Object.freeze(['AUTO','BEAST','HUMANOID','UNDEAD','CONSTRUCT','ELEMENTAL','CASTER']);
export const DIFFICULTIES=Object.freeze(['EASY','NORMAL','HARD','ELITE','BOSS']);
const OPENINGS=['STANDARD','PREEMPTIVE','AMBUSHED','FLANKING','ENCIRCLED'];
const tune={EASY:{hp:.65,dmg:.72,level:-1},NORMAL:{hp:1,dmg:1,level:0},HARD:{hp:1.28,dmg:1.2,level:1},ELITE:{hp:1.6,dmg:1.36,level:2},BOSS:{hp:2.05,dmg:1.55,level:3}};
const pools={
 FOREST:['BEAST','BEAST','HUMANOID','ELEMENTAL'],PLAINS:['BEAST','HUMANOID','HUMANOID'],CAVES:['BEAST','BEAST','UNDEAD','CONSTRUCT'],RUINS:['UNDEAD','CONSTRUCT','CASTER','HUMANOID'],SWAMP:['BEAST','BEAST','UNDEAD','ELEMENTAL'],MOUNTAINS:['BEAST','ELEMENTAL','HUMANOID'],URBAN:['HUMANOID','HUMANOID','CASTER'],COAST:['BEAST','HUMANOID','ELEMENTAL'],DESERT:['BEAST','CONSTRUCT','ELEMENTAL'],OTHER:['BEAST','HUMANOID','UNDEAD','CONSTRUCT','ELEMENTAL','CASTER']
};
const adjectives={FOREST:['Thorn','Moss','Bramble','Wildwood'],PLAINS:['Dust','Grassland','Wind','Ridge'],CAVES:['Deep','Gloom','Stone','Echo'],RUINS:['Ashen','Forgotten','Hollow','Rune'],SWAMP:['Mire','Bog','Reed','Fen'],MOUNTAINS:['Crag','Frost','Peak','Slate'],URBAN:['Alley','Street','Iron','Dusk'],COAST:['Salt','Tide','Brine','Reef'],DESERT:['Sand','Dune','Glass','Ember'],OTHER:['Grey','Dusky','Rogue','Wandering']};
const roles={
 BEAST:[['Fang','striker'],['Stalker','swift'],['Mauler','guard']],
 HUMANOID:[['Skirmisher','swift'],['Guard','guard'],['Raider','striker'],['Archer','ranged']],
 UNDEAD:[['Husk','striker'],['Boneguard','guard'],['Wraith','caster']],
 CONSTRUCT:[['Sentinel','guard'],['Golem','striker'],['Watcher','ranged']],
 ELEMENTAL:[['Wisp','caster'],['Spirit','swift'],['Guardian','guard']],
 CASTER:[['Adept','caster'],['Hexweaver','caster'],['Invoker','caster']]
};
const elements={FOREST:'EARTH',PLAINS:'WIND',CAVES:'EARTH',RUINS:'ARCANE',SWAMP:'WATER',MOUNTAINS:'ICE',URBAN:'ARCANE',COAST:'WATER',DESERT:'FIRE',OTHER:'ARCANE'};
const bounded=(n,min,max)=>Math.max(min,Math.min(max,Math.round(n)));
const avg=(xs,f)=>xs.reduce((s,x)=>s+f(x),0)/xs.length;
const ratio=(a,b)=>b?Math.min(1,a/b):1;
const choose=(xs,rng)=>xs[Math.floor(rng()*xs.length)];
export function makeSeed(){const n=new Uint32Array(2);if(globalThis.crypto?.getRandomValues){globalThis.crypto.getRandomValues(n);return Array.from(n,x=>x.toString(16).padStart(8,'0')).join('')}return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)}
function random(seed){let h=2166136261;for(let i=0;i<seed.length;i++){h^=seed.charCodeAt(i);h=Math.imul(h,16777619)}return ()=>{h=(h+0x6D2B79F5)|0;let t=Math.imul(h^(h>>>15),1|h);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296}}
const damage=(id,name,category,power,cost,form,element,range,effects=[])=>({id,name,kind:'DAMAGE',category,power,mpCost:cost,form,element,range,proficiency:0,hits:1,spell:category==='MAGICAL',...(effects.length?{effects}:{})});
const status=(id,name,cost,targetSide,effects)=>({id,name,kind:'STATUS',power:0,mpCost:cost,proficiency:0,spell:true,targetSide,range:'MAGIC',effects});
const effect=(status,duration,condition='ON_USE',extra={})=>({status,duration,condition,...extra});
const check=(v,ok,msg)=>{if(!ok)throw new Error(msg);return v};
export function generateEncounter(party,options={}){
 if(!Array.isArray(party)||party.length<1||party.length>6||party.some(a=>a?.side!=='ALLY'))throw new Error('Provide 1–6 explicit allied actors from the editor, not inferred stats.');
 if(new TextEncoder().encode(JSON.stringify(party)).length>MAX_CONFIG_BYTES)throw new Error('Party JSON exceeds size limit.');
 const biome=check(options.biome??'FOREST',BIOMES.includes(options.biome??'FOREST'),'Unknown biome.');
 const family=check(options.family??'AUTO',FAMILIES.includes(options.family??'AUTO'),'Unknown enemy family.');
 const difficulty=check(options.difficulty??'NORMAL',DIFFICULTIES.includes(options.difficulty??'NORMAL'),'Unknown difficulty.');
 const level=check(options.level,Number.isInteger(options.level)&&options.level>=1&&options.level<=100,'Party level must be an integer from 1 to 100.');
 const opening=check(options.opening??'STANDARD',OPENINGS.includes(options.opening??'STANDARD'),'Unknown opening.');
 const formation=options.formation??true;
 if(typeof formation!=='boolean'||(!formation&&['FLANKING','ENCIRCLED'].includes(opening)))throw new Error('Opening requires formation.');
 const seed=options.seed==null||options.seed===''?makeSeed():String(options.seed);
 if(seed.length>80||!seed.trim())throw new Error('Seed must contain 1–80 characters.');
 const rng=random(seed),living=party.filter(a=>a.hp>0);
 if(!living.length)throw new Error('Party must have at least one living actor.');
 for(const a of party)for(const k of ['hp','maxHP','mp','maxMP','atk','matk','def','mdef','spd','grd'])if(!Number.isSafeInteger(a[k])||a[k]<0||a[k]>1000000||a.maxHP<1)throw new Error('Missing/invalid explicit party stats.');
 const hpRatio=ratio(living.reduce((s,a)=>s+a.hp,0),party.reduce((s,a)=>s+a.maxHP,0));
 const mpRatio=ratio(living.reduce((s,a)=>s+a.mp,0),party.reduce((s,a)=>s+a.maxMP,0));
 const readiness=.45+.4*hpRatio+.15*mpRatio;
 const d=tune[difficulty],boss=difficulty==='BOSS',elite=difficulty==='ELITE';
 const requested=options.count??0;
 if(!Number.isInteger(requested)||requested<0||requested>6||boss&&requested>1)throw new Error('Enemy count must be Auto (0) or 1–6; boss permits one.');
 const count=boss?1:requested||bounded(living.length+(difficulty==='EASY'?-1:difficulty==='HARD'?1:elite?-1:0),1,6);
 const meanHP=avg(living,a=>a.maxHP),front=living.filter(a=>a.row==='FRONT'),targets=formation&&front.length?front:living;
 const offense=avg(living,a=>Math.max(a.atk,a.matk)),spd=avg(living,a=>a.spd);
 // Difficulty changes total HP budget, not a second application of party level to already-scaled stats.
 const enemyLevel=bounded(level+d.level,1,100),relative=1+(enemyLevel-level)*.045;
 const hpBudget=meanHP*living.length*.88*d.hp*readiness*relative;
 const used=new Set(party.map(a=>a.id)),names=new Set(),enemies=[],profile=[];
 for(let i=0;i<count;i++){
  const f=family==='AUTO'?choose(pools[biome],rng):family;
  let [noun,role]=choose(roles[f],rng);
  if(i===0&&count>1&&formation&&['caster','ranged'].includes(role)){const frontRole=roles[f].find(x=>['guard','striker','swift'].includes(x[1]));if(frontRole)[noun,role]=frontRole}
  const jitter=.92+rng()*.16;
  const weight={guard:1.22,striker:1,swift:.82,ranged:.83,caster:.78}[role];
  let name=choose(adjectives[biome],rng)+' '+noun+(boss?' Sovereign':elite?' Veteran':'');
  if(names.has(name))name+=' '+(i+1);names.add(name);
  let id='E'+(i+1),n=i+1;while(used.has(id))id='E'+(++n);used.add(id);
  const ranged=role==='ranged',magic=role==='caster'||f==='ELEMENTAL',guard=role==='guard';
  const mp=magic?(boss?28:elite?20:12):0;
  const maxHP=bounded(hpBudget/count*weight*jitter,4,1000000);
  const impact=meanHP*.11*d.dmg*readiness*relative*Math.sqrt(living.length/count)*(boss?1.12:1);
  const atk=bounded((avg(targets,a=>a.def+a.grd*.5)+impact)*jitter,1,1000000);
  const matk=bounded((avg(living,a=>a.mdef)+impact)*jitter,1,1000000);
  const element=f==='UNDEAD'?'DARK':f==='CASTER'?'ARCANE':elements[biome];
  const a={id,name,side:'ENEMY',player:false,row:formation&&i>0&&['caster','ranged'].includes(role)?'BACK':'FRONT',hp:maxHP,maxHP,mp,maxMP:mp,atk:magic?0:atk,matk:magic?matk:0,def:bounded(offense*(guard?.43:.24),0,1000000),mdef:bounded(offense*(magic?.36:.2),0,1000000),spd:bounded(spd*(role==='swift'?1.2:guard?.78:1)*jitter,1,1000000),per:0,grd:guard?bounded(offense*.12,0,1000000):0,guardProficiency:0,wis:0,healBonus:0,defending:false,affinities:{},susceptibilities:{},abilities:[]};
  if(f==='UNDEAD'){a.affinities.LIGHT='WEAK';a.susceptibilities.POISON='IMMUNE'}
  if(f==='CONSTRUCT'){a.affinities.SLASH='RESIST';a.susceptibilities.STUN='RESISTANT'}
  if(f==='ELEMENTAL'){a.affinities[element]='RESIST';const opposite={FIRE:'WATER',WATER:'LIGHTNING',ICE:'FIRE',EARTH:'WIND',WIND:'EARTH',ARCANE:'DARK'}[element];if(opposite)a.affinities[opposite]='WEAK'}
  if(magic){
   a.abilities.push(damage('spark',element.toLowerCase().replace(/^./,x=>x.toUpperCase())+' Spark','MAGICAL',.8,0,null,element,'MAGIC'),damage('surge','Elemental Surge','MAGICAL',1.25,4,null,element,'MAGIC'));
   if(difficulty!=='EASY'&&(enemyLevel>=3||elite||boss))a.abilities.push(status('hex','Binding Hex',4,'ENEMY',[effect('SLOW',2)]));
  }else{
   const form=f==='BEAST'||ranged?'PIERCE':guard?'BLUNT':'SLASH',range=ranged?'RANGED':'MELEE';
   a.abilities.push(damage('attack',ranged?'Quick Shot':f==='BEAST'?'Bite':'Ordinary Attack','PHYSICAL',1,0,form,null,range));
   if(difficulty!=='EASY'&&(enemyLevel>=3||elite||boss))a.abilities.push(damage('heavy',ranged?'Heavy Shot':f==='BEAST'?'Rending Bite':'Heavy Strike','PHYSICAL',.8,0,form,null,range,[effect(f==='BEAST'?'BLEED':'WEAKEN',2,'ON_DAMAGE',f==='BEAST'?{stat:'ATK',coefficient:.15}:{})]));
  }
  if(boss){a.susceptibilities.STUN='RESISTANT';a.susceptibilities.SLEEP='RESISTANT';a.susceptibilities.FREEZE='RESISTANT'}
  enemies.push(a);profile.push({id,name,family:f,role,level:enemyLevel});
 }
 const weightedTotal=enemies.reduce((s,a)=>s+a.maxHP,0);
 for(const a of enemies)a.hp=a.maxHP=bounded(a.maxHP/weightedTotal*hpBudget,4,1000000);
 const config={name:biome[0]+biome.slice(1).toLowerCase()+' · '+difficulty[0]+difficulty.slice(1).toLowerCase()+' encounter',opening,formation,actors:[...structuredClone(party),...enemies]};
 validateCustom(config,{mode:'SOLO',companionIds:[]});
 const warnings=['Difficulty is a heuristic, not a guaranteed outcome. Preview and edit before starting.'];
 if(!living.some(a=>a.abilities?.some(b=>b.kind==='DAMAGE'&&b.mpCost<=a.mp&&((b.category==='MAGICAL'?a.matk:a.atk)>0))))warnings.push('No living ally has an affordable damaging ability with a positive attack stat.');
 if(party.find(a=>a.player)?.hp===0)warnings.push('Primary player is down; check control mode and party readiness.');
 if(hpRatio<.35)warnings.push('Party HP is very low; consider postponing combat.');
 if(boss)warnings.push('Boss is an explicitly selected solo archetype; no automatic story trigger or phases.');
 return {config,preview:{seed,biome,family,difficulty,partyLevel:level,enemyLevel,opening,formation,count,partyHPPercent:Math.round(hpRatio*100),partyMPPercent:Math.round(mpRatio*100),readiness:Math.round(readiness*100),enemies:profile.map((p,i)=>({...p,hp:enemies[i].hp,mp:enemies[i].mp,atk:enemies[i].atk,matk:enemies[i].matk,def:enemies[i].def,mdef:enemies[i].mdef,spd:enemies[i].spd,row:enemies[i].row,abilities:enemies[i].abilities.map(b=>b.name)})),warnings}};
}
