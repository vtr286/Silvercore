// SilverCore 0.1.2: deterministic JRPG combat, sandbox only. No I/O.
export const VERSION = '0.1.2';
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
const ABILITY_COMMON = ['id','name','kind','mpCost','power','proficiency'];
function validateAbility(a) {
  const extra=a?.kind==='DAMAGE'?['category','form','element','range','hits']:[];
  keys(a,[...ABILITY_COMMON,...extra],'ability');
  assert(label(a.id)&&label(a.name)&&!['defend','reposition'].includes(a.id),'Invalid or reserved ability ID');
  assert(['DAMAGE','HEAL'].includes(a.kind),'Unsupported ability kind (only DAMAGE/HEAL in 0.1.2)');
  assert(int(a.mpCost,0,1000000)&&int(a.proficiency,0,100),'Invalid MP cost/proficiency');
  assert(typeof a.power==='number'&&Number.isFinite(a.power)&&a.power>=0&&a.power<=100&&/^\d+(\.\d{1,4})?$/.test(String(a.power)),'Power must be a nonnegative decimal with <=4 places');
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
  assert(Array.isArray(config.actors)&&config.actors.length>=2&&config.actors.length<=6,'Use 2–6 actors');
  const ids=new Set();
  for(const a of config.actors) {
    keys(a,['id','name','side','player','row','hp','maxHP','mp','maxMP','atk','matk','def','mdef','spd','per','grd','guardProficiency','wis','healBonus','affinities','abilities','defending'],'actor');
    assert(label(a.id)&&label(a.name)&&!ids.has(a.id),'Invalid or duplicate actor ID'); ids.add(a.id);
    assert(['ALLY','ENEMY'].includes(a.side)&&typeof a.player==='boolean'&&(!a.player||a.side==='ALLY')&&row(a.row),'Invalid side/control/row');
    assert(int(a.maxHP,1,1000000)&&int(a.hp,0,a.maxHP)&&int(a.maxMP,0,1000000)&&int(a.mp,0,a.maxMP),'Invalid HP/MP');
    for(const k of ['atk','matk','def','mdef','spd','per','grd','wis','healBonus']) assert(int(a[k],0,1000000),'Missing or invalid '+k+' for '+a.id);
    assert(int(a.guardProficiency,0,100)&&typeof a.defending==='boolean','Missing guard proficiency/defending');
    assert(a.affinities&&typeof a.affinities==='object'&&!Array.isArray(a.affinities),'Explicit affinity map required');
    for(const [k,v] of Object.entries(a.affinities)) assert([...FORMS,...ELEMENTS].includes(k)&&own(AFFINITIES,v),'Invalid affinity');
    assert(Array.isArray(a.abilities)&&a.abilities.length<=30,'Explicit ability list required');
    const abilityIds=new Set();
    for(const b of a.abilities) { validateAbility(b); assert(!abilityIds.has(b.id),'Duplicate ability ID'); abilityIds.add(b.id); }
  }
  for(const side of ['ALLY','ENEMY']) {
    const list=config.actors.filter(a=>a.side===side);
    assert(list.length>=1&&list.length<=3&&list.some(a=>a.hp>0),'Each side requires 1–3 actors and a living actor');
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
  const byId=id=>actors.find(a=>a.id===id);
  const player=actors.find(a=>a.player);
  const policy=validateControl(actors,player,control);
  let delegatedActor=null;
  const controller=a=>a&&policy.ids.has(a.id)&&delegatedActor!==a.id?'PLAYER':'GM';
  let round=1,order=[],done=[],skipped=[],pending=[],outcome=null,actions=0,lastAction=null;
  function enterTurn() {
    // At the start of the actor's next turn, Defend expires before their decision.
    if(pending.length) byId(pending[0]).defending=false;
  }
  function newRound() {
    const priority=a=>round===1&&c.opening==='PREEMPTIVE'?(a.side==='ALLY'?0:1):round===1&&c.opening==='AMBUSHED'?(a.side==='ENEMY'?0:1):0;
    order=actors.filter(a=>a.hp>0).sort((a,b)=>priority(a)-priority(b)||b.spd-a.spd||b.per-a.per||actors.indexOf(a)-actors.indexOf(b)).map(a=>a.id);
    pending=[...order]; done=[]; skipped=[]; delegatedActor=null; enterTurn();
  }
  newRound();
  function state(full=false) {
    const next=byId(pending[0]);
    const summaries=actors.map(a=>({
      id:a.id,name:a.name,side:a.side,player:policy.ids.has(a.id),primary:a.id===player.id,controller:controller(a),hp:a.hp,maxHP:a.maxHP,mp:a.mp,maxMP:a.maxMP,row:a.row,defending:a.defending,
      ...(full? {atk:a.atk,matk:a.matk,def:a.def,mdef:a.mdef,spd:a.spd,per:a.per,grd:a.grd,wis:a.wis,healBonus:a.healBonus,guardProficiency:a.guardProficiency,affinities:{...a.affinities},abilities:clone(a.abilities)}:{})
    }));
    const menu=next?legalMenu(next):{available:[],unavailable:[]};
    return {sandbox:true,version:VERSION,encounter:c.name,round,opening:c.opening,openingActive:round===1,formation:c.formation,order:[...order],done:[...done],skipped:[...skipped],pending:[...pending],next:next?.id??null,nextController:next?controller(next):null,controlMode:policy.mode,controlledIds:[...policy.ids],delegatedActor,playerId:player.id,playerDown:player.hp===0,controlledAlive:actors.filter(a=>policy.ids.has(a.id)&&a.hp>0).map(a=>a.id),outcome,actions,actors:summaries,
      nextAbilities:menu.available,unavailableAbilities:menu.unavailable,
      ledger:summaries.map(a=>a.id+' '+a.name+': '+a.hp+'/'+a.maxHP+' HP | '+a.mp+'/'+a.maxMP+' MP'+(a.hp===0?' | DOWN':a.defending?' | DEFENDING':'')+(c.formation?' | '+a.row:'')+' | '+a.controller).join('\n'),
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
    if(b.kind==='DAMAGE'&&protectedRear(source,target,b))return reject('PROTECTED_REAR','Use a legal front target or ranged/magical ability.');
    if(source.mp<b.mpCost)return reject('INSUFFICIENT_MP','Action would exceed available MP.');
    return null;
  }
  function legalMenu(source) {
    const available=[],unavailable=[];
    for(const ability of source.abilities) {
      const targets=actors.filter(t=>!validateChoice(source,ability.id,t.id)).map(t=>t.id);
      if(targets.length)available.push({...clone(ability),targets});
      else unavailable.push({id:ability.id,reason:source.mp<ability.mpCost?'INSUFFICIENT_MP':'NO_LEGAL_TARGET'});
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
    if(done.includes(actorId))return fail('ALREADY_ACTED','Actor has used its round slot.');
    if(source.hp===0)return fail('DEFEATED_ACTOR','Downed combatant cannot act.');
    if(pending[0]!==actorId)return fail('OUT_OF_TURN','Only the next pending actor may act.');
    const problem=validateChoice(source,abilityId,targetId);
    if(problem)return fail(problem.code,problem.message);
    const b=source.abilities.find(x=>x.id===abilityId);
    const target=byId(targetId);
    const result={round,actor:actorId,ability:abilityId,target:targetId,mpBefore:source.mp,mpAfter:source.mp,hits:[],skipped:[]};
    // All validation above is read-only. Below is a single synchronous commit.
    if(abilityId==='defend'){source.defending=true;result.defending=true;}
    else if(abilityId==='reposition'){result.rowBefore=source.row;source.row=targetId;result.rowAfter=source.row;}
    else {
      source.mp-=b.mpCost;result.mpAfter=source.mp;result.hpBefore=target.hp;
      if(b.kind==='HEAL') {
        // Exact floor of (WIS*power + flat bonus) * proficiency.
        // WIS*power may have a fractional part; scale by 10,000 before addition.
        const scaledPower=Math.round(b.power*10000);
        const scaledBase=source.wis*scaledPower+source.healBonus*10000;
        const percent=Math.round(tier(b.proficiency)*100);
        result.healing=Number(BigInt(scaledBase)*BigInt(percent)/1000000n);
        target.hp=Math.min(target.maxHP,target.hp+result.healing);
        result.effectiveHealing=target.hp-result.hpBefore;
      } else {
        const a=passiveAffinity(target,b);
        const proficiency=tier(b.proficiency);
        const opening=round===1&&c.opening==='PREEMPTIVE'&&source.side==='ALLY'?1.25:1;
        for(let i=0;i<b.hits&&target.hp>0;i++) {
          const attackStat=b.category==='PHYSICAL'?source.atk:source.matk;
          const defenseStat=b.category==='PHYSICAL'?target.def:target.mdef;
          const raw=floorProduct(attackStat,b.power);
          const net=Math.max(0,raw-defenseStat);
          const modified=floorProduct(net,AFFINITIES[a.value]/100,proficiency,opening);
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
            hit.afterDefend=reduced;hit.guard=guard;hit.damage=Math.max(0,reduced-guard);
            target.hp=Math.max(0,target.hp-hit.damage);hit.effectiveDamage=before-target.hp;
          }
          hit.hpAfter=target.hp;result.hits.push(hit);
        }
        result.damage=result.hits.reduce((n,h)=>n+h.damage,0);
        result.effectiveDamage=result.hits.reduce((n,h)=>n+(h.effectiveDamage??0),0);
      }
      result.hpAfter=target.hp;result.defeated=target.hp===0;
    }
    done.push(pending.shift());
    if(delegatedActor===actorId)delegatedActor=null;
    result.skipped=pending.filter(id=>byId(id).hp===0);
    skipped.push(...result.skipped);pending=pending.filter(id=>byId(id).hp>0);
    actions++;lastAction=clone(result);
    const allies=actors.some(a=>a.side==='ALLY'&&a.hp>0),enemies=actors.some(a=>a.side==='ENEMY'&&a.hp>0);
    if(!allies||!enemies){outcome=allies?'VICTORY':'DEFEAT';pending=[];delegatedActor=null;for(const a of actors)a.defending=false;}
    else if(!pending.length){round++;newRound();}
    else enterTurn();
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
