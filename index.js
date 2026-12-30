// SillyTavern sandbox integration. No campaign/Multihog writes or persistence.
import { createBattle, VERSION, CONTROL_MODES } from './engine.js';
import { getScenario, SCENARIO_IDS } from './scenarios.js';
const sessions=new Map();
const context=()=>globalThis.SillyTavern.getContext();
function chatKey(){
  const ctx=context(),id=ctx.chatId??ctx.getCurrentChatId?.();
  if(typeof id!=='string'||!id.trim())return null;
  if(ctx.groupId!=null&&ctx.groupId!=='')return JSON.stringify(['group',ctx.groupId,id]);
  const character=ctx.characters?.[ctx.characterId];
  return character?.avatar?JSON.stringify(['character',character.avatar,id]):null;
}
function current(){return sessions.get(chatKey());}
// Read only the identity of the most recent user message, not model prose.
// This is a fresh-message gate, not a semantic proof that the action was requested.
function userMessageKey(){
  const chat=context().chat;
  if(!Array.isArray(chat))return null;
  for(let i=chat.length-1;i>=0;i--){
    const m=chat[i];
    if(m?.is_user===true&&typeof m.mes==='string')return JSON.stringify([i,m.send_date??null,m.mes]);
  }
  return null;
}
const error=(code,message)=>({ok:false,code,message});
const schema=(properties,required)=>({$schema:'http://json-schema.org/draft-04/schema#',type:'object',properties,required,additionalProperties:false});
const asJSON=fn=>async args=>JSON.stringify(fn(args??{}));
// Compact payload = authoritative cursor, roster, legal choices, and concise events.
// Full calculation traces remain accessible on demand; no changes to engine math.
const modes=['COMPACT','DETAILED','DEBUG'];
const modeOf=(args,session)=>modes.includes(args?.report)?args.report:session?.report??'COMPACT';
function compact(s,read=false){
  const nextAbilities=s.nextAbilities.map(b=>({
    id:b.id,...(b.name!==b.id?{name:b.name}:{}),mpCost:b.mpCost,
    ...(b.kind==='DAMAGE'?{power:b.power,type:b.category,affinity:b.element??b.form,...(b.hits>1?{hits:b.hits}:{}),...(b.proficiency?{proficiency:b.proficiency}:{})}:b.kind==='HEAL'?{healPower:b.power}:{}),
    ...(b.effects?.length?{effects:b.effects.map(e=>({status:e.status,duration:e.duration,condition:e.condition,...(e.blocks?{blocks:e.blocks}:{}),...(e.stat?{stat:e.stat,coefficient:e.coefficient}:e.flat!==undefined?{flat:e.flat}:{}),...(e.cap!==undefined?{cap:e.cap}:{})}))}:{}),
    targets:b.targets,...(b.targetNotes?{targetNotes:b.targetNotes}:{})
  }));
  return {round:s.round,next:s.next,nextController:s.nextController,actions:s.actions,
    outcome:s.outcome,...(s.controlledAlive.length===0?{controlledAlive:[]}:{}),
    ...(read?{sandbox:s.sandbox,version:s.version,encounter:s.encounter,opening:s.opening,formation:s.formation,order:s.order,done:s.done,pending:s.pending,skipped:s.skipped,controlMode:s.controlMode,controlledIds:s.controlledIds,delegatedActor:s.delegatedActor,playerDown:s.playerDown}:{}),
    ledger:s.ledger,nextAbilities,...(s.unavailableAbilities.length?{unavailableAbilities:s.unavailableAbilities}:{})};
}
function briefEvent(e){
  if(e.type==='TICK')return 'R'+e.round+' '+e.actor+' '+e.status+' '+e.hpBefore+'→'+e.hpAfter+' HP ('+e.remaining+' left)';
  if(e.type==='SKIP')return 'R'+e.round+' '+e.actor+' SKIP '+e.statuses.join('+');
  if(e.type==='END')return e.outcome;
  if(e.type==='APPLY'||e.type==='REFRESH')return e.actor+' '+e.type+' '+e.status+(e.blocks?'('+e.blocks+')':'')+(e.potency!==undefined?' potency '+e.potency:'')+(e.remaining!==undefined?' x'+e.remaining:e.expiresRound!==undefined?' through R'+e.expiresRound:'');
  return e.actor+' '+e.type+' '+e.status+' ('+e.reason+')';
}
function briefResult(r){
  const o={round:r.round,actor:r.actor,ability:r.ability,target:r.target};
  for(const k of ['damage','effectiveDamage','healing','effectiveHealing','hpAfter','defeated','defending','rowAfter'])if(r[k]!==undefined)o[k]=r[k];
  if(r.mpBefore!==r.mpAfter)o.mpAfter=r.mpAfter;
  const affinity=r.hits?.[0]?.affinity;if(affinity&&affinity!=='NEUTRAL')o.affinity=affinity;
  const absorbed=r.hits?.filter(h=>h.absorbed).reduce((sum,h)=>sum+h.effectiveHealing,0);if(absorbed!==undefined&&r.hits?.some(h=>h.absorbed))o.absorbedHealing=absorbed;
  if(r.skipped?.length)o.skipped=r.skipped;
  if(r.events?.length)o.events=r.events.map(briefEvent);
  return o;
}
function instruction(s){
  if(s.outcome)return 'STOP: '+s.outcome;
  if(s.nextController==='PLAYER')return 'WAIT: fresh explicit player action for '+s.next;
  if(s.controlledAlive.length===0)return 'WAIT: all controlled actors down; user must authorize NPC continuation';
  return 'GM: choose listed action/target; sequentially continue until PLAYER or end';
}
function response(r,report='COMPACT',read=false){
  if(!r.state)return r;
  const {state,...rest}=r;
  const {actors,lastAction,...detailed}=state;
  return {ok:r.ok,instruction:instruction(state),...rest,
    ...(r.result&&report==='COMPACT'?{result:briefResult(r.result)}:{}),
    state:report==='COMPACT'?compact(state,read):{...detailed,...(report==='DEBUG'?{actors,...(read?{lastAction}:{})}:read?{lastAction}:{})}
  };
}
function read(session,report='COMPACT'){
  return response({ok:true,state:session.battle.state(report==='DEBUG')},report,true);
}
function resolve(session,args){
  if(!session)return error('NO_SANDBOX','No sandbox in this chat.');
  const before=session.battle.state();
  const marker=userMessageKey();
  // Only block an otherwise current player turn; stale/out-of-order attempts still get engine errors.
  if(before.nextController==='PLAYER'&&args.actor===before.next&&args.round===before.round){
    if(!marker||marker===session.playerBoundaryKey){
      return response({...error('PLAYER_INPUT_REQUIRED','Fresh player declaration required.'),state:before},modeOf(args,session));
    }
  }
  const r=session.battle.act(args);
  if(r.ok&&r.state.nextController==='PLAYER')session.playerBoundaryKey=marker;
  if(modeOf(args,session)==='DEBUG')r.state=session.battle.state(true);
  return response(r,modeOf(args,session));
}
function register(){
  const {registerFunctionTool}=context();
  if(typeof registerFunctionTool!=='function')throw new Error('Function-tool API unavailable');
  registerFunctionTool({
    name:'SilverCoreStart',displayName:'SilverCore — Start Sandbox',
    description:'Start fixed noncanonical sandbox only on explicit confirmation SILVERCORE_SANDBOX. SMOKE=2v2, PARTY=3v3, STATUS=3v3 effects. SOLO=V, FULL_PARTY=all allies, HYBRID=V+companionIds. Default report COMPACT; DETAILED=math, DEBUG=full stats. Never reset or write campaign state.',
    parameters:schema({confirmation:{type:'string',enum:['SILVERCORE_SANDBOX']},scenario:{type:'string',enum:[...SCENARIO_IDS]},controlMode:{type:'string',enum:[...CONTROL_MODES]},companionIds:{type:'array',items:{type:'string'},uniqueItems:true,maxItems:2},report:{type:'string',enum:modes}},['confirmation','scenario']),
    action:asJSON(({confirmation,scenario,controlMode='SOLO',companionIds=[],report='COMPACT'})=>{
      if(confirmation!=='SILVERCORE_SANDBOX')return error('CONFIRMATION_REQUIRED','Explicit sandbox confirmation required.');
      const key=chatKey();
      if(!key)return error('NO_CHAT','Open a saved character chat before starting.');
      if(sessions.has(key))return response({...error('ALREADY_STARTED','Sandbox is already running. State has not been reset.'),state:sessions.get(key).battle.state()},'COMPACT',true);
      if(!SCENARIO_IDS.includes(scenario))return error('UNKNOWN_SCENARIO','Choose SMOKE, PARTY or STATUS.');
      let battle;
      try{battle=createBattle(getScenario(scenario),{mode:controlMode,companionIds});}
      catch(e){return error('INVALID_CONTROL',e instanceof Error?e.message:'Invalid party control.');}
      const session={battle,report:modes.includes(report)?report:'COMPACT',playerBoundaryKey:userMessageKey()};
      sessions.set(key,session);
      const result=read(session,session.report);
      // One-time stat overview so a compact start still provides tactical context.
      if(session.report==='COMPACT')result.intel=battle.state(true).actors.map(a=>a.id+': ATK '+a.atk+' MATK '+a.matk+' DEF '+a.def+' MDEF '+a.mdef+' SPD '+a.spd+' GRD '+a.grd+' WIS '+a.wis+(Object.keys(a.affinities).length?' '+JSON.stringify(a.affinities):'')+(Object.keys(a.susceptibilities).length?' '+JSON.stringify(a.susceptibilities):''));
      return result;
    }),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCoreState',displayName:'SilverCore — Read State',
    description:'Read authoritative state without consuming a turn. report COMPACT, DETAILED (last math), DEBUG (all stats/abilities); details=true aliases DEBUG.',
    parameters:schema({details:{type:'boolean'},report:{type:'string',enum:modes}},[]),shouldRegister:()=>Boolean(current()),
    action:asJSON(({details,report})=>current()?read(current(),details===true?'DEBUG':modeOf({report},current())):error('NO_SANDBOX','No sandbox in this chat.')),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCoreAct',displayName:'SilverCore — Resolve Action',
    description:'Resolve one legal nextAbilities action using exact round, next actor, listed target. PLAYER requires fresh explicit user choice; GM chooses independently. Continue GM turns sequentially to PLAYER/end; pause if all controlled down unless user authorizes. Never narrate rejected/uncommitted actions or alter campaign. Use ledger/events, no invented math. Delegation uses SilverCoreDelegate. Combat control does not grant NPC speech/thought control.',
    parameters:schema({round:{type:'integer',minimum:1},actor:{type:'string'},ability:{type:'string'},target:{type:'string'},report:{type:'string',enum:modes}},['round','actor','ability','target']),
    shouldRegister:()=>Boolean(current()),action:asJSON(args=>resolve(current(),args)),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCoreDelegate',displayName:'SilverCore — Delegate Companion Turn',
    description:'Explicit fresh user delegation of current PLAYER companion only; never V/enemies. Transfers one turn to GM without consuming it; resolve with Act. Control restores automatically.',
    parameters:schema({round:{type:'integer',minimum:1},actor:{type:'string'},confirmation:{type:'string',enum:['DELEGATE_TURN']}},['round','actor','confirmation']),
    shouldRegister:()=>{const s=current()?.battle.state();return Boolean(s&&s.nextController==='PLAYER'&&s.next!==s.playerId);},
    action:asJSON(args=>{
      const session=current();
      if(!session)return error('NO_SANDBOX','No sandbox in this chat.');
      const before=session.battle.state();
      const marker=userMessageKey();
      if(args.confirmation!=='DELEGATE_TURN')return response({...error('CONFIRMATION_REQUIRED','Explicit user delegation required.'),state:before},session.report);
      if(!marker||marker===session.playerBoundaryKey)return response({...error('PLAYER_INPUT_REQUIRED','Wait for a fresh player message explicitly delegating this companion.'),state:before});
      const result=session.battle.delegate(args);
      if(session.report==='DEBUG')result.state=session.battle.state(true);
      if(result.ok)session.playerBoundaryKey=marker;
      return response(result,session.report,true);
    }),stealth:false,
  });
  console.info('[SilverCore] '+VERSION+' sandbox tools registered.');
}
try{
  const ctx=context();
  if(ctx.eventSource&&ctx.event_types?.APP_READY){
    let registered=false;
    ctx.eventSource.on(ctx.event_types.APP_READY,()=>{if(!registered){register();registered=true;}});
  }else register();
}catch(err){console.error('[SilverCore] registration failed:',err);}
