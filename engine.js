// SilverCore 0.6.0-alpha.4: deterministic JRPG combat, sandbox only. No I/O.
export const VERSION = '0.6.0-alpha.4';
const OPENINGS = ['STANDARD','PREEMPTIVE','AMBUSHED','FLANKING','ENCIRCLED'];
const AFFINITIES = { VERY_WEAK:150, WEAK:125, NEUTRAL:100, RESIST:75, VERY_RESIST:50, IMMUNE:0, ABSORB:100 };
const FORMS = ['SLASH','PIERCE','BLUNT'];
const ELEMENTS = ['FIRE','WATER','ICE','WIND','EARTH','LIGHTNING','LIGHT','DARK','ARCANE'];
const own = (obj,key) => Object.hasOwn(obj,key);
const clone = obj => structuredClone(obj);
const assert = (ok,msg) => { if (!ok) throw new Error(msg); };
const int = (v,min,max) => Number.isSafeInteger(v) && v>=min && v<=max;
const label = v => typeof v==='string' && v.trim().length>0 && v.length<=80;
const keys = (obj, allowed, context) => {
  assert(obj && typeof obj==='object' && !Array.isArray(obj), context+' must be an object');
  for(const key of Object.keys(obj)) assert(allowed.includes(key), context+': unsupported field '+key);
};
// Exact multiplication of decimal inputs at each specified floor boundary.
function floorProduct(...values) {
  let n=1n,d=1n;
  for(const v of values) {
    assert(Number.isFinite(v) && v>=0,'Invalid multiplier');
    const [whole,fraction='']=String(v).split('.');
    assert(/^\d+$/.test(whole) && /^\d*$/.test(fraction),'Unsupported decimal precision');
    n*=BigInt(whole+fraction); d*=10n**BigInt(fraction.length);
  }
  const answer=Number(n/d);
  assert(Number.isSafeInteger(answer),'Numeric overflow');
  return answer;
}
const tier = p => [1,1.05,1.1,1.15,1.2][Math.floor(p/25)];
const row = x => x==='FRONT'||x==='BACK';
export const STATUS_IDS=Object.freeze(['POISON','BURN','BLEED','REGEN','PROTECT','SHELL','BLIND','SLOW','HASTE','WEAKEN','ARMOR_BREAK','MIGHT','EMPOWER','STUN','FREEZE','SLEEP','SILENCE','WARD','BARRIER']);
const PERIODIC=['POISON','BURN','BLEED','REGEN'];
const DENIAL=['STUN','FREEZE','SLEEP'];
const PENALTIES=['BLIND','SLOW','WEAKEN','ARMOR_BREAK'];
const FACTORS={PROTECT:.75,SHELL:.75,BLIND:.75,SLOW:.75,HASTE:1.25,WEAKEN:.75,ARMOR_BREAK:.75,MIGHT:1.25,EMPOWER:1.25};
const potencyFields=['stat','coefficient','flat','cap'];
const validDecimal=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100&&/^\d+(\.\d{1,4})?$/.test(String(v));
// Advanced ability definitions are bounded data, never executable expressions.
const TARGET_MODES=['SINGLE','SELECTED','ROW','ALL','SELF'];
const POSITIVE=['REGEN','PROTECT','SHELL','HASTE','MIGHT','EMPOWER','WARD','BARRIER'];
const NEGATIVE=STATUS_IDS.filter(id=>!POSITIVE.includes(id));
const OPS=['APPLY_STATUS','REMOVE_STATUS','RESTORE_HP','RESTORE_MP','DRAIN_MP'];
const CMP=['LT','LTE','EQ','GTE','GT'];
function validateCondition(c,depth=0,budget={n:0}){
  assert(depth<=4&&++budget.n<=32,'Condition tree exceeds limits');
  assert(c&&typeof c==='object'&&!Array.isArray(c),'Condition must be an object');
  if(own(c,'all')||own(c,'any')){
    const k=own(c,'all')?'all':'any';keys(c,[k],'condition');
    assert(Array.isArray(c[k])&&c[k].length>=1&&c[k].length<=8,'Condition group needs 1–8 children');
    for(const child of c[k])validateCondition(child,depth+1,budget);return;
  }
  if(own(c,'not')){keys(c,['not'],'condition');validateCondition(c.not,depth+1,budget);return;}
  assert(['SOURCE','TARGET'].includes(c.subject),'Condition subject must be SOURCE or TARGET');
  if(c.metric==='STATUS'){keys(c,['subject','metric','status'],'condition');assert(STATUS_IDS.includes(c.status)||c.status==='RESOLVE','Unknown condition status');return;}
  keys(c,['subject','metric','op','value'],'condition');
  assert(['HP_PERCENT','MP_PERCENT','ROUND'].includes(c.metric)&&CMP.includes(c.op)&&(c.metric==='ROUND'?int(c.value,1,1000000):validDecimal(c.value)),'Invalid numeric condition');
}
function conditionMatches(c,source,target,round){
  if(!c)return true;
  if(c.all)return c.all.every(x=>conditionMatches(x,source,target,round));
  if(c.any)return c.any.some(x=>conditionMatches(x,source,target,round));
  if(c.not)return !conditionMatches(c.not,source,target,round);
  const a=c.subject==='SOURCE'?source:target;
  if(c.metric==='STATUS')return a.statuses.some(x=>x.status===c.status);
  const v=c.metric==='ROUND'?round:c.metric==='HP_PERCENT'?100*a.hp/a.maxHP:a.maxMP?100*a.mp/a.maxMP:0;
  return {LT:v<c.value,LTE:v<=c.value,EQ:v===c.value,GTE:v>=c.value,GT:v>c.value}[c.op];
}
function checkAmount(e,allowMax=false){
  const hasFlat=own(e,'flat'),hasStat=own(e,'stat')||own(e,'coefficient');
  assert(hasFlat!==hasStat,'Specify flat potency OR stat and coefficient');
  if(hasFlat)assert(int(e.flat,0,1000000),'Invalid flat potency');
  else assert(['ATK','MATK','WIS',...(allowMax?['MAX_HP','MAX_MP']:[])].includes(e.stat)&&validDecimal(e.coefficient),'Invalid potency source');
  if(own(e,'cap'))assert(int(e.cap,0,1000000),'Invalid potency cap');
}
// Stable stateless roll in [0,10000). The committed action index and effect/recipient
// identify each draw; rejected actions and inspection never advance randomness.
function effectRoll(seed,action,actor,ability,effect,target){
  const key=JSON.stringify([seed,action,actor,ability,effect,target]);
  let h=2166136261;for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}
  h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;
  return (h>>>0)%10000;
}
function validateEffect(e,kind){
  const op=e&&own(e,'operation')?e.operation:'APPLY_STATUS';
  assert(OPS.includes(op),'Unsupported effect operation');
  const common=['operation','condition','recipient','chance','when'];
  keys(e,[...common,...(op==='APPLY_STATUS'?['status','duration',...potencyFields,'blocks']:op==='REMOVE_STATUS'?['statuses','category']:potencyFields)],'effect');
  if(own(e,'chance'))assert(validDecimal(e.chance)&&e.chance<=100&&Math.abs(e.chance*100-Math.round(e.chance*100))<1e-8,'Chance must be 0–100 percent, at most two decimals');
  if(own(e,'when'))validateCondition(e.when);
  assert(['ON_USE','ON_DAMAGE'].includes(e.condition)&&(e.condition!=='ON_DAMAGE'||kind==='DAMAGE'),'Invalid effect trigger');
  if(own(e,'recipient'))assert(['TARGET','SOURCE'].includes(e.recipient),'Effect recipient must be TARGET or SOURCE');
  if(op==='REMOVE_STATUS'){
    assert(own(e,'statuses')!==own(e,'category'),'Specify statuses OR category');
    if(own(e,'statuses'))assert(Array.isArray(e.statuses)&&e.statuses.length>0&&e.statuses.length<=STATUS_IDS.length&&new Set(e.statuses).size===e.statuses.length&&e.statuses.every(x=>STATUS_IDS.includes(x)),'Invalid removal statuses');
    else assert(['POSITIVE','NEGATIVE','ALL'].includes(e.category),'Invalid removal category');
    return;
  }
  if(op!=='APPLY_STATUS'){checkAmount(e,true);if(op==='DRAIN_MP')assert(e.recipient!=='SOURCE','Drain requires a target recipient');return;}
  assert(STATUS_IDS.includes(e.status)&&int(e.duration,1,20),'Invalid status or duration (1–20)');
  const needsPotency=PERIODIC.includes(e.status)||e.status==='BARRIER';
  const hasFlat=own(e,'flat'),hasStat=own(e,'stat')||own(e,'coefficient');
  if(needsPotency){
    assert(hasFlat!==hasStat,'Specify flat potency OR stat and coefficient');
    if(hasFlat)assert(int(e.flat,0,1000000),'Invalid flat potency');
    else assert(['ATK','MATK','WIS'].includes(e.stat)&&validDecimal(e.coefficient),'Invalid potency source');
    if(own(e,'cap'))assert(int(e.cap,0,1000000),'Invalid potency cap');
  }else assert(!potencyFields.some(k=>own(e,k)),'Unexpected potency field');
  if(e.status==='WARD')assert(STATUS_IDS.includes(e.blocks)&&e.blocks!=='WARD','WARD must specify one named blocked status');
  else assert(!own(e,'blocks'),'Only WARD accepts blocks');
}
const ABILITY_COMMON = ['id','name','kind','mpCost','power','proficiency','spell','effects','thaw','description','cooldown','targetMode','maxTargets','requirements','powerModifiers'];
export function validateAbility(a) {
  const extra=a?.kind==='DAMAGE'?['category','form','element','range','hits']:a?.kind==='STATUS'?['targetSide','range']:[];
  keys(a,[...ABILITY_COMMON,...extra],'ability');
  assert(label(a.id)&&label(a.name)&&!['defend','reposition'].includes(a.id),'Invalid or reserved ability ID');
  assert(['DAMAGE','HEAL','STATUS'].includes(a.kind),'Unsupported ability kind');
  assert(int(a.mpCost,0,1000000)&&int(a.proficiency,0,100),'Invalid MP cost/proficiency');
  assert(typeof a.power==='number'&&Number.isFinite(a.power)&&a.power>=0&&a.power<=100&&/^\d+(\.\d{1,4})?$/.test(String(a.power)),'Power must be a nonnegative decimal with <=4 places');
  if(own(a,'targetMode'))assert(TARGET_MODES.includes(a.targetMode),'Invalid target mode');
  if(own(a,'maxTargets'))assert(a.targetMode==='SELECTED'&&int(a.maxTargets,2,6),'maxTargets requires SELECTED (2–6)');
  if(a.targetMode==='SELF')assert(a.kind==='HEAL'||(a.kind==='STATUS'&&a.targetSide==='SELF'),'SELF requires self status or heal');
  if(a.kind==='STATUS'&&a.targetSide==='SELF')assert(!a.targetMode||['SINGLE','SELF'].includes(a.targetMode),'Self status cannot target a group');
  if(own(a,'requirements'))validateCondition(a.requirements);
  if(own(a,'powerModifiers')){
    assert(['DAMAGE','HEAL'].includes(a.kind)&&Array.isArray(a.powerModifiers)&&a.powerModifiers.length<=4,'Invalid power modifiers');
    for(const m of a.powerModifiers){keys(m,['when','factor'],'power modifier');validateCondition(m.when);assert(validDecimal(m.factor)&&m.factor<=3,'Power modifier factor must be 0–3');}
  }
  if(own(a,'description'))assert(typeof a.description==='string'&&a.description.length<=1000,'Ability description must be at most 1000 characters');
  if(own(a,'cooldown'))assert(int(a.cooldown,0,10),'Cooldown must be 0–10 rounds');
  if(own(a,'spell'))assert(typeof a.spell==='boolean','spell must be boolean');
  if(own(a,'thaw'))assert(typeof a.thaw==='boolean'&&a.kind==='DAMAGE','thaw is an explicit damaging-ability property');
  if(own(a,'effects')){
    assert(Array.isArray(a.effects)&&a.effects.length<=5,'Invalid effect list');
    for(const e of a.effects){validateEffect(e,a.kind);if(e.operation==='DRAIN_MP')assert(a.kind==='DAMAGE'||(a.kind==='STATUS'&&a.targetSide==='ENEMY'),'Drain MP requires an enemy-targeted ability');}
  }
  if(a.kind==='STATUS'){
    assert(a.effects?.length>0&&['ALLY','ENEMY','SELF'].includes(a.targetSide)&&['MELEE','RANGED','MAGIC'].includes(a.range),'Invalid STATUS target or effects');
    assert(typeof a.spell==='boolean','Status ability must declare spell or nonspell');
  }
  if(a.kind==='DAMAGE') {
    assert(['PHYSICAL','MAGICAL'].includes(a.category),'Invalid damage category');
    assert(a.form===null||FORMS.includes(a.form),'Explicit form or null required');
    assert(a.element===null||ELEMENTS.includes(a.element),'Explicit element or null required');
    assert(['MELEE','RANGED','MAGIC'].includes(a.range),'Invalid range');
    assert(int(a.hits,1,20),'Hits must be 1–20');
  }
}
function validateConfig(config) {
  keys(config,['name','opening','formation','actors','combatSeed'],'encounter');
  if(own(config,'combatSeed'))assert(typeof config.combatSeed==='string'&&config.combatSeed.length>=1&&config.combatSeed.length<=80,'Combat seed must be 1–80 characters');
  assert(label(config.name)&&OPENINGS.includes(config.opening)&&typeof config.formation==='boolean','Invalid encounter metadata');
  assert(config.formation||!['FLANKING','ENCIRCLED'].includes(config.opening),'Row-based opening requires formation');
  assert(Array.isArray(config.actors)&&config.actors.length>=2&&config.actors.length<=12,'Use 2–12 actors');
  const ids=new Set();
  for(const a of config.actors) {
    keys(a,['id','name','side','player','row','hp','maxHP','mp','maxMP','atk','matk','def','mdef','spd','per','grd','guardProficiency','wis','healBonus','affinities','abilities','defending','susceptibilities','roundActions','resolve','rank','identity'],'actor');
    assert(label(a.id)&&label(a.name)&&!ids.has(a.id),'Invalid or duplicate actor ID'); ids.add(a.id);
    if(own(a,'roundActions'))assert(a.side==='ENEMY'&&int(a.roundActions,1,3),'Enemy roundActions must be 1–3');
    if(own(a,'resolve'))assert(a.side==='ENEMY'&&typeof a.resolve==='boolean','Enemy resolve must be boolean');
    if(own(a,'rank'))assert(a.side==='ENEMY'&&['NORMAL','ELITE','BOSS'].includes(a.rank),'Invalid enemy rank');

    if(own(a,'identity')){const i=a.identity; keys(i,['family','species','variant','role','level','origin','lore'],'enemy identity');assert(a.side==='ENEMY'&&['family','species','variant','role'].every(k=>typeof i[k]==='string'&&i[k].length>0&&i[k].length<=80)&&int(i.level,1,100)&&['CUSTOM','GENERATED'].includes(i.origin)&&(!own(i,'lore')||(typeof i.lore==='string'&&i.lore.length<=1000)),'Invalid enemy identity');}
    assert(['ALLY','ENEMY'].includes(a.side)&&typeof a.player==='boolean'&&(!a.player||a.side==='ALLY')&&row(a.row),'Invalid side/control/row');
    assert(int(a.maxHP,1,1000000)&&int(a.hp,0,a.maxHP)&&int(a.maxMP,0,1000000)&&int(a.mp,0,a.maxMP),'Invalid HP/MP');
    for(const k of ['atk','matk','def','mdef','spd','per','grd','wis','healBonus']) assert(int(a[k],0,1000000),'Missing or invalid '+k+' for '+a.id);
    assert(int(a.guardProficiency,0,100)&&typeof a.defending==='boolean','Missing guard proficiency/defending');
    assert(a.affinities&&typeof a.affinities==='object'&&!Array.isArray(a.affinities),'Explicit affinity map required');
    for(const [k,v] of Object.entries(a.affinities)) assert([...FORMS,...ELEMENTS].includes(k)&&own(AFFINITIES,v),'Invalid affinity');
    if(own(a,'susceptibilities')){
      keys(a.susceptibilities,STATUS_IDS,'susceptibilities');
      for(const value of Object.values(a.susceptibilities))assert(['NORMAL','RESISTANT','IMMUNE'].includes(value),'Invalid status susceptibility');
    }
    assert(Array.isArray(a.abilities)&&a.abilities.length<=30,'Explicit ability list required');
    const abilityIds=new Set();
    for(const b of a.abilities) { validateAbility(b); assert(!abilityIds.has(b.id),'Duplicate ability ID'); abilityIds.add(b.id); }
  }
  for(const side of ['ALLY','ENEMY']) {
    const list=config.actors.filter(a=>a.side===side);
    assert(list.length>=1&&list.length<=6&&list.some(a=>a.hp>0),'Each side requires 1–6 actors and a living actor');
  }
  assert(config.actors.filter(a=>a.player).length===1,'Exactly one primary player character must be designated in the fixture');
}
function passiveAffinity(target,b) {
  const key=b.element ?? (b.category==='PHYSICAL'?b.form:null);
  return {key, value:key&&own(target.affinities,key)?target.affinities[key]:'NEUTRAL'};
}
export const CONTROL_MODES=Object.freeze(['SOLO','FULL_PARTY','HYBRID']);
function validateControl(actors,primary,control) {
  keys(control,['mode','companionIds'],'party control');
  const mode=own(control,'mode')?control.mode:'SOLO';
  assert(CONTROL_MODES.includes(mode),'Unknown control mode');
  const companions=actors.filter(a=>a.side==='ALLY'&&a.id!==primary.id).map(a=>a.id);
  const selected=own(control,'companionIds')?control.companionIds:[];
  assert(Array.isArray(selected)&&new Set(selected).size===selected.length,'Companion IDs must be a unique array');
  assert(selected.every(x=>companions.includes(x)),'Only established allied companions may be selected');
  assert(mode==='HYBRID'?selected.length>0:selected.length===0,'Only HYBRID accepts companion IDs; HYBRID requires at least one');
  return {mode,ids:new Set([primary.id,...(mode==='FULL_PARTY'?companions:mode==='HYBRID'?selected:[])])};
}
export function createBattle(config,control={}) {
  validateConfig(config);
  const c=clone(config);
  const actors=c.actors;
  for(const a of actors){a.statuses=[];a.susceptibilities??={};}
  const byId=id=>actors.find(a=>a.id===id);
  const player=actors.find(a=>a.player);
  const policy=validateControl(actors,player,control);
  let delegatedActor=null;
  const controller=a=>a&&policy.ids.has(a.id)&&delegatedActor!==a.id?'PLAYER':'GM';
  const cooldowns=new Map(actors.map(a=>[a.id,new Map()]));
  const readyRound=(a,id)=>cooldowns.get(a.id).get(id)??0;
  const activeCooldowns=a=>Object.fromEntries([...cooldowns.get(a.id)].filter(([,r])=>r>round));
  const recipient=(source,target,e)=>e.recipient==='SOURCE'?source:target;
  let round=1,order=[],done=[],skipped=[],pending=[],pendingSlots=[],slotStates=[],outcome=null,actions=0,lastAction=null;
  const status=(a,id)=>a.statuses.find(e=>e.status===id);
  const factor=(a,id)=>status(a,id)?.factor??1;
  const effective=(a,stat)=>floorProduct(a[stat],...({atk:['WEAKEN','MIGHT'],matk:['EMPOWER'],def:['ARMOR_BREAK'],spd:['SLOW','HASTE']}[stat]??[]).map(id=>factor(a,id)));
  const susceptibility=(a,id)=>a.susceptibilities[id]??'NORMAL';
  const warded=(a,id)=>a.statuses.some(e=>e.status==='WARD'&&e.blocks===id);
  const spell=b=>b.spell??(b.kind==='HEAL'||b.category==='MAGICAL');
  const snapshot=(a,e)=>{
    const amount=own(e,'flat')?e.flat:floorProduct(e.stat==='MAX_HP'?a.maxHP:e.stat==='MAX_MP'?a.maxMP:effective(a,e.stat.toLowerCase()),e.coefficient);
    return Math.min(e.cap??Infinity,amount);
  };
  function remove(a,id,events,reason){
    const removed=a.statuses.filter(e=>e.status===id);
    a.statuses=a.statuses.filter(e=>e.status!==id);
    for(const e of removed)events.push({type:'EXPIRE',actor:a.id,status:e.status,reason,...(e.blocks?{blocks:e.blocks}:{})});
  }
  function applyEffect(source,target,e,events){
    const resistance=susceptibility(target,e.status);
    if(warded(target,e.status)||resistance==='IMMUNE'){
      events.push({type:'BLOCKED',actor:target.id,status:e.status,reason:warded(target,e.status)?'WARD':'IMMUNE'});return;
    }
    if(target.hp===0)return;
    if(DENIAL.includes(e.status)&&status(target,'RESOLVE')){
      events.push({type:'BLOCKED',actor:target.id,status:e.status,reason:'RESOLVE'});return;
    }
    const entry={status:e.status};
    if(PERIODIC.includes(e.status)||DENIAL.includes(e.status))entry.remaining=e.duration;
    else entry.expiresRound=round+e.duration;
    if(PERIODIC.includes(e.status)||e.status==='BARRIER'){
      entry.potency=snapshot(source,e);
      if(PERIODIC.includes(e.status)&&resistance==='RESISTANT')entry.potency=Math.floor(entry.potency/2);
    }
    if(own(FACTORS,e.status))entry.factor=resistance==='RESISTANT'&&PENALTIES.includes(e.status) ? .875 :FACTORS[e.status];
    if(e.status==='WARD')entry.blocks=e.blocks;
    const old=target.statuses.find(x=>x.status===e.status&&(e.status!=='WARD'||x.blocks===e.blocks));
    if(old){
      for(const k of ['remaining','expiresRound','potency'])if(own(entry,k))entry[k]=Math.max(entry[k],old[k]);
      Object.assign(old,entry);
    }else target.statuses.push(entry);
    events.push({type:old?'REFRESH':'APPLY',actor:target.id,...entry});
  }
  function checkOutcome(events){
    const allies=actors.some(a=>a.side==='ALLY'&&a.hp>0),enemies=actors.some(a=>a.side==='ENEMY'&&a.hp>0);
    if(allies&&enemies)return false;
    finish(allies?'VICTORY':'DEFEAT',events);return true;
  }
  function finish(value,events){
    outcome=value;for(const i of pendingSlots)slotStates[i]='CANCELLED';pending=[];pendingSlots=[];delegatedActor=null;
    for(const a of actors){a.defending=false;a.statuses=[];cooldowns.get(a.id).clear();}
    events.push({type:'END',outcome});
  }
  function newRound(){
    const priority=a=>round===1&&c.opening==='PREEMPTIVE'?(a.side==='ALLY'?0:1):round===1&&c.opening==='AMBUSHED'?(a.side==='ENEMY'?0:1):0;
    order=actors.filter(a=>a.hp>0).sort((a,b)=>priority(a)-priority(b)||effective(b,'spd')-effective(a,'spd')||b.per-a.per||actors.indexOf(a)-actors.indexOf(b)).map(a=>a.id);
    // Extra enemy slots are opt-in per actor; legacy fixtures retain identical initiative.
    for(const a of actors.filter(a=>a.hp>0))for(let i=1;i<(a.roundActions??1);i++){
      const last=order.lastIndexOf(a.id),at=Math.min(order.length,Math.max(last+2,Math.ceil(order.length*.6)));
      order.splice(at,0,a.id);
    }
    pending=[...order];pendingSlots=order.map((_,i)=>i);slotStates=order.map(()=> 'PENDING'); done=[]; skipped=[]; delegatedActor=null;
  }
  function endRound(events){
    for(const a of actors){
      if(a.hp===0)continue;
      // Loss before regeneration; fixed keyword order, independent of application order.
      for(const id of PERIODIC){
        const e=status(a,id);
        if(!e||a.hp===0)continue;
        const before=a.hp;
        a.hp=id==='REGEN'?Math.min(a.maxHP,a.hp+e.potency):Math.max(0,a.hp-e.potency);
        e.remaining--;
        events.push({type:'TICK',round,actor:a.id,status:id,potency:e.potency,hpBefore:before,hpAfter:a.hp,remaining:e.remaining});
        if(a.hp<before)remove(a,'SLEEP',events,'HP_DAMAGE');
        if(e.remaining===0)remove(a,id,events,'DURATION');
      }
    }
    for(const a of actors)if(a.hp===0)a.statuses=[];
    for(const a of actors)for(const e of [...a.statuses])if(e.expiresRound!==undefined&&e.expiresRound<=round){
      a.statuses=a.statuses.filter(x=>x!==e);events.push({type:'EXPIRE',actor:a.id,status:e.status,reason:'DURATION',...(e.blocks?{blocks:e.blocks}:{})});
    }
  }
  function advance(events){
    // All disabled turns are consumed by the engine, never an AI tool call.
    while(!outcome){
      if(checkOutcome(events))return;
      if(!pending.length){
        endRound(events);if(checkOutcome(events))return;
        round++;newRound();continue;
      }
      const a=byId(pending[0]);a.defending=false;
      const blockers=a.statuses.filter(e=>DENIAL.includes(e.status));
      if(!blockers.length)return;
      pending.shift();slotStates[pendingSlots.shift()]='SKIPPED';skipped.push(a.id);
      if(delegatedActor===a.id)delegatedActor=null;
      events.push({type:'SKIP',round,actor:a.id,statuses:blockers.map(e=>e.status)});
      if(a.resolve){
        for(const e of blockers)remove(a,e.status,events,'RESOLVE');
        const entry={status:'RESOLVE'};a.statuses.push(entry);events.push({type:'APPLY',actor:a.id,...entry});
      }else for(const e of blockers){e.remaining--;if(e.remaining===0)remove(a,e.status,events,'DURATION');}
    }
  }
  newRound();advance([]);
  function state(full=false) {
    const next=byId(pending[0]);
    const summaries=actors.map(a=>({
      id:a.id,name:a.name,side:a.side,player:policy.ids.has(a.id),primary:a.id===player.id,controller:controller(a),hp:a.hp,maxHP:a.maxHP,mp:a.mp,maxMP:a.maxMP,row:a.row,defending:a.defending,statuses:clone(a.statuses),...(Object.keys(activeCooldowns(a)).length?{cooldowns:activeCooldowns(a)}:{}),...(own(a,'roundActions')?{roundActions:a.roundActions}:{}),...(own(a,'resolve')?{resolve:a.resolve}:{}),...(own(a,'rank')?{rank:a.rank}:{}),...(own(a,'identity')?{identity:clone(a.identity)}:{}),
      ...(full? {atk:a.atk,matk:a.matk,def:a.def,mdef:a.mdef,spd:a.spd,per:a.per,grd:a.grd,wis:a.wis,healBonus:a.healBonus,guardProficiency:a.guardProficiency,affinities:{...a.affinities},susceptibilities:{...a.susceptibilities},effectiveStats:Object.fromEntries(['atk','matk','def','spd'].map(k=>[k,effective(a,k)])),abilities:clone(a.abilities)}:{})
    }));
    const menu=next?legalMenu(next):{available:[],unavailable:[]};
    return {sandbox:true,version:VERSION,encounter:c.name,...(c.combatSeed?{combatSeed:c.combatSeed}:{}),round,opening:c.opening,openingActive:round===1,formation:c.formation,order:[...order],done:[...done],skipped:[...skipped],pending:[...pending],...(actors.some(a=>(a.roundActions??1)>1)?{turnSlots:order.map((id,i)=>({id,state:i===pendingSlots[0]?'NEXT':slotStates[i]}))}:{}),next:next?.id??null,nextController:next?controller(next):null,controlMode:policy.mode,controlledIds:[...policy.ids],delegatedActor,playerId:player.id,playerDown:player.hp===0,controlledAlive:actors.filter(a=>policy.ids.has(a.id)&&a.hp>0).map(a=>a.id),outcome,actions,actors:summaries,
      nextAbilities:menu.available,unavailableAbilities:menu.unavailable,
      ledger:summaries.map(a=>a.id+' '+a.name+': '+a.hp+'/'+a.maxHP+' HP | '+a.mp+'/'+a.maxMP+' MP'+(a.hp===0?' | DOWN':a.defending?' | DEFENDING':'')+(c.formation?' | '+a.row:'')+' | '+a.controller+(a.statuses.length?' | '+a.statuses.map(e=>e.status+(e.blocks?'('+e.blocks+')':'')+(e.potency!==undefined?':'+e.potency:'')+(e.remaining!==undefined?' x'+e.remaining:e.expiresRound!==undefined?' until R'+e.expiresRound:'' )).join(', '):'')+(a.cooldowns?' | COOLDOWNS: '+Object.entries(a.cooldowns).map(([id,r])=>id+' ready R'+r).join(', '):'')).join('\n'),
      lastAction:lastAction?clone(lastAction):null};
  }
  function fail(code,message){return {ok:false,code,message,state:state()};}
  function protectedRear(source,target,b) {
    if(!c.formation||b.range!=='MELEE'||target.row!=='BACK')return false;
    if(round===1&&((c.opening==='FLANKING'&&source.side==='ALLY')||(c.opening==='ENCIRCLED'&&source.side==='ENEMY')))return false;
    return actors.some(x=>x.side===target.side&&x.row==='FRONT'&&x.hp>0);
  }
  function validateSingle(source,abilityId,targetId) {
    const reject=(code,message)=>({code,message});
    if(abilityId==='defend')return targetId===source.id?null:reject('ILLEGAL_TARGET','Defend targets self.');
    if(abilityId==='reposition')return c.formation&&row(targetId)&&targetId!==source.row?null:reject('ILLEGAL_TARGET','Reposition requires the other row in a formation encounter.');
    const b=source.abilities.find(x=>x.id===abilityId);
    if(!b)return reject('UNKNOWN_ABILITY','Ability is not in this actor’s known list.');
    const target=byId(targetId);
    if(!target||target.hp===0)return reject('ILLEGAL_TARGET','Target must be a living combatant.');
    if(b.targetMode==='SELF'&&target.id!==source.id)return reject('ILLEGAL_TARGET','Self target only.');
    if(b.requirements&&!conditionMatches(b.requirements,source,target,round))return reject('REQUIREMENT','Ability conditions not met.');
    if(b.kind==='DAMAGE'&&target.side===source.side || b.kind==='HEAL'&&target.side!==source.side)return reject('ILLEGAL_TARGET','Damage requires an opponent; healing requires an ally.');
    if(b.kind==='STATUS'&&(b.targetSide==='SELF'?target.id!==source.id:b.targetSide==='ALLY'?target.side!==source.side:target.side===source.side))return reject('ILLEGAL_TARGET','Status ability target side restriction.');
    if(status(source,'SILENCE')&&spell(b))return reject('SILENCED','Cannot cast spells while silenced.');
    if(b.effects?.some(e=>(e.operation??'APPLY_STATUS')==='APPLY_STATUS'&&DENIAL.includes(e.status)&&susceptibility(recipient(source,target,e),e.status)==='RESISTANT'&&!warded(recipient(source,target,e),e.status)))return reject('UNDEFINED_RESISTANCE','Resistant turn denial requires an explicit encounter rule; no default stagger.');
    if((b.kind==='DAMAGE'||b.kind==='STATUS')&&target.side!==source.side&&protectedRear(source,target,b))return reject('PROTECTED_REAR','Use a legal front target or ranged/magical ability.');
    if(readyRound(source,b.id)>round)return reject('COOLDOWN','Ability ready in round '+readyRound(source,b.id)+'.');
    if(source.mp<b.mpCost)return reject('INSUFFICIENT_MP','Action would exceed available MP.');
    return null;
  }
  // Group tokens remain strings for old GM tool clients and journals.
  // Stable roster ordering defines every selected-group token and resolution order.
  function targetGroups(source,b){
    const ids=actors.filter(t=>!validateSingle(source,b.id,t.id)).map(t=>t.id);
    const mode=b.targetMode??'SINGLE',groups=Object.create(null);
    if(mode==='ROW'){
      if(c.formation)for(const r of ['FRONT','BACK']){const group=ids.filter(id=>byId(id).row===r);if(group.length)groups[r]=group;}
    }else if(mode==='ALL'){if(ids.length)groups.ALL=ids;}
    else if(mode==='SELECTED'){
      const limit=b.maxTargets??2;
      function visit(start,group){if(group.length)groups[group.join(',')]=group;if(group.length===limit)return;for(let i=start;i<ids.length;i++)visit(i+1,[...group,ids[i]]);}
      visit(0,[]);
    }else for(const id of ids)groups[id]=[id];
    return groups;
  }
  function validateChoice(source,abilityId,targetId){
    const b=source.abilities.find(x=>x.id===abilityId);
    if(!b||!b.targetMode||['SINGLE','SELF'].includes(b.targetMode))return validateSingle(source,abilityId,targetId);
    const groups=targetGroups(source,b);
    if(typeof targetId==='string'&&own(groups,targetId))return null;
    // Preserve actionable error diagnoses when no group is available.
    if(status(source,'SILENCE')&&spell(b))return {code:'SILENCED',message:'Cannot cast spells while silenced.'};
    if(readyRound(source,b.id)>round)return {code:'COOLDOWN',message:'Ability ready in round '+readyRound(source,b.id)+'.'};
    if(source.mp<b.mpCost)return {code:'INSUFFICIENT_MP',message:'Action would exceed available MP.'};
    return {code:'ILLEGAL_TARGET',message:'Choose an exact listed group token.'};
  }
  function legalMenu(source) {
    const available=[],unavailable=[];
    for(const ability of source.abilities) {
      const groups=targetGroups(source,ability),targets=(!ability.targetMode||['SINGLE','SELF'].includes(ability.targetMode))?actors.filter(t=>own(groups,t.id)).map(t=>t.id):Object.keys(groups);
      if(targets.length){
        const notes={};
        for(const id of new Set(Object.values(groups).flat())){
          const t=byId(id),info=[];
          if(ability.kind==='DAMAGE'){const a=passiveAffinity(t,ability);if(a.value!=='NEUTRAL')info.push(a.value);}
          for(const e of ability.effects??[]){if((e.operation??'APPLY_STATUS')!=='APPLY_STATUS')continue;if(e.recipient==='SOURCE'&&t.id!==source.id)continue;const r=susceptibility(t,e.status);if(warded(t,e.status))info.push(e.status+':WARD');else if(DENIAL.includes(e.status)&&status(t,'RESOLVE'))info.push(e.status+':RESOLVE');else if(r!=='NORMAL')info.push(e.status+':'+r);}
          if(info.length)notes[id]=info;
        }
        available.push({...clone(ability),targets,...(ability.targetMode&& !['SINGLE','SELF'].includes(ability.targetMode)?{targetGroups:groups}:{}),...(Object.keys(notes).length?{targetNotes:notes}:{})});
      }
      else unavailable.push({id:ability.id,reason:status(source,'SILENCE')&&spell(ability)?'SILENCED':readyRound(source,ability.id)>round?'COOLDOWN':source.mp<ability.mpCost?'INSUFFICIENT_MP':ability.requirements?'REQUIREMENT':'NO_LEGAL_TARGET',...(readyRound(source,ability.id)>round?{readyRound:readyRound(source,ability.id)}:{})});
    }
    available.push({id:'defend',name:'Defend',mpCost:0,targets:[source.id]});
    if(c.formation)available.push({id:'reposition',name:'Change row',mpCost:0,targets:[source.row==='FRONT'?'BACK':'FRONT']});
    return {available,unavailable};
  }
  function act(input) {
    if(!input||typeof input!=='object')return fail('INVALID_INPUT','Round, actor, ability and target required.');
    const {round:expectedRound,actor:actorId,ability:abilityId,target:targetId}=input;
    if(outcome)return fail('BATTLE_OVER','Encounter has ended.');
    if(expectedRound!==round)return fail('STALE_ROUND','Use the current round.');
    const source=byId(actorId);
    if(!source)return fail('UNKNOWN_ACTOR','Unknown actor.');
    if(done.includes(actorId)&&!pending.includes(actorId))return fail('ALREADY_ACTED','Actor has used its round slot.');
    if(source.hp===0)return fail('DEFEATED_ACTOR','Downed combatant cannot act.');
    if(pending[0]!==actorId)return fail('OUT_OF_TURN','Only the next pending actor may act.');
    const problem=validateChoice(source,abilityId,targetId);
    if(problem)return fail(problem.code,problem.message);
    const b=source.abilities.find(x=>x.id===abilityId);
    const target=byId(targetId);
    const result={round,actor:actorId,ability:abilityId,target:targetId,mpBefore:source.mp,mpAfter:source.mp,hits:[],skipped:[],events:[]};
    // All validation above is read-only. Below is a single synchronous commit.
    if(abilityId==='defend'){source.defending=true;result.defending=true;}
    else if(abilityId==='reposition'){result.rowBefore=source.row;source.row=targetId;result.rowAfter=source.row;}
    else {
      const grouped=b.targetMode&& !['SINGLE','SELF'].includes(b.targetMode);
      const targets=grouped?targetGroups(source,b)[targetId].map(byId):[target];
      const preSource=clone(source),preTargets=targets.map(clone);
      source.mp-=b.mpCost;result.mpAfter=source.mp;
      if(b.cooldown){const available=round+b.cooldown+1;cooldowns.get(source.id).set(b.id,available);result.cooldownReadyRound=available;}
      const perTarget=[];
      function performEffect(e,index,affected){
        if(!affected.hp)return;
        if(e.chance!==undefined){
          const roll=effectRoll(c.combatSeed??'silvercore-default',actions,source.id,b.id,index,affected.id);
          const success=roll<Math.round(e.chance*100);
          result.events.push({type:'ROLL',actor:affected.id,effect:e.status??e.operation,chance:e.chance,roll:roll/100,success});
          if(!success)return;
        }
        const op=e.operation??'APPLY_STATUS';
        if(op==='APPLY_STATUS'){applyEffect(source,affected,e,result.events);return;}
        if(op==='REMOVE_STATUS'){
          const ids=e.statuses??(e.category==='POSITIVE'?POSITIVE:e.category==='NEGATIVE'?NEGATIVE:STATUS_IDS);
          for(const id of ids)remove(affected,id,result.events,'REMOVED');
          return;
        }
        const amount=snapshot(source,e);
        if(op==='DRAIN_MP'){
          if(affected.side===source.side)return;
          const before=affected.mp,sourceBefore=source.mp;
          affected.mp=Math.max(0,affected.mp-amount);source.mp=Math.min(source.maxMP,source.mp+before-affected.mp);
          result.events.push({type:'RESOURCE',actor:affected.id,operation:op,resource:'MP',before,after:affected.mp,source:source.id,sourceBefore,sourceAfter:source.mp});
        }else{
          const field=op==='RESTORE_HP'?'hp':'mp',max=field==='hp'?'maxHP':'maxMP',before=affected[field];
          affected[field]=Math.min(affected[max],before+amount);
          result.events.push({type:'RESOURCE',actor:affected.id,operation:op,resource:field.toUpperCase(),before,after:affected[field]});
        }
      }
      // Resolve all primary hits against locked targets before any group effects.
      for(let j=0;j<targets.length;j++){
        const target=targets[j],hitResult={hpBefore:target.hp,hits:[],events:result.events};
        const mods=(b.powerModifiers??[]).filter(m=>conditionMatches(m.when,preSource,preTargets[j],round)).map(m=>m.factor);
        if(mods.length)hitResult.powerFactors=mods;
      if(b.kind==='HEAL') {
        // Exact floor of (WIS*power + flat bonus) * proficiency.
        // WIS*power may have a fractional part; scale by 10,000 before addition.
        const scaledPower=Math.round(b.power*10000);
        const scaledBase=source.wis*scaledPower+source.healBonus*10000;
        const percent=Math.round(tier(b.proficiency)*100);
        // Modifiers scale the WIS term, not the flat healing bonus.
        if(mods.length){
          let numerator=BigInt(source.wis)*BigInt(scaledPower),denominator=10000n;
          for(const m of mods){numerator*=BigInt(Math.round(m*10000));denominator*=10000n;}
          hitResult.healing=Number((numerator+BigInt(source.healBonus)*denominator)*BigInt(percent)/(denominator*100n));
        }else hitResult.healing=Number(BigInt(scaledBase)*BigInt(percent)/1000000n);
        target.hp=Math.min(target.maxHP,target.hp+hitResult.healing);
        hitResult.effectiveHealing=target.hp-hitResult.hpBefore;
      } else if(b.kind==='DAMAGE') {
        const a=passiveAffinity(target,b);
        const proficiency=tier(b.proficiency);
        const opening=round===1&&c.opening==='PREEMPTIVE'&&source.side==='ALLY'?1.25:1;
        for(let i=0;i<b.hits&&target.hp>0;i++) {
          const attackStat=effective(source,b.category==='PHYSICAL'?'atk':'matk');
          const defenseStat=effective(target,b.category==='PHYSICAL'?'def':'mdef');
          const raw=floorProduct(attackStat,b.power,...mods);
          const net=Math.max(0,raw-defenseStat);
          const outgoing=b.category==='PHYSICAL'?factor(source,'BLIND'):1;
          const incoming=a.value==='ABSORB'?1:factor(target,b.category==='PHYSICAL'?'PROTECT':'SHELL');
          const modified=floorProduct(net,AFFINITIES[a.value]/100,proficiency,opening,outgoing,incoming);
          const before=target.hp;
          const hit={hit:i+1,category:b.category,attackStat,defenseStat,raw,net,affinityKey:a.key,affinity:a.value,proficiency,opening,modified,hpBefore:before};
          if(a.value==='ABSORB') {
            hit.absorbed=true;hit.healing=modified;hit.damage=0;
            target.hp=Math.min(target.maxHP,target.hp+modified);
            hit.effectiveHealing=target.hp-before;
          } else {
            const reduced=target.defending?floorProduct(modified,0.5):modified;
            const effectiveGuard=b.category==='PHYSICAL'?floorProduct(target.grd,tier(target.guardProficiency)):0;
            const guard=Math.min(reduced,target.defending?effectiveGuard:Math.floor(effectiveGuard/2));
            hit.afterDefend=reduced;hit.guard=guard;hit.outgoing=outgoing;hit.incoming=incoming;
            const barrier=status(target,'BARRIER');
            const absorbed=barrier?Math.min(barrier.potency,reduced-guard):0;
            if(barrier){barrier.potency-=absorbed;if(barrier.potency===0)remove(target,'BARRIER',hitResult.events,'DEPLETED');}
            hit.barrier=absorbed;hit.damage=Math.max(0,reduced-guard-absorbed);
            target.hp=Math.max(0,target.hp-hit.damage);hit.effectiveDamage=before-target.hp;
            if(hit.effectiveDamage>0)remove(target,'SLEEP',hitResult.events,'HP_DAMAGE');
          }
          hit.hpAfter=target.hp;hitResult.hits.push(hit);
        }
        hitResult.damage=hitResult.hits.reduce((n,h)=>n+h.damage,0);
        hitResult.effectiveDamage=hitResult.hits.reduce((n,h)=>n+(h.effectiveDamage??0),0);
      }
      if(b.thaw&&target.hp>0&&(hitResult.effectiveDamage??0)>0)remove(target,'FREEZE',hitResult.events,'THAW');

        hitResult.hpAfter=target.hp;hitResult.defeated=target.hp===0;perTarget.push(hitResult);
      }
      // SOURCE effects happen at most once per cast; TARGET effects once per
      // eligible target. Conditions use the pre-cast snapshot, ON_DAMAGE uses actual HP loss.
      for(const [index,e] of (b.effects??[]).entries()){
        const matches=j=>(e.condition==='ON_USE'||(perTarget[j].effectiveDamage??0)>0)&&conditionMatches(e.when,preSource,preTargets[j],round);
        if(e.recipient==='SOURCE'){if(targets.some((_,j)=>matches(j)))performEffect(e,index,source);}
        else for(let j=0;j<targets.length;j++)if(matches(j))performEffect(e,index,targets[j]);
      }
      for(let j=0;j<targets.length;j++){const t=targets[j],r=perTarget[j];if(t.hp===0)t.statuses=[];r.hpAfter=t.hp;r.defeated=t.hp===0;delete r.events;}
      if(grouped){
        result.targetResults=perTarget.map((r,j)=>({target:targets[j].id,...r}));
        for(const k of ['damage','effectiveDamage','healing','effectiveHealing'])if(perTarget.some(r=>r[k]!==undefined))result[k]=perTarget.reduce((n,r)=>n+(r[k]??0),0);
        result.hits=perTarget.flatMap((r,j)=>r.hits.map(h=>({...h,target:targets[j].id})));
      }else Object.assign(result,perTarget[0]);
      result.mpAfter=source.mp;
    }
    remove(source,'RESOLVE',result.events,'ACTION_COMPLETED');
    done.push(pending.shift());slotStates[pendingSlots.shift()]='DONE';
    if(delegatedActor===actorId)delegatedActor=null;
    result.skipped=pending.filter(id=>byId(id).hp===0);
    skipped.push(...result.skipped);pendingSlots=pendingSlots.filter(i=>{if(byId(order[i]).hp>0)return true;slotStates[i]='SKIPPED';return false});pending=pending.filter(id=>byId(id).hp>0);
    actions++;advance(result.events);lastAction=clone(result);
    return {ok:true,result:clone(result),state:state()};
  }
  // Explicit tactical delegation applies only to the current companion slot.
  function delegate(input) {
    if(!input||typeof input!=='object')return fail('INVALID_INPUT','Round and actor required.');
    if(outcome)return fail('BATTLE_OVER','Encounter has ended.');
    if(input.round!==round)return fail('STALE_ROUND','Use the current round.');
    const a=byId(input.actor);
    if(!a)return fail('UNKNOWN_ACTOR','Unknown actor.');
    if(a.id===player.id)return fail('PRIMARY_CONTROL_REQUIRED','The primary player character cannot be delegated.');
    if(pending[0]!==a.id)return fail('OUT_OF_TURN','Only the current pending companion may be delegated.');
    if(a.side!=='ALLY'||controller(a)!=='PLAYER')return fail('NOT_PLAYER_CONTROLLED','Only a currently player-controlled companion may be delegated.');
    delegatedActor=a.id;
    return {ok:true,delegation:{round,actor:a.id,expires:'AFTER_CURRENT_TURN',actionConsumed:false},state:state()};
  }
  // Approval and chat authorization are integration responsibilities. These methods
  // validate mechanical feasibility; only the panel and journal replay call commit.
  function temporary(input,commit=false){
    if(outcome)return fail('BATTLE_OVER','Encounter has ended.');
    if(input?.round!==round||input.actor!==pending[0]||input.actionIndex!==actions)return fail('STALE_PROPOSAL','Current turn no longer matches.');
    const source=byId(input.actor);
    if(!source||source.hp===0)return fail('ILLEGAL_ACTOR','Actor unavailable.');
    let b;try{b=clone(input.definition);validateAbility(b);b.id='improv_'+actions;while(source.abilities.some(a=>a.id===b.id))b.id+='x';}catch(e){return fail('INVALID_DEFINITION',e.message);}
    // Temporary moves use their own action-index ID. They cannot carry cooldowns;
    // the player must judge whether the proposal is fair or duplicates a known skill.
    if(b.cooldown)return fail('TEMPORARY_COOLDOWN','Single-use moves cannot declare a cooldown.');
    source.abilities.push(b);
    let r;
    try{
      const problem=validateChoice(source,b.id,input.target);
      if(problem)r=fail(problem.code,problem.message);
      else if(commit)r=act({round,actor:source.id,ability:b.id,target:input.target});
      else r={ok:true,definition:clone(b),target:input.target,targets:['SINGLE','SELF'].includes(b.targetMode??'SINGLE')?[input.target]:targetGroups(source,b)[input.target]};
    }finally{source.abilities.pop();cooldowns.get(source.id).delete(b.id);}
    if(r.state)r.state=state();
    return r;
  }
  function resolution(input,commit=false){
    if(outcome)return fail('BATTLE_OVER','Encounter has ended.');
    if(input?.round!==round||input.actor!==pending[0]||input.actionIndex!==actions)return fail('STALE_PROPOSAL','Current turn no longer matches.');
    const source=byId(input.actor), target=byId(input.target);
    if(!source||source.side!=='ALLY'||source.hp===0)return fail('ILLEGAL_ACTOR','A living ally must spend its turn.');
    if(!target||target.side===source.side||target.hp===0)return fail('ILLEGAL_TARGET','Choose a living opposing actor for the condition.');
    if(!['ESCAPED','SURRENDERED','ENEMY_SURRENDERED','NEGOTIATED'].includes(input.outcome))return fail('INVALID_OUTCOME','Unsupported negotiated outcome.');
    if(!Number.isInteger(input.mpCost)||input.mpCost<0||input.mpCost>source.mp)return fail('INSUFFICIENT_MP','Invalid or unaffordable cost.');
    try{validateCondition(input.requirements);}catch(e){return fail('INVALID_REQUIREMENT',e.message);}
    if(!conditionMatches(input.requirements,source,target,round))return fail('REQUIREMENT','Outcome requirements not met.');
    if(!commit)return {ok:true};
    const result={round,actor:source.id,ability:'resolution',target:target.id,mpBefore:source.mp,mpAfter:source.mp-input.mpCost,hits:[],events:[],skipped:[],outcome:input.outcome};
    source.mp-=input.mpCost;done.push(pending.shift());slotStates[pendingSlots.shift()]='DONE';actions++;
    finish(input.outcome,result.events);lastAction=clone(result);
    return {ok:true,result:clone(result),state:state()};
  }
  return Object.freeze({state,act,delegate,previewImprovised:input=>temporary(input),improvise:input=>temporary(input,true),previewResolution:input=>resolution(input),resolveOutcome:input=>resolution(input,true)});
}
