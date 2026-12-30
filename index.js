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
function compact(s,full=false,includeLast=false){
  const {actors,lastAction,...rest}=s;
  return {...rest,...(full?{actors}:{}),...(includeLast?{lastAction}:{})};
}
function instruction(s,failed=false,code=''){
  if(s.outcome)return 'BATTLE ENDED: '+s.outcome+'. No more combat actions.';
  const prefix=failed?'REJECTED ('+code+'): no action committed. ':'';
  const next='ROUND '+s.round+' | NEXT '+s.next+' ('+s.nextController+') | '+s.actions+' actions committed. ';
  if(s.nextController==='PLAYER')return prefix+next+(failed?'Do not advance. Ask for a legal player action if needed.':'Stop at this decision point. Only execute the action explicitly declared by the user for '+s.next+' in a fresh player message.');
  if(s.controlledAlive.length===0)return prefix+next+'All player-controlled actors are down. Pause unless user authorizes NPC continuation.';
  return prefix+next+'If continuing combat, resolve this NPC using one of nextAbilities and its listed targets. Do not advance or narrate uncommitted actions.';
}
function response(r,full=false,includeLast=false){
  if(!r.state)return r;
  const {state,...rest}=r;
  return {ok:r.ok,instruction:instruction(state,!r.ok,r.code),...rest,state:compact(state,full,includeLast)};
}
function read(session,full=false){
  return response({ok:true,state:session.battle.state(full)},full,true);
}
function resolve(session,args){
  if(!session)return error('NO_SANDBOX','No sandbox in this chat.');
  const before=session.battle.state();
  const marker=userMessageKey();
  // Only block an otherwise current player turn; stale/out-of-order attempts still get engine errors.
  if(before.nextController==='PLAYER'&&args.actor===before.next&&args.round===before.round){
    if(!marker||marker===session.playerBoundaryKey){
      return response({...error('PLAYER_INPUT_REQUIRED','Wait for a new player message declaring the current player-controlled actor’s action. The AI may not take their turn on its own.'),state:before});
    }
  }
  const r=session.battle.act(args);
  if(r.ok&&r.state.nextController==='PLAYER')session.playerBoundaryKey=marker;
  return response(r);
}
function register(){
  const {registerFunctionTool}=context();
  if(typeof registerFunctionTool!=='function')throw new Error('Function-tool API unavailable');
  registerFunctionTool({
    name:'SilverCoreStart',displayName:'SilverCore — Start Sandbox',
    description:'Start an isolated fixed test encounter only on explicit user request SILVERCORE_SANDBOX. SMOKE is a 2v2; PARTY is a 3v3. Select controlMode SOLO (default; primary actor only), FULL_PARTY (all allies), or HYBRID (primary actor plus specified allied companionIds). Enemies are always GM-controlled. Never start automatically or use this for actual campaign combat. Does not reset an existing session.',
    parameters:schema({confirmation:{type:'string',enum:['SILVERCORE_SANDBOX']},scenario:{type:'string',enum:[...SCENARIO_IDS]},controlMode:{type:'string',enum:[...CONTROL_MODES]},companionIds:{type:'array',items:{type:'string'},uniqueItems:true,maxItems:2}},['confirmation','scenario']),
    action:asJSON(({confirmation,scenario,controlMode='SOLO',companionIds=[]})=>{
      if(confirmation!=='SILVERCORE_SANDBOX')return error('CONFIRMATION_REQUIRED','Explicit sandbox confirmation required.');
      const key=chatKey();
      if(!key)return error('NO_CHAT','Open a saved character chat before starting.');
      if(sessions.has(key))return response({...error('ALREADY_STARTED','Sandbox is already running. State has not been reset.'),state:sessions.get(key).battle.state(true)},true);
      if(!SCENARIO_IDS.includes(scenario))return error('UNKNOWN_SCENARIO','Choose SMOKE or PARTY.');
      let battle;
      try{battle=createBattle(getScenario(scenario),{mode:controlMode,companionIds});}
      catch(e){return error('INVALID_CONTROL',e instanceof Error?e.message:'Invalid party control.');}
      const session={battle,playerBoundaryKey:userMessageKey()};
      sessions.set(key,session);
      return read(session,true);
    }),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCoreState',displayName:'SilverCore — Read State',
    description:'Read the exact authoritative sandbox state without changing it. The default is compact; set details=true for all stats and known ability lists. Use nextAbilities only for currently legal actions with explicitly listed targets. A read does not consume a turn.',
    parameters:schema({details:{type:'boolean'}},[]),shouldRegister:()=>Boolean(current()),
    action:asJSON(({details})=>current()?read(current(),details===true):error('NO_SANDBOX','No sandbox in this chat.')),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCoreAct',displayName:'SilverCore — Resolve Action',
    description:'Execute exactly one action; follow state.next, round, nextAbilities and their listed targets. Use current nextController: PLAYER means wait for a new explicit user action for that actor; GM means independently select a legal action/target. SOLO controls primary V only; FULL_PARTY all allies; HYBRID listed allies plus V. All enemies ALWAYS GM. Tactical control never grants companion speech, thoughts or personality control. Never choose a PLAYER actor’s action or ask the user to select GM turns. When asked to continue, process GM turns individually until the next PLAYER decision or battle end; pause if all controlled actors down unless user authorizes NPC continuation. A rejected result is NOT an action: no turn, damage, resource change or narration. Read returned instruction and state; correct an NPC choice only with a listed legal action, never jump ahead or blindly retry. Never invent outcomes, stats, skills or tool calls. Report actual resolved actions and current ledger; rejected actions must not be narrated as successful. Sandbox only: no campaign tracker changes.',
    parameters:schema({round:{type:'integer',minimum:1},actor:{type:'string'},ability:{type:'string'},target:{type:'string'}},['round','actor','ability','target']),
    shouldRegister:()=>Boolean(current()),action:asJSON(args=>resolve(current(),args)),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCoreDelegate',displayName:'SilverCore — Delegate Companion Turn',
    description:'Only if the user explicitly delegates the CURRENT player-controlled companion’s turn in a fresh user message. Never delegate the primary character or an enemy. Transfers that one turn to the GM without consuming it; use SilverCoreAct afterward to resolve the GM action. Future turns return to normal control mode. Never delegate automatically or to bypass player control.',
    parameters:schema({round:{type:'integer',minimum:1},actor:{type:'string'},confirmation:{type:'string',enum:['DELEGATE_TURN']}},['round','actor','confirmation']),
    shouldRegister:()=>{const s=current()?.battle.state();return Boolean(s&&s.nextController==='PLAYER'&&s.next!==s.playerId);},
    action:asJSON(args=>{
      const session=current();
      if(!session)return error('NO_SANDBOX','No sandbox in this chat.');
      const before=session.battle.state();
      const marker=userMessageKey();
      if(args.confirmation!=='DELEGATE_TURN')return response({...error('CONFIRMATION_REQUIRED','Explicit user delegation required.'),state:before});
      if(!marker||marker===session.playerBoundaryKey)return response({...error('PLAYER_INPUT_REQUIRED','Wait for a fresh player message explicitly delegating this companion.'),state:before});
      const result=session.battle.delegate(args);
      if(result.ok)session.playerBoundaryKey=marker;
      return response(result);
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
