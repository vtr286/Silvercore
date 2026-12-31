// SilverCore 0.6.0-alpha.1: deterministic JRPG combat, sandbox only. No I/O.
export const VERSION = '0.6.0-alpha.1';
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
function validateEffect(e,kind){
  keys(e,['status','duration','condition',...potencyFields,'blocks','recipient'],'status effect');
  if(own(e,'recipient'))assert(['TARGET','SOURCE'].includes(e.recipient),'Effect recipient must be TARGET or SOURCE');
  assert(STATUS_IDS.includes(e.status)&&int(e.duration,1,20),'Invalid status or duration (1–20)');
  assert(['ON_USE','ON_DAMAGE'].includes(e.condition)&&(e.condition!=='ON_DAMAGE'||kind==='DAMAGE'),'Invalid effect trigger');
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
const ABILITY_COMMON = ['id','name','kind','mpCost','power','proficiency','spell','effects','thaw','description','cooldown'];
export function validateAbility(a) {
  const extra=a?.kind==='DAMAGE'?['category','form','element','range','hits']:a?.kind==='STATUS'?['targetSide','range']:[];
  keys(a,[...ABILITY_COMMON,...extra],'ability');
  assert(label(a.id)&&label(a.name)&&!['defend','reposition'].includes(a.id),'Invalid or reserved ability ID');
  assert(['DAMAGE','HEAL','STATUS'].includes(a.kind),'Unsupported ability kind');
  assert(int(a.mpCost,0,1000000)&&int(a.proficiency,0,100),'Invalid MP cost/proficiency');
  assert(typeof a.power==='number'&&Number.isFinite(a.power)&&a.power>=0&&a.power<=100&&/^\d+(\.\d{1,4})?$/.test(String(a.power)),'Power must be a nonnegative decimal with <=4 places');
  if(own(a,'description'))assert(typeof a.description==='string'&&a.description.length<=1000,'Ability description must be at most 1000 characters');
  if(own(a,'cooldown'))assert(int(a.cooldown,0,10),'Cooldown must be 0–10 rounds');
  if(own(a,'spell'))assert(typeof a.spell==='boolean','spell must be boolean');
  if(own(a,'thaw'))assert(typeof a.thaw==='boolean'&&a.kind==='DAMAGE','thaw is an explicit damaging-ability property');
  if(own(a,'effects')){
    assert(Array.isArray(a.effects)&&a.effects.length<=5,'Invalid effect list');
    for(const e of a.effects)validateEffect(e,a.kind);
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
  keys(config,['name','opening','formation','actors'],'encounter');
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
    const amount=own(e,'flat')?e.flat:floorProduct(effective(a,e.stat.toLowerCase()),e.coefficient);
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
    outcome=allies?'VICTORY':'DEFEAT';for(const i of pendingSlots)slotStates[i]='CANCELLED';pending=[];pendingSlots=[];delegatedActor=null;
    for(const a of actors){a.defending=false;a.statuses=[];cooldowns.get(a.id).clear();}
    events.push({type:'END',outcome});return true;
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
    return {sandbox:true,version:VERSION,encounter:c.name,round,opening:c.opening,openingActive:round===1,formation:c.formation,order:[...order],done:[...done],skipped:[...skipped],pending:[...pending],...(actors.some(a=>(a.roundActions??1)>1)?{turnSlots:order.map((id,i)=>({id,state:i===pendingSlots[0]?'NEXT':slotStates[i]}))}:{}),next:next?.id??null,nextController:next?controller(next):null,controlMode:policy.mode,controlledIds:[...policy.ids],delegatedActor,playerId:player.id,playerDown:player.hp===0,controlledAlive:actors.filter(a=>policy.ids.has(a.id)&&a.hp>0).map(a=>a.id),outcome,actions,actors:summaries,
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
  function validateChoice(source,abilityId,targetId) {
    const reject=(code,message)=>({code,message});
    if(abilityId==='defend')return targetId===source.id?null:reject('ILLEGAL_TARGET','Defend targets self.');
    if(abilityId==='reposition')return c.formation&&row(targetId)&&targetId!==source.row?null:reject('ILLEGAL_TARGET','Reposition requires the other row in a formation encounter.');
    const b=source.abilities.find(x=>x.id===abilityId);
    if(!b)return reject('UNKNOWN_ABILITY','Ability is not in this actor’s known list.');
    const target=byId(targetId);
    if(!target||target.hp===0)return reject('ILLEGAL_TARGET','Target must be a living combatant.');
    if(b.kind==='DAMAGE'&&target.side===source.side || b.kind==='HEAL'&&target.side!==source.side)return reject('ILLEGAL_TARGET','Damage requires an opponent; healing requires an ally.');
    if(b.kind==='STATUS'&&(b.targetSide==='SELF'?target.id!==source.id:b.targetSide==='ALLY'?target.side!==source.side:target.side===source.side))return reject('ILLEGAL_TARGET','Status ability target side restriction.');
    if(status(source,'SILENCE')&&spell(b))return reject('SILENCED','Cannot cast spells while silenced.');
    if(b.effects?.some(e=>DENIAL.includes(e.status)&&susceptibility(recipient(source,target,e),e.status)==='RESISTANT'&&!warded(recipient(source,target,e),e.status)))return reject('UNDEFINED_RESISTANCE','Resistant turn denial requires an explicit encounter rule; no default stagger.');
    if((b.kind==='DAMAGE'||b.kind==='STATUS')&&target.side!==source.side&&protectedRear(source,target,b))return reject('PROTECTED_REAR','Use a legal front target or ranged/magical ability.');
    if(readyRound(source,b.id)>round)return reject('COOLDOWN','Ability ready in round '+readyRound(source,b.id)+'.');
    if(source.mp<b.mpCost)return reject('INSUFFICIENT_MP','Action would exceed available MP.');
    return null;
  }
  function legalMenu(source) {
    const available=[],unavailable=[];
    for(const ability of source.abilities) {
      const targets=actors.filter(t=>!validateChoice(source,ability.id,t.id)).map(t=>t.id);
      if(targets.length){
        const notes={};
        for(const id of targets){
          const t=byId(id),info=[];
          if(ability.kind==='DAMAGE'){const a=passiveAffinity(t,ability);if(a.value!=='NEUTRAL')info.push(a.value);}
          for(const e of ability.effects??[]){if(e.recipient==='SOURCE'&&t.id!==source.id)continue;const r=susceptibility(t,e.status);if(warded(t,e.status))info.push(e.status+':WARD');else if(DENIAL.includes(e.status)&&status(t,'RESOLVE'))info.push(e.status+':RESOLVE');else if(r!=='NORMAL')info.push(e.status+':'+r);}
          if(info.length)notes[id]=info;
        }
        available.push({...clone(ability),targets,...(Object.keys(notes).length?{targetNotes:notes}:{})});
      }
      else unavailable.push({id:ability.id,reason:status(source,'SILENCE')&&spell(ability)?'SILENCED':readyRound(source,ability.id)>round?'COOLDOWN':source.mp<ability.mpCost?'INSUFFICIENT_MP':'NO_LEGAL_TARGET',...(readyRound(source,ability.id)>round?{readyRound:readyRound(source,ability.id)}:{})});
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
      source.mp-=b.mpCost;result.mpAfter=source.mp;result.hpBefore=target.hp;
      if(b.cooldown){const available=round+b.cooldown+1;cooldowns.get(source.id).set(b.id,available);result.cooldownReadyRound=available;}
      if(b.kind==='HEAL') {
        // Exact floor of (WIS*power + flat bonus) * proficiency.
        // WIS*power may have a fractional part; scale by 10,000 before addition.
        const scaledPower=Math.round(b.power*10000);
        const scaledBase=source.wis*scaledPower+source.healBonus*10000;
        const percent=Math.round(tier(b.proficiency)*100);
        result.healing=Number(BigInt(scaledBase)*BigInt(percent)/1000000n);
        target.hp=Math.min(target.maxHP,target.hp+result.healing);
        result.effectiveHealing=target.hp-result.hpBefore;
      } else if(b.kind==='DAMAGE') {
        const a=passiveAffinity(target,b);
        const proficiency=tier(b.proficiency);
        const opening=round===1&&c.opening==='PREEMPTIVE'&&source.side==='ALLY'?1.25:1;
        for(let i=0;i<b.hits&&target.hp>0;i++) {
          const attackStat=effective(source,b.category==='PHYSICAL'?'atk':'matk');
          const defenseStat=effective(target,b.category==='PHYSICAL'?'def':'mdef');
          const raw=floorProduct(attackStat,b.power);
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
            if(barrier){barrier.potency-=absorbed;if(barrier.potency===0)remove(target,'BARRIER',result.events,'DEPLETED');}
            hit.barrier=absorbed;hit.damage=Math.max(0,reduced-guard-absorbed);
            target.hp=Math.max(0,target.hp-hit.damage);hit.effectiveDamage=before-target.hp;
            if(hit.effectiveDamage>0)remove(target,'SLEEP',result.events,'HP_DAMAGE');
          }
          hit.hpAfter=target.hp;result.hits.push(hit);
        }
        result.damage=result.hits.reduce((n,h)=>n+h.damage,0);
        result.effectiveDamage=result.hits.reduce((n,h)=>n+(h.effectiveDamage??0),0);
      }
      if(b.thaw&&target.hp>0&&(result.effectiveDamage??0)>0)remove(target,'FREEZE',result.events,'THAW');
      for(const e of b.effects??[]){const affected=recipient(source,target,e);if(affected.hp>0&&(e.condition==='ON_USE'||(result.effectiveDamage??0)>0))applyEffect(source,affected,e,result.events);}
      if(target.hp===0)target.statuses=[];
      result.hpAfter=target.hp;result.defeated=target.hp===0;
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
  return Object.freeze({state,act,delegate});
}
