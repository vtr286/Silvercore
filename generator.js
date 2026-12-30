// Contextual, seeded sandbox encounter drafts. No campaign reads/writes or model calls.
import {validateCustom,MAX_CONFIG_BYTES} from './encounter.js';
import {BIOMES,FAMILIES,TERRAIN,CONDITIONS,TIMES,BOSS_COMPOSITIONS,ROLES,contextPool,enemyName} from './ecology.js';
import {probeEncounter} from './balance.js';
export {BIOMES,FAMILIES,TERRAIN,CONDITIONS,TIMES,BOSS_COMPOSITIONS};
export const DIFFICULTIES=Object.freeze(['EASY','NORMAL','HARD','ELITE','BOSS']);
const OPENINGS=['STANDARD','PREEMPTIVE','AMBUSHED','FLANKING','ENCIRCLED'];
const tune={EASY:{hp:.65,dmg:.72,level:-1},NORMAL:{hp:1,dmg:1,level:0},HARD:{hp:1.28,dmg:1.2,level:1},ELITE:{hp:1.6,dmg:1.36,level:2},BOSS:{hp:2.05,dmg:1.55,level:3}};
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
 const selected=(k,values,defaultValue)=>check(options[k]??defaultValue,values.includes(options[k]??defaultValue),'Unknown '+k+'.');
 const terrain=selected('terrain',TERRAIN,'AUTO'),condition=selected('condition',CONDITIONS,'NATURAL'),time=selected('time',TIMES,'DAY'),composition=selected('bossComposition',BOSS_COMPOSITIONS,'AUTO');
 const context=contextPool(biome,terrain,condition,time);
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
 if(!Number.isInteger(requested)||requested<0||requested>6)throw new Error('Enemy count must be Auto (0) or 1–6.');
 const style=boss?(composition==='AUTO'?(requested>1?'ADDS':requested===1?'SOLO':choose(['SOLO','ADDS','MULTIPLE'],rng)):composition):null;
 if(boss&&((style==='SOLO'&&requested>1)||(style!=='SOLO'&&requested===1)))throw new Error('Solo boss requires one enemy; Adds / Multiple requires at least two.');
 const count=boss?(requested||(style==='SOLO'?1:style==='MULTIPLE'?2:Math.min(3,Math.max(2,living.length)))):requested||bounded(living.length+(difficulty==='EASY'?-1:difficulty==='HARD'?1:elite?-1:0),1,6);
 const ranks=Array.from({length:count},(_,i)=>boss?(style==='MULTIPLE'?(i<2?'BOSS':'NORMAL'):i===0?'BOSS':i===1&&count>=3?'ELITE':'NORMAL'):elite&&i===0?'ELITE':'NORMAL');
 const slots=ranks.map(()=>1);
 const desiredSlots=Math.min(count*3,Math.max(count,Math.ceil(living.length*(boss?1:difficulty==='EASY'?.5:.8))));
 const priority=ranks.map((r,i)=>i).sort((a,b)=>['BOSS','ELITE','NORMAL'].indexOf(ranks[a])-['BOSS','ELITE','NORMAL'].indexOf(ranks[b]));
 for(let i=0;slots.reduce((a,b)=>a+b,0)<desiredSlots;i++){const ix=priority[i%count];if(slots[ix]<3)slots[ix]++;}

 const slotCount=slots.reduce((a,b)=>a+b,0);
 const explicit=options.enemyNames??[];
 if(!Array.isArray(explicit)||explicit.length>count||explicit.some(n=>typeof n!=='string'||!n.trim()||n.length>80))throw new Error('Enemy names must be an array of 1–80 character names, no more than enemy count.');

 const meanHP=avg(living,a=>a.maxHP),front=living.filter(a=>a.row==='FRONT'),targets=formation&&front.length?front:living;
 const offense=avg(living,a=>Math.max(a.atk,a.matk)),spd=avg(living,a=>a.spd);
 // Difficulty changes total HP budget, not a second application of party level to already-scaled stats.
 const enemyLevel=bounded(level+d.level,1,100),relative=1+(enemyLevel-level)*.045;
 const hpBudget=meanHP*living.length*.88*d.hp*readiness*relative;
 const used=new Set(party.map(a=>a.id)),names=new Set(),enemies=[],profile=[];
 for(let i=0;i<count;i++){
  const f=family==='AUTO'?choose(context.families,rng):family;
  const rank=ranks[i];let [noun,role]=choose(ROLES[f],rng);
  if(i===0&&count>1&&formation&&['caster','ranged'].includes(role)){const frontRole=ROLES[f].find(x=>['guard','striker','swift'].includes(x[1]));if(frontRole)[noun,role]=frontRole}
  const jitter=.92+rng()*.16;
  const weight={guard:1.22,striker:1,swift:.82,ranged:.83,caster:.78}[role]*(rank==='BOSS'?2.8:rank==='ELITE'?1.5:1);
  let name=explicit[i]??enemyName(f,noun,context.prefix,rank,rng);
  if(!explicit[i]&&names.has(name))name=name.slice(0,75)+' '+(i+1);names.add(name);
  let id='E'+(i+1),n=i+1;while(used.has(id))id='E'+(++n);used.add(id);
  const ranged=role==='ranged',magic=role==='caster'||f==='ELEMENTAL'||f==='SPIRIT'&&role!=='guard',guard=role==='guard';
  const mp=magic?(rank==='BOSS'?28:rank==='ELITE'?20:12):0;
  const maxHP=bounded(hpBudget/count*weight*jitter,4,1000000);
  const impact=meanHP*.145*d.dmg*readiness*relative*Math.sqrt(living.length/slotCount)*(rank==='BOSS'?1.15:rank==='ELITE'?1.1:1);
  const atk=bounded((avg(targets,a=>a.def+a.grd*.5)+impact)*jitter,1,1000000);
  const matk=bounded((avg(living,a=>a.mdef)+impact)*jitter,1,1000000);
  const element=['UNDEAD','DEMON','ABERRATION'].includes(f)?'DARK':f==='CASTER'?'ARCANE':f==='CELESTIAL'?'LIGHT':context.element;
  const a={id,name,side:'ENEMY',player:false,row:formation&&i>0&&['caster','ranged'].includes(role)?'BACK':'FRONT',hp:maxHP,maxHP,mp,maxMP:mp,atk:magic?bounded(atk*.78,1,1000000):atk,matk:magic?matk:0,def:bounded(offense*(guard?.43:.24),0,1000000),mdef:bounded(offense*(magic?.36:.2),0,1000000),spd:bounded(spd*(role==='swift'?1.2:guard?.78:1)*jitter,1,1000000),per:0,grd:guard?bounded(offense*.12,0,1000000):0,guardProficiency:0,wis:0,healBonus:0,defending:false,affinities:{},susceptibilities:{},abilities:[],rank,roundActions:slots[i],resolve:count===1||count<living.length||rank!=='NORMAL'};
  if(f==='UNDEAD'){a.affinities.LIGHT='WEAK';a.susceptibilities.POISON='IMMUNE'}
  if(f==='CONSTRUCT'){a.affinities.SLASH='RESIST';a.resolve=true}
  if(f==='ELEMENTAL'){a.affinities[element]='RESIST';const opposite={FIRE:'WATER',WATER:'LIGHTNING',ICE:'FIRE',EARTH:'WIND',WIND:'EARTH',ARCANE:'DARK'}[element];if(opposite)a.affinities[opposite]='WEAK'}
  if(magic){
   a.abilities.push(damage('spark',element.toLowerCase().replace(/^./,x=>x.toUpperCase())+' Spark','MAGICAL',.8,0,null,element,'MAGIC'),damage('surge','Elemental Surge','MAGICAL',1.25,4,null,element,'MAGIC'));
   if(difficulty!=='EASY'&&(enemyLevel>=3||elite||boss))a.abilities.push(status('hex','Binding Hex',4,'ENEMY',[effect('SLOW',2)]));
  }else{
   const form=f==='BEAST'||ranged?'PIERCE':guard?'BLUNT':'SLASH',range=ranged?'RANGED':'MELEE';
   a.abilities.push(damage('attack',ranged?'Quick Shot':f==='BEAST'?'Bite':'Ordinary Attack','PHYSICAL',1,0,form,null,range));
   if(difficulty!=='EASY'&&(enemyLevel>=3||elite||boss))a.abilities.push(damage('heavy',ranged?'Heavy Shot':f==='BEAST'?'Rending Bite':'Heavy Strike','PHYSICAL',.8,0,form,null,range,[effect(f==='BEAST'?'BLEED':'WEAKEN',2,'ON_DAMAGE',f==='BEAST'?{stat:'ATK',coefficient:.15}:{})]));
  }
  if(f==='PLANT'){a.affinities.FIRE='WEAK';a.susceptibilities.POISON='RESISTANT'}
  if(f==='SLIME'){a.affinities.BLUNT='RESIST';a.affinities.ICE='WEAK'}
  if(f==='DEMON'){a.affinities.LIGHT='WEAK';a.affinities.DARK='RESIST'}
  if(f==='CELESTIAL'){a.affinities.DARK='WEAK';a.affinities.LIGHT='RESIST'}
  if(f==='DRACONIC')a.affinities.FIRE='RESIST';
  if(magic)a.abilities.push(damage('fallback','Physical Strike','PHYSICAL',1,0,'BLUNT',null,'MELEE'));
  const advanced=difficulty!=='EASY'&&(enemyLevel>=3||elite||boss);
  const familySkill={
   ARTHROPOD:['Venom Fang','POISON',{stat:'ATK',coefficient:.22},'PIERCE'],
   PLANT:['Entangling Vine','SLOW',{},'BLUNT'],
   SLIME:['Corrosive Splash','ARMOR_BREAK',{},'BLUNT'],
   DRACONIC:['Terrifying Rend','WEAKEN',{},'SLASH'],
   DEMON:['Hellclaw','BLEED',{stat:'ATK',coefficient:.2},'SLASH'],
   ABERRATION:['Warping Touch','BLIND',{},'BLUNT'],
   CONSTRUCT:['Crushing Ram','ARMOR_BREAK',{},'BLUNT'],
   HUMANOID:['Hamstring','SLOW',{},'SLASH'],
   UNDEAD:['Grave Touch','WEAKEN',{},'BLUNT'],
   BEAST:['Hamstring Bite','SLOW',{},'PIERCE']
  }[f];
  if(advanced&&!magic&&familySkill){
   const [label,st,pot,form]=familySkill;
   a.abilities.push(damage('special',label,'PHYSICAL',.9,0,form,null,ranged?'RANGED':'MELEE',[effect(st,2,'ON_DAMAGE',pot)]));
  }
  if(advanced&&magic){
   const variant={SPIRIT:['Veil Curse','WEAKEN'],CASTER:['Seal Magic','SILENCE'],CELESTIAL:['Radiant Seal','BLIND'],UNDEAD:['Withering Curse','WEAKEN'],ABERRATION:['Void Hex','BLIND'],DEMON:['Dread Hex','WEAKEN'],PLANT:['Binding Roots','SLOW'],DRACONIC:['Dread Presence','SLOW']}[f];
   if(variant)a.abilities.push(status('special',variant[0],3,'ENEMY',[effect(variant[1],1)]));
  }
  enemies.push(a);profile.push({id,name,family:f,role,rank,level:enemyLevel});
 }
 const weightedTotal=enemies.reduce((s,a)=>s+a.maxHP,0);
 for(const a of enemies)a.hp=a.maxHP=bounded(a.maxHP/weightedTotal*hpBudget,4,1000000);
 const config={name:biome[0]+biome.slice(1).toLowerCase()+' · '+difficulty[0]+difficulty.slice(1).toLowerCase()+' encounter',opening,formation,actors:[...structuredClone(party),...enemies]};
 validateCustom(config,{mode:'SOLO',companionIds:[]});
 let probes=[],adjustment='NONE';
 if(options.estimate!==false){
  probes=probeEncounter(config);
  const easy=probes.every(p=>p.outcome==='VICTORY'&&p.alliesDown===0&&p.partyHPPercent>=85&&p.enemyDamage<meanHP*.35);
  const tough=probes.every(p=>p.outcome==='DEFEAT');
  let scale=1;
  if(easy&&['HARD','ELITE','BOSS'].includes(difficulty)){scale=1.15;adjustment='PRESSURE_UP'}
  if(tough&&['EASY','NORMAL'].includes(difficulty)){scale=.85;adjustment='PRESSURE_DOWN'}
  if(scale!==1){
   for(const a of enemies){a.hp=a.maxHP=bounded(a.maxHP*(scale>1?1.05:.9),4,1000000);a.atk=bounded(a.atk*scale,0,1000000);a.matk=bounded(a.matk*scale,0,1000000)}
   probes=probeEncounter(config);
  }
 }

 const warnings=['Difficulty is a heuristic, not a guaranteed outcome. Preview and edit before starting.'];
 if(!living.some(a=>a.abilities?.some(b=>b.kind==='DAMAGE'&&b.mpCost<=a.mp&&((b.category==='MAGICAL'?a.matk:a.atk)>0))))warnings.push('No living ally has an affordable damaging ability with a positive attack stat.');
 if(party.find(a=>a.player)?.hp===0)warnings.push('Primary player is down; check control mode and party readiness.');
 if(hpRatio<.35)warnings.push('Party HP is very low; consider postponing combat.');
 if(boss)warnings.push('Boss composition is explicit; no automatic story trigger or phases.');
 if(probes.some(p=>p.outcome==='LIMIT'))warnings.push('A bounded simulation did not finish; check for stalemate or excessive durability.');
 if(probes.every(p=>p.outcome==='VICTORY'&&p.partyHPPercent>=85)&&probes.length&&difficulty!=='EASY')warnings.push('Both sample policies won comfortably; review difficulty.');
 return {config,preview:{seed,biome,terrain,condition,time,bossComposition:style,family,difficulty,enemySlots:slotCount,probes,adjustment,partyLevel:level,enemyLevel,opening,formation,count,partyHPPercent:Math.round(hpRatio*100),partyMPPercent:Math.round(mpRatio*100),readiness:Math.round(readiness*100),enemies:profile.map((p,i)=>({...p,hp:enemies[i].hp,mp:enemies[i].mp,atk:enemies[i].atk,matk:enemies[i].matk,def:enemies[i].def,mdef:enemies[i].mdef,spd:enemies[i].spd,row:enemies[i].row,roundActions:enemies[i].roundActions,resolve:enemies[i].resolve,abilities:enemies[i].abilities.map(b=>b.name)})),warnings}};
}
