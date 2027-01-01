// Contextual, seeded sandbox encounter drafts. No campaign reads/writes or model calls.
import {validateCustom,MAX_CONFIG_BYTES} from './encounter.js';
import {BIOMES,FAMILIES,TERRAIN,CONDITIONS,TIMES,BOSS_COMPOSITIONS,ROLES,contextPool,enemyName} from './ecology.js';
import {probeEncounter} from './balance.js';
import {BESTIARY,speciesPool,identityName} from './bestiary.js';
import {validateIdentity} from './identity.js';
export {BIOMES,FAMILIES,TERRAIN,CONDITIONS,TIMES,BOSS_COMPOSITIONS};
export const DIFFICULTIES=Object.freeze(['EASY','NORMAL','HARD','ELITE','BOSS']);
export const SCALING_MODES=Object.freeze(['ADAPTIVE','LEVEL','FIXED']);
// Campaign-neutral level-1 profiles; explicit named overrides remain final.
const roleBase={guard:{hp:58,atk:14,matk:12,def:9,mdef:5,spd:8,grd:4},striker:{hp:42,atk:17,matk:13,def:5,mdef:4,spd:10,grd:0},swift:{hp:32,atk:14,matk:12,def:4,mdef:4,spd:14,grd:0},ranged:{hp:35,atk:15,matk:12,def:4,mdef:5,spd:11,grd:0},caster:{hp:32,atk:9,matk:17,def:3,mdef:8,spd:10,grd:0}};
export const DEFAULT_CURVE=Object.freeze({hpGrowth:8,statGrowth:5,mpGrowth:3,baseScale:100});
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
const MAGIC_BASE=new Set(['fire','ice','water','wind','earth','arcane','dark','light','lightning']);
const basicPhysical={bite:['Bite','PIERCE','MELEE'],tusk:['Gore','PIERCE','MELEE'],claw:['Claw','SLASH','MELEE'],ram:['Body Slam','BLUNT','MELEE'],sword:['Weapon Strike','SLASH','MELEE'],vine:['Vine Lash','BLUNT','MELEE'],feather:['Quill Shot','PIERCE','RANGED'],bolt:['Bolt Shot','PIERCE','RANGED'],splash:['Caustic Splash','BLUNT','RANGED']};
const physicalMoves={rend:['Rending Strike','BLEED','SLASH',{stat:'ATK',coefficient:.15}],trip:['Hamstring','SLOW','BLUNT',{}],charge:['Charging Impact','WEAKEN','BLUNT',{}],maul:['Maul','ARMOR_BREAK','SLASH',{}],roar:['Intimidating Roar','WEAKEN','BLUNT',{}],crush:['Crushing Blow','ARMOR_BREAK','BLUNT',{}],venom:['Venom Fang','POISON','PIERCE',{stat:'ATK',coefficient:.22}],weaken:['Withering Strike','WEAKEN','BLUNT',{}],root:['Entangling Vine','SLOW','BLUNT',{}],blind:['Dazzling Shot','BLIND','PIERCE',{}],rendshot:['Rending Shot','BLEED','PIERCE',{stat:'ATK',coefficient:.15}],acidshot:['Corrosive Splash','ARMOR_BREAK','BLUNT',{}]};
const magicalMoves={glare:['Dazzling Hex','BLIND','ARCANE'],chill:['Chill','SLOW','ICE'],gust:['Gale','SLOW','WIND'],rootmagic:['Binding Roots','SLOW','EARTH'],rot:['Withering Spore','WEAKEN','EARTH'],curse:['Withering Curse','WEAKEN','DARK'],flame:['Searing Flame','BURN','FIRE'],glarelite:['Radiant Seal','BLIND','LIGHT']};
function makeMove(k){
 if(basicPhysical[k]){const [name,form,range]=basicPhysical[k];return damage(k,name,'PHYSICAL',1,0,form,null,range);}
 if(MAGIC_BASE.has(k))return damage(k,k[0].toUpperCase()+k.slice(1)+' Spark','MAGICAL',.8,0,null,k.toUpperCase(),'MAGIC');
 if(k.startsWith('surge'))return damage(k,k.slice(5).replace(/^./,x=>x.toUpperCase())+' Surge','MAGICAL',1.25,4,null,k.slice(5).toUpperCase(),'MAGIC');
 if(k==='fortify')return {...status(k,'Fortify',0,'SELF',[effect('PROTECT',2)]),spell:false};
 if(k==='ward')return status(k,'Arcane Ward',3,'SELF',[effect('BARRIER',2,'ON_USE',{stat:'MATK',coefficient:.8})]);
 if(k==='silence')return status(k,'Seal Magic',4,'ENEMY',[effect('SILENCE',1)]);
 if(magicalMoves[k]){const [name,st,elem]=magicalMoves[k];return damage(k,name,'MAGICAL',.75,3,null,elem,'MAGIC',[effect(st,2,'ON_DAMAGE',st==='BURN'?{stat:'MATK',coefficient:.2}:{})]);}
 const [name,st,form,pot]=physicalMoves[k];return damage(k,name,'PHYSICAL',.85,0,form,null,['blind','rendshot','acidshot'].includes(k)?'RANGED':'MELEE',[effect(st,2,'ON_DAMAGE',pot)]);
}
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
 const scaling=selected('scaling',SCALING_MODES,'ADAPTIVE');
 const curve={...DEFAULT_CURVE,...(options.curve??{})};
 if(options.curve!=null&&(typeof options.curve!=='object'||Array.isArray(options.curve)||Object.keys(options.curve).some(k=>!Object.hasOwn(DEFAULT_CURVE,k))))throw new Error('Invalid scaling curve fields.');
 for(const k of Object.keys(DEFAULT_CURVE))if(!Number.isFinite(curve[k])||curve[k]<(k==='baseScale'?1:0)||curve[k]>(k==='baseScale'?1000:100))throw new Error('Invalid curve '+k+' (growth 0–100%, base scale 1–1000%).');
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
 const named=(options.namedEnemies??[]);
 if(!Array.isArray(named)||named.length>6)throw new Error('Provide at most six named enemies.');
 const specifications=named.map(validateIdentity);
 const requested=options.count===0||options.count===undefined?specifications.length:options.count;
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
 if(specifications.length>count)throw new Error('Named enemy count exceeds enemy slots.');
 if(!Array.isArray(explicit)||explicit.length>count||explicit.some(n=>typeof n!=='string'||!n.trim()||n.length>80))throw new Error('Enemy names must be an array of 1–80 character names, no more than enemy count.');

 const meanHP=avg(living,a=>a.maxHP),front=living.filter(a=>a.row==='FRONT'),targets=formation&&front.length?front:living;
 const offense=avg(living,a=>Math.max(a.atk,a.matk)),spd=avg(living,a=>a.spd);
 // Difficulty changes total HP budget, not a second application of party level to already-scaled stats.
 const enemyLevel=bounded(level+d.level,1,100),relative=1+(enemyLevel-level)*.045;
 const hpBudget=meanHP*living.length*.88*d.hp*readiness*relative;
 const used=new Set(party.map(a=>a.id)),names=new Set(),enemies=[],profile=[],generationNotes=[];
 const pool=speciesPool(biome,family,context,condition);
 let association=null;
 for(let i=0;i<count;i++){
  const spec=specifications[i];
  const candidates=spec?BESTIARY.filter(s=>s.family===spec.family):pool;
  const compatible=association?candidates.filter(s=>s.group===association):candidates;
  const available=compatible.length?compatible:candidates;
  const terrainGroups={DENSE_THICKET:['wild','fae'],CLEARING:['wild'],TRAIL:['wild','human'],NARROW_PASS:['burrow','construct'],ALLEY:['human'],MARKET:['human'],SHRINE:['divine','grave','construct'],FLOODED:['wet','rot'],DEEP_WATER:['wet'],DUNES:['wild','burrow']}[terrain]??[];
  const weighted=available.flatMap(s=>[s,...(terrainGroups.includes(s.group)?[s]:[]),...(time==='NIGHT'&&['grave','dream','abyss'].includes(s.group)?[s]:[])]);
  let species=spec?.template?BESTIARY.find(s=>s.id===spec.template):choose(weighted,rng);
  if(!species)throw new Error('No matching species template.');
  if(!association)association=species.group;
  if(!species.habitats.includes(biome)&&biome!=='OTHER')generationNotes.push(species.species+' is outside its usual habitat; review narrative fit.');
  const f=species.family,role=spec?.role??species.role,rank=ranks[i];
  const identity=identityName(species,rank,rng);
  let name=spec?.name??explicit[i]??identity.name;
  if(!spec&&!explicit[i]&&names.has(name))name=name.slice(0,75)+' '+(i+1);names.add(name);
  let id='E'+(i+1),n=i+1;while(used.has(id))id='E'+(++n);used.add(id);
  const localLevel=spec?.level??enemyLevel,levelFactor=Math.max(.35,Math.min(3,1+(localLevel-enemyLevel)*.055));
  const jitter=(.92+rng()*.16)*species.variance;
  const weight={guard:1.22,striker:1,swift:.82,ranged:.83,caster:.78}[role]*(rank==='BOSS'?2.8:rank==='ELITE'?1.5:1);
  const magic=role==='caster'||MAGIC_BASE.has(species.basic)||species.moves.some(k=>magicalMoves[k]||k==='silence'||k==='ward'||k.startsWith('surge')),guard=role==='guard';
  const mp=magic?(rank==='BOSS'?28:rank==='ELITE'?20:12):0;
  const maxHP=bounded(hpBudget/count*weight*jitter,4,1000000);
  const impact=meanHP*.145*d.dmg*readiness*relative*Math.sqrt(living.length/slotCount)*(rank==='BOSS'?1.15:rank==='ELITE'?1.1:1)*levelFactor;
  const atk=bounded((avg(targets,a=>a.def+a.grd*.5)+impact)*jitter,1,1000000);
  const matk=bounded((avg(living,a=>a.mdef)+impact)*jitter,1,1000000);
  const a={id,name,side:'ENEMY',player:false,row:formation&&i>0&&['caster','ranged'].includes(role)?'BACK':'FRONT',hp:maxHP,maxHP,mp,maxMP:mp,atk:magic?bounded(atk*.78,1,1000000):atk,matk:magic?matk:0,def:bounded(offense*(guard?.43:.24)*levelFactor,0,1000000),mdef:bounded(offense*(magic?.36:.2)*levelFactor,0,1000000),spd:bounded(spd*(role==='swift'?1.2:guard?.78:1)*jitter,1,1000000),per:0,grd:guard?bounded(offense*.12,0,1000000):0,guardProficiency:0,wis:0,healBonus:0,defending:false,affinities:{},susceptibilities:{},abilities:[],rank,roundActions:slots[i],resolve:count===1||count<living.length||rank!=='NORMAL',identity:{family:f,species:spec?.species??(spec&&!spec.template?'Unspecified':species.species),variant:spec||explicit[i]?'Named':identity.variant,role,level:localLevel,origin:spec||explicit[i]?'CUSTOM':'GENERATED',...(spec?.lore?{lore:spec.lore}:{})}};
  if(f==='UNDEAD'){a.affinities.LIGHT='WEAK';a.susceptibilities.POISON='IMMUNE'}
  if(f==='CONSTRUCT'){a.affinities.SLASH='RESIST';a.resolve=true}
  if(f==='ELEMENTAL'){const elem=species.basic.toUpperCase();a.affinities[elem]='RESIST';const opposite={FIRE:'WATER',WATER:'LIGHTNING',ICE:'FIRE',EARTH:'WIND',WIND:'EARTH',ARCANE:'DARK'}[elem];if(opposite)a.affinities[opposite]='WEAK'}
  if(f==='PLANT'){a.affinities.FIRE='WEAK';a.susceptibilities.POISON='RESISTANT'}
  if(f==='SLIME'){a.affinities.BLUNT='RESIST';a.affinities.ICE='WEAK'}
  if(f==='DEMON'){a.affinities.LIGHT='WEAK';a.affinities.DARK='RESIST'}
  if(f==='CELESTIAL'){a.affinities.DARK='WEAK';a.affinities.LIGHT='RESIST'}
  if(f==='DRACONIC')a.affinities.FIRE='RESIST';
  a.abilities.push(makeMove(species.basic));
  const shuffled=[...species.moves];const first=shuffled.splice(Math.floor(rng()*shuffled.length),1)[0];const extraRoll=rng();
  if(difficulty!=='EASY'&&(localLevel>=3||elite||boss)){
   a.abilities.push(makeMove(first));
   if(rank!=='NORMAL'||extraRoll<.65)a.abilities.push(makeMove(shuffled[0]));
  }
  if(magic)a.abilities.push(damage('fallback','Physical Strike','PHYSICAL',1,0,'BLUNT',null,'MELEE'));
  enemies.push(a);profile.push({id,name,...a.identity,rank,level:localLevel,template:species.id,...(spec?.lore?{lore:spec.lore}:{})});
 }
 const weightedTotal=enemies.reduce((s,a)=>s+a.maxHP,0);
 for(const [i,a] of enemies.entries()){
  const levelFactor=Math.max(.35,Math.min(3,1+(a.identity.level-enemyLevel)*.055));
  a.hp=a.maxHP=bounded(a.maxHP/weightedTotal*hpBudget*levelFactor,4,1000000);
  if(scaling!=='ADAPTIVE'){
   const species=BESTIARY.find(t=>t.id===profile[i].template),base=roleBase[a.identity.role],rank=a.rank;
   const rankHP=rank==='BOSS'?3:rank==='ELITE'?1.65:1,rankStat=rank==='BOSS'?1.35:rank==='ELITE'?1.15:1;
   const lv=scaling==='LEVEL'?a.identity.level-1:0,scale=curve.baseScale/100,stat=1+lv*curve.statGrowth/100;
   const hpFactor=1+lv*curve.hpGrowth/100,mpFactor=1+lv*curve.mpGrowth/100;
   const magic=a.matk>0;
   a.hp=a.maxHP=bounded(base.hp*species.variance*rankHP*scale*hpFactor,4,1000000);
   a.mp=a.maxMP=bounded(a.maxMP*scale*mpFactor,0,1000000);
   for(const k of ['atk','def','mdef','grd'])a[k]=bounded(base[k]*species.variance*rankStat*scale*stat,k==='atk'?1:0,1000000);
   a.matk=magic?bounded(base.matk*species.variance*rankStat*scale*stat,1,1000000):0;
   // Speed progresses more slowly to retain role differences at high level.
   a.spd=bounded(base.spd*species.variance*(1+lv*curve.statGrowth/400),1,1000000);
  }
  const o=specifications[i]?.overrides;
  if(o){Object.assign(a,structuredClone(o));if(o.maxHP!==undefined&&o.hp===undefined)a.hp=a.maxHP;if(o.maxMP!==undefined&&o.mp===undefined)a.mp=a.maxMP;}
  profile[i].rank=a.rank;
 }
 const config={name:biome[0]+biome.slice(1).toLowerCase()+' · '+difficulty[0]+difficulty.slice(1).toLowerCase()+' encounter',opening,formation,actors:[...structuredClone(party),...enemies]};
 validateCustom(config,{mode:'SOLO',companionIds:[]});
 const probes=options.estimate===false?[]:probeEncounter(config),adjustment='NONE';
 const threat=probes.length===0?'NOT_ESTIMATED':probes.every(p=>p.outcome==='DEFEAT')?'OVERWHELMING':probes.some(p=>p.outcome==='DEFEAT'||p.outcome==='LIMIT'||p.alliesDown>0||p.partyHPPercent<35)?'DANGEROUS':probes.every(p=>p.outcome==='VICTORY'&&p.partyHPPercent>=85)?'LOW':'MODERATE';
 const warnings=['Difficulty is a heuristic, not a guaranteed outcome. Preview and edit before starting.'];
 if(scaling!=='ADAPTIVE')warnings.push('Party-independent stats; difficulty changes composition/rank. '+(scaling==='FIXED'?'Level is a label for numeric stats; ability availability can still use level.':'Level curve scales the template profile by absolute enemy level.')+' Named stat overrides win.');
 if(!living.some(a=>a.abilities?.some(b=>b.kind==='DAMAGE'&&b.mpCost<=a.mp&&((b.category==='MAGICAL'?a.matk:a.atk)>0))))warnings.push('No living ally has an affordable damaging ability with a positive attack stat.');
 if(party.find(a=>a.player)?.hp===0)warnings.push('Primary player is down; check control mode and party readiness.');
 if(hpRatio<.35)warnings.push('Party HP is very low; consider postponing combat.');
 warnings.push(...new Set(generationNotes));
 if(threat==='OVERWHELMING')warnings.push('Both sampled strategies lost. Consider changing the draft; no automatic stat adjustment.');
 if(threat==='DANGEROUS')warnings.push('At least one sample struggled, lost, or exhausted the action budget. Review resources and turn economy.');
 if(boss)warnings.push('Boss composition is explicit; no automatic story trigger or phases.');
 if(probes.some(p=>p.outcome==='LIMIT'))warnings.push('A bounded simulation did not finish; check for stalemate or excessive durability.');
 if(probes.every(p=>p.outcome==='VICTORY'&&p.partyHPPercent>=85)&&probes.length&&difficulty!=='EASY')warnings.push('Both sample policies won comfortably; review difficulty.');
 return {config,preview:{seed,scaling,...(scaling!=='ADAPTIVE'?{curve}:{}),biome,terrain,condition,time,bossComposition:style,family,difficulty,enemySlots:enemies.reduce((n,a)=>n+(a.roundActions??1),0),probes,adjustment,threat,partyLevel:level,enemyLevel,opening,formation,count,partyHPPercent:Math.round(hpRatio*100),partyMPPercent:Math.round(mpRatio*100),readiness:Math.round(readiness*100),enemies:profile.map((p,i)=>({...p,hp:enemies[i].hp,mp:enemies[i].mp,atk:enemies[i].atk,matk:enemies[i].matk,def:enemies[i].def,mdef:enemies[i].mdef,spd:enemies[i].spd,row:enemies[i].row,roundActions:enemies[i].roundActions,resolve:enemies[i].resolve,abilities:enemies[i].abilities.map(b=>b.name)})),warnings}};
}
