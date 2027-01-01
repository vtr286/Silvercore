// Standalone sandbox integration. Only SilverCore-owned chat metadata is written.
import { createBattle, VERSION, CONTROL_MODES } from './engine.js';
import { getScenario, SCENARIO_IDS } from './scenarios.js';
import { installPanel } from './panel.js';
import {generateEncounter,BIOMES,FAMILIES,DIFFICULTIES,TERRAIN,CONDITIONS,TIMES,BOSS_COMPOSITIONS} from './generator.js';
import {parseIdentities} from './identity.js';
import {parseProposal,proposalDescription,commitProposal,editProposal} from './proposals.js';
import {buildDraft,buildOutcome,draftFields,draftRequired,outcomeFields,outcomeRequired} from './gm-drafts.js';
import {mergeAbilityLibrary,verifyTemplate} from './abilities.js';
import {setupBattle} from './encounter.js';
import {META_KEY,MAX_JOURNAL,newSave,reviseSave,checkpoint,restorePatch,replaySave,chooseSave,storageKey} from './persistence.js';
const sessions=new Map(),loadErrors=new Map();
let activeKey=null,saveQueue=Promise.resolve();
let panel=null,safetyReady=false;
const generationGate=createGenerationGate();
const redraw=()=>panel?.refresh();
function latestUserText(){
  const chat=context().chat;if(!Array.isArray(chat))return '';
  for(let i=chat.length-1;i>=0;i--)if(chat[i]?.is_user===true&&typeof chat[i].mes==='string')return chat[i].mes;
  return '';
}
// A generation event can be lost when a tool loop completes. Reconcile
// its latch with the host's actual generation state (or the send/stop UI).
export function createGenerationGate(now=()=>Date.now()){
  let latched=false,idleSince=null;
  return {
    started(){latched=true;idleSince=null;},
    finished(){latched=false;idleSince=null;},
    busy(host,ui){
      const signal=typeof host==='boolean'?host:ui==='BUSY'?true:ui==='IDLE'?false:null;
      if(signal===true){latched=true;idleSince=null;return true;}
      if(!latched)return false;
      if(signal!==false){idleSince=null;return true;}
      // Require stable evidence of idle after a start, not a timeout alone.
      // Covers short gaps between tool calls or a delayed send-button update.
      if(idleSince===null)idleSince=now();
      if(now()-idleSince<1500)return true;
      latched=false;idleSince=null;return false;
    }
  };
}
function shown(node){
  if(!node||!node.getClientRects().length)return false;
  for(let n=node;n&&n.nodeType===1;n=n.parentElement){
    const c=getComputedStyle(n);
    if(n.hidden||c.visibility==='hidden'||c.visibility==='collapse'||c.display==='none'||(c.opacity!==''&&Number(c.opacity)===0) )return false;
  }
  return true;
}
function busy(){
  let host=null;
  try{const ctx=context();if(typeof ctx.isGenerating==='function'){const v=ctx.isGenerating();if(typeof v==='boolean')host=v;}}catch{}
  let ui='UNKNOWN';
  if(host===null&&typeof document!=='undefined'){
    const stop=document.getElementById('mes_stop'),send=document.getElementById('send_but');
    if(shown(stop))ui='BUSY';
    else if(stop&&send&&shown(send)&&!send.disabled&&send.getAttribute?.('aria-disabled')!=='true')ui='IDLE';
  }
  return generationGate.busy(host,ui);
}
const context=()=>globalThis.SillyTavern.getContext();
function chatKey(){
  const ctx=context(),id=ctx.chatId??ctx.getCurrentChatId?.();
  if(typeof id!=='string'||!id.trim())return null;
  if(ctx.groupId!=null&&ctx.groupId!=='')return JSON.stringify(['group',ctx.groupId,id]);
  const character=ctx.characters?.[ctx.characterId];
  return character?.avatar?JSON.stringify(['character',character.avatar,id]):null;
}
function hydrate(key,r){
  const reconstructed=replaySave(r,key);
  const entries=reconstructed.entries.map(({index,op,result,abilityName})=>op.kind!=='DELEGATE'
    ?{kind:op.kind,source:op.source,abilityName,result:briefResult(result.result),trace:result.result,action:result.state.actions,index}
    :{kind:'DELEGATE',source:op.source,round:op.round,actor:op.actor,index});
  return {key,save:r,battle:reconstructed.battle,report:r.setup.report,playerBoundaryKey:userMessageKey(),
    entries:entries.slice(-150),pendingLocal:entries.filter(e=>r.pending.includes(e.index)),syncRequired:true,handoffDraft:null,panelOnly:r.panelOnly,
    saveStatus:'Restored · sync before GM',timelineNote:'Restored saved SilverCore state. Old chat narration is not authoritative.'};
}
function loadCurrent(){
  const key=chatKey();if(!key)return null;
  if(activeKey===key)return sessions.get(key)??null;
  activeKey=key;loadErrors.delete(key);
  try{
    const server=context().chatMetadata?.[META_KEY]??null;
    let local=null;try{const raw=globalThis.window?.localStorage.getItem(storageKey(key));if(raw)local=JSON.parse(raw);}catch(e){if(e instanceof SyntaxError)throw e;}
    const cached=sessions.get(key);
    // If neither persistence mechanism is available, retain the in-memory session.
    const browser=chooseSave(local,cached?.save??null,key);
    const chosen=chooseSave(server,browser?.record??null,key);
    if(!chosen)return null;
    if(cached?.save.stamp===chosen.record.stamp)return cached;
    const session=hydrate(key,chosen.record);sessions.set(key,session);
    // Keep an immediate same-browser backup of validated server data.
    try{globalThis.window?.localStorage.setItem(storageKey(key),JSON.stringify(chosen.record));}catch{}
    if(chosen.source==='LOCAL')session.saveStatus='Local recovery · save again before switching devices';
    return session;
  }catch(e){sessions.delete(key);loadErrors.set(key,'Save could not be loaded: '+e.message);return null;}
}
function current(){return loadCurrent();}
function noSession(){return error(loadErrors.has(chatKey())?'SAVE_CONFLICT':'NO_SANDBOX',loadErrors.get(chatKey())??'No sandbox in this chat.');}
function saveSession(session,patch=null){
  if(patch){session.save=reviseSave(session.save,patch);session.proposal=null;}
  const r=session.save,key=session.key;
  let local=false;try{if(globalThis.window?.localStorage){window.localStorage.setItem(storageKey(key),JSON.stringify(r));local=true;}}catch{}
  session.saveStatus=local?'Saved on this browser':'Memory only · local backup unavailable';
  if(chatKey()!==key)return;
  const ctx=context();
  if(!ctx.chatMetadata||typeof ctx.saveMetadata!=='function')return;
  // Only modify our namespace on the current chat, not any other extension data.
  ctx.chatMetadata[META_KEY]=structuredClone(r);
  session.saveStatus=local?'Local saved · server pending':'Server save pending · no local backup';
  saveQueue=saveQueue.catch(()=>{}).then(async()=>{
    if(chatKey()!==key||context().chatMetadata?.[META_KEY]?.stamp!==r.stamp)return;
    try{
      const answer=await context().saveMetadata();
      if(answer===false)throw new Error('Host reported failure');
      // Older hosts return undefined even on some save errors; do not claim a verified disk write.
      if(session.save.stamp===r.stamp)session.saveStatus=local?'Local saved · server save requested':'Server save requested · no local backup';
    }catch{if(session.save.stamp===r.stamp)session.saveStatus=local?'Local saved · server save failed':'Save failed · memory only';}
    redraw();
  });
}
function appendJournal(session,op){
  const journal=[...session.save.journal,op],index=journal.length-1;
  return {journal,index};
}
function journalFull(session){return session.save.journal.length>=MAX_JOURNAL;}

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
    id:b.id,...(b.name!==b.id?{name:b.name}:{}),mpCost:b.mpCost,...(b.cooldown?{cooldown:b.cooldown}:{}),
    ...(b.kind==='DAMAGE'?{power:b.power,type:b.category,affinity:b.element??b.form,...(b.hits>1?{hits:b.hits}:{}),...(b.proficiency?{proficiency:b.proficiency}:{})}:b.kind==='HEAL'?{healPower:b.power}:{}),
    ...(b.effects?.length?{effects:b.effects}:{}),
    ...(b.targetMode?{targetMode:b.targetMode}:{}),...(b.maxTargets?{maxTargets:b.maxTargets}:{}),
    ...(b.requirements?{requirements:b.requirements}:{}),...(b.powerModifiers?{powerModifiers:b.powerModifiers}:{}),
    targets:b.targets,...(b.targetGroups?{targetGroups:b.targetGroups}:{}),...(b.targetNotes?{targetNotes:b.targetNotes}:{})
  }));
  return {round:s.round,next:s.next,nextController:s.nextController,actions:s.actions,
    outcome:s.outcome,...((s.actors.find(a=>a.id===s.next)?.roundActions??1)>1?{nextActionIndex:s.actions}:{}),...(s.controlledAlive.length===0?{controlledAlive:[]}:{}),
    ...(read?{sandbox:s.sandbox,version:s.version,encounter:s.encounter,...(s.combatSeed?{combatSeed:s.combatSeed}:{}),opening:s.opening,formation:s.formation,order:s.order,...(s.turnSlots?{turnSlots:s.turnSlots}:{}),done:s.done,pending:s.pending,skipped:s.skipped,controlMode:s.controlMode,controlledIds:s.controlledIds,delegatedActor:s.delegatedActor,playerDown:s.playerDown}:{}),
    ledger:s.ledger,nextAbilities,...(s.unavailableAbilities.length?{unavailableAbilities:s.unavailableAbilities}:{})};
}
function briefEvent(e){
  if(e.type==='ROLL')return e.actor+' '+e.effect+' chance '+e.chance+'% · roll '+e.roll+' · '+(e.success?'PASS':'MISS');
  if(e.type==='RESOURCE')return e.actor+' '+e.operation+' '+e.resource+' '+e.before+'→'+e.after+(e.source?' · '+e.source+' MP '+e.sourceBefore+'→'+e.sourceAfter:'');
  if(e.type==='TICK')return 'R'+e.round+' '+e.actor+' '+e.status+' '+e.hpBefore+'→'+e.hpAfter+' HP ('+e.remaining+' left)';
  if(e.type==='SKIP')return 'R'+e.round+' '+e.actor+' SKIP '+e.statuses.join('+');
  if(e.type==='END')return e.outcome;
  if(e.type==='APPLY'||e.type==='REFRESH')return e.actor+' '+e.type+' '+e.status+(e.blocks?'('+e.blocks+')':'')+(e.potency!==undefined?' potency '+e.potency:'')+(e.remaining!==undefined?' x'+e.remaining:e.expiresRound!==undefined?' through R'+e.expiresRound:'');
  return e.actor+' '+e.type+' '+e.status+' ('+e.reason+')';
}
function briefResult(r){
  const o={round:r.round,actor:r.actor,ability:r.ability,target:r.target};
  for(const k of ['damage','effectiveDamage','healing','effectiveHealing','hpAfter','defeated','defending','rowAfter','cooldownReadyRound','powerFactors','outcome'])if(r[k]!==undefined)o[k]=r[k];
  if(r.mpBefore!==r.mpAfter)o.mpAfter=r.mpAfter;
  if(r.targetResults)o.targetResults=r.targetResults.map(t=>{const out={target:t.target};for(const k of ['damage','effectiveDamage','healing','effectiveHealing','hpAfter','defeated','powerFactors'])if(t[k]!==undefined)out[k]=t[k];const affinities=[...new Set(t.hits?.map(h=>h.affinity).filter(Boolean))];if(affinities.length)out.affinities=affinities;const absorbed=t.hits?.filter(h=>h.absorbed).reduce((n,h)=>n+h.effectiveHealing,0);if(t.hits?.some(h=>h.absorbed))out.absorbedHealing=absorbed;return out;});
  const affinity=r.targetResults?null:r.hits?.[0]?.affinity;if(affinity)o.affinity=affinity;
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
function record(session,result,source,abilityName,proposal=null){
  const r=result.result;const {journal,index}=appendJournal(session,proposal?{kind:'PROPOSAL',source,round:r.round,actor:r.actor,proposal}:{kind:'ACTION',source,round:r.round,actor:r.actor,ability:r.ability,target:r.target});
  session.entries.push({kind:proposal?'PROPOSAL':'ACTION',source,abilityName,result:briefResult(r),trace:r,action:result.state.actions,index});
  if(session.entries.length>150)session.entries.shift();
  if(source==='PANEL')markLocal(session,session.entries.at(-1));
  saveSession(session,{journal,pending:session.pendingLocal.map(e=>e.index)});
}
function recordDelegation(session,result,source){
  const {journal,index}=appendJournal(session,{kind:'DELEGATE',source,round:result.state.round,actor:result.state.next});
  session.entries.push({kind:'DELEGATE',source,round:result.state.round,actor:result.state.next,index});
  if(session.entries.length>150)session.entries.shift();
  if(source==='PANEL')markLocal(session,session.entries.at(-1));
  saveSession(session,{journal,pending:session.pendingLocal.map(e=>e.index)});
}
function markLocal(session,entry){
  session.pendingLocal.push(entry);
  if(session.pendingLocal.length>30)session.pendingLocal.shift();
  session.syncRequired=true;session.handoffDraft=null;
}
function clearSync(session){
  const hadPending=session.pendingLocal.length>0;session.syncRequired=false;session.pendingLocal=[];session.handoffDraft=null;session.timelineNote=null;
  if(hadPending)saveSession(session,{pending:[]});
}
function rosterIntel(session){
 return session.battle.state(true).actors.map(a=>({id:a.id,name:a.name,side:a.side,affinities:a.affinities,susceptibilities:a.susceptibilities}));
}
function contextLine(session){
 return 'Standalone noncanonical sandbox; no campaign initialization or writes. Exact combatants and declared affinities: '+JSON.stringify(rosterIntel(session))+'. Unlisted affinities are NEUTRAL. Do not invent extra combatants, weaknesses, statuses or mechanical movement. Narrate only committed mechanical consequences.';
}
function reportState(session,report){
  const r=read(session,report);
  r.roster=rosterIntel(session);r.sandboxContext='Exact roster; unlisted affinities are NEUTRAL. No campaign state required.';
  const mode=requestMode();
  if(mode==='PROPOSAL')r.instruction='Draft only using the requested mechanics; wait for human panel review, never execute.';
  if(mode==='DIALOGUE'||mode==='NARRATION')r.instruction='Read-only narrative; no combat action or campaign writes.';
  if(session.proposal){r.instruction='WAIT: pending proposal requires human panel review.';r.pendingProposal={type:session.proposal.data.type,title:session.proposal.data.title};}
  if(session.syncRequired){
    r.localCommitted=session.pendingLocal.map(({trace,...e})=>e);if(session.timelineNote)r.timelineNote=session.timelineNote;clearSync(session);redraw();
  }
  return r;
}
function syncGuard(session,before,args){
  if(!session.syncRequired)return null;
  if(session.handoffDraft&&latestUserText().trim()===session.handoffDraft.trim()){
    clearSync(session);return null;
  }
  // An old prompt cannot silently drive a changed local battlefield.
  // Read State publishes all pending local commits once and requires no action.
  return {...response({...error('SYNC_REQUIRED','Panel changed battle. Read SilverCoreState once before continuing; never replay local actions.'),state:before},modeOf(args,session)),localCommitted:session.pendingLocal.map(({trace,...e})=>e),...(session.timelineNote?{timelineNote:session.timelineNote}:{})};
}
// User-only encounter creation. No model call or campaign write. One active encounter per chat.
function panelSetupView(){
 const key=chatKey(),session=current();
 return key?{key,revision:session?.save.stamp??null,existing:!!session,setup:session?structuredClone(session.save.setup):null,partyCondition:session?session.battle.state().actors.filter(a=>a.side==='ALLY').map(({id,hp,mp})=>({id,hp,mp})):null,busy:busy(),ready:safetyReady,error:loadErrors.get(key)??null}:null;
}
function panelStart(req){
 const key=chatKey(),prior=current();
 if(!key||key!==req.key||req.revision!==(prior?.save.stamp??null))return error('STALE_PANEL','Chat or combat changed. Reopen encounter setup.');
 if(loadErrors.has(key))return noSession();
 if(!safetyReady||busy())return error('GENERATION_BUSY','Wait until generation finishes.');
 if(prior&&req.confirm!==true)return error('CONFIRMATION_REQUIRED','Confirm replacement of the current encounter and its checkpoints.');
 const setup={scenario:req.scenario,mode:req.mode,companionIds:req.companionIds??[],report:'COMPACT',...(req.scenario==='CUSTOM'?{config:req.config}:{})};
 try{
  const battle=setupBattle(setup);
  const fresh=newSave(key,setup);
  // Preserve save lineage so other device copies can detect the newer encounter.
  const save=prior?reviseSave(prior.save,{setup:fresh.setup,journal:[],checkpoints:fresh.checkpoints,panelOnly:true,pending:[]}):{...fresh,panelOnly:true};
  const session={key,save,battle,report:'COMPACT',playerBoundaryKey:userMessageKey(),entries:[],pendingLocal:[],syncRequired:true,handoffDraft:null,panelOnly:true,timelineNote:'New SilverCore encounter. Earlier combat narration is not authoritative. Read current state before acting.'};
  sessions.set(key,session);saveSession(session);redraw();return {ok:true};
 }catch(e){return error('INVALID_ENCOUNTER',e.message);}
}
function panelView(){
  const key=chatKey(),session=current();if(!session)return null;
  return {key,state:session.battle.state(true),entries:session.entries.slice(),busy:busy(),ready:safetyReady,panelOnly:session.panelOnly,syncRequired:session.syncRequired,revision:session.save.stamp,saveStatus:session.saveStatus,checkpoints:session.save.checkpoints.slice(),timelineNote:session.timelineNote,proposal:session.proposal??null,proposalFeedback:session.request?.mode==='PROPOSAL'&&session.request.head&&latestUserText().startsWith(session.request.head+'\n')?session.request.feedback??null:null};
}
function validatePanel(req,allowEnded=false){
  const key=chatKey(),session=current();
  if(!session||key!==req.key)return {failure:error('CHAT_CHANGED','Chat changed. Open the current combat panel.')};
  if(!safetyReady||busy())return {failure:error('GENERATION_BUSY','Wait until SillyTavern has finished generating.')};
  const state=session.battle.state();
  if(state.outcome&&!allowEnded)return {failure:error('BATTLE_OVER','Encounter has ended.')};
  if(req.revision!==session.save.stamp)return {failure:error('STALE_PANEL','Combat save changed. Select again from the current panel.')};
  if(req.round!==state.round||req.actions!==state.actions||(req.actor??req.next)!==state.next||('controller' in req&&req.controller!==state.nextController))return {failure:error('STALE_PANEL','Combat changed. Select again from the current panel.')};
  return {session,state};
}
function panelExecute(req){
  const {failure,session,state}=validatePanel(req);if(failure)return failure;
  if(session.proposal)return error('PROPOSAL_PENDING','Review or reject the proposal first.');
  if(journalFull(session))return error('JOURNAL_FULL','Sandbox journal limit reached. Restore an earlier checkpoint or start a new chat.');
  if(state.nextController!=='PLAYER')return error('NOT_PLAYER_TURN','This actor belongs to the GM.');
  const ability=state.nextAbilities.find(a=>a.id===req.ability);
  if(!ability?.targets.includes(req.target))return error('ILLEGAL_CHOICE','Choose a listed ability and target.');
  const r=session.battle.act({round:req.round,actor:req.actor,ability:req.ability,target:req.target});
  if(r.ok){record(session,r,'PANEL',ability.name);session.playerBoundaryKey=userMessageKey();redraw();}
  return r.ok?{ok:true}:error(r.code,r.message);
}
function panelDelegate(req){
  const {failure,session,state}=validatePanel(req);if(failure)return failure;
  if(session.proposal)return error('PROPOSAL_PENDING','Review or reject the proposal first.');
  if(journalFull(session))return error('JOURNAL_FULL','Sandbox journal limit reached.');
  if(state.nextController!=='PLAYER'||state.next===state.playerId)return error('NOT_DELEGATABLE','Only a controlled companion may be delegated.');
  const r=session.battle.delegate({round:req.round,actor:req.actor});
  if(r.ok){recordDelegation(session,r,'PANEL');session.playerBoundaryKey=userMessageKey();redraw();}
  return r.ok?{ok:true}:error(r.code,r.message);
}
function panelLock(req){
  const {failure,session}=validatePanel(req);if(failure)return failure;
  if(typeof req.value!=='boolean')return error('INVALID_VALUE','Invalid input mode.');
  session.panelOnly=req.value;session.playerBoundaryKey=userMessageKey();saveSession(session,{panelOnly:req.value});redraw();return {ok:true};
}
function panelCheckpoint(req){
  const {failure,session,state}=validatePanel(req,true);if(failure)return failure;
  try{const c=checkpoint(session.save,state);saveSession(session,{checkpoints:[...session.save.checkpoints,c]});redraw();return {ok:true};}
  catch(e){return error('CHECKPOINT_LIMIT',e.message);}
}
function panelRestore(req){
  const {failure,session}=validatePanel(req,true);if(failure)return failure;
  if(req.confirm!==true)return error('CONFIRM_REQUIRED','Confirm checkpoint restoration.');
  try{
    const r=reviseSave(session.save,restorePatch(session.save,req.id));
    const replacement=hydrate(session.key,r);
    replacement.timelineNote='Checkpoint restored. Discard later combat narration; the current ledger is authoritative.';
    sessions.set(session.key,replacement);saveSession(replacement);redraw();return {ok:true};
  }catch(e){return error('RESTORE_FAILED',e.message);}
}
function panelRetry(req){
  const {failure,session}=validatePanel(req,true);if(failure)return failure;
  saveSession(session);redraw();return {ok:true};
}
function localLine(entry){
  if(entry.kind==='DELEGATE')return 'R'+entry.round+' '+entry.actor+' delegated this turn';
  const r=entry.result;
  return 'R'+r.round+' '+r.actor+' '+(entry.kind==='PROPOSAL'?entry.abilityName:r.ability)+' -> '+r.target+(r.damage!==undefined?' dmg '+r.damage:'')+(r.effectiveHealing!==undefined?' heal '+r.effectiveHealing:'')+(r.mpAfter!==undefined?' MP '+r.mpAfter:'')+(r.targetResults?.length?' | '+r.targetResults.map(t=>t.target+': '+(t.effectiveDamage!==undefined?t.effectiveDamage+' HP lost':t.effectiveHealing!==undefined?'+'+t.effectiveHealing+' HP':'')+' HP '+t.hpAfter).join('; '):'')+(r.events?.length?' | '+r.events.join('; '):'');
}
function panelHandoff(req){
  const {failure,session,state}=validatePanel(req);if(failure)return failure;
  if(session.proposal)return error('PROPOSAL_PENDING','Review or reject the proposal first.');
  if(state.nextController!=='GM')return error('NOT_GM_TURN','Wait for the next GM turn.');
  const input=document.getElementById('send_textarea');
  if(!input||typeof input.value!=='string')return error('NO_CHAT_INPUT','Chat input unavailable. Type a request to read state and continue.');
  if(input.value.trim())return error('DRAFT_EXISTS','Chat input already contains text. Send or clear it first.');
  const local=session.pendingLocal.map(localLine);
  const draft=['(OOC — SilverCore panel handoff. Sandbox only. Do not replay committed actions.',
    contextLine(session),
    ...(session.timelineNote?[session.timelineNote]:[]),
    ...(local.length?['Already committed locally: '+local.join(' / ')]:[]),
    'Authoritative: Round '+state.round+', next '+state.next+' (GM), '+state.actions+' actions.',
    'Ledger: '+state.ledger.replaceAll('\n','; '),
    ...((state.actors.find(a=>a.id===state.next)?.roundActions??1)>1?['Multi-slot turn: pass actionIndex '+state.actions+' to SilverCoreAct. Update from each result.']:[]),
    'Legal next: '+state.nextAbilities.map(a=>a.id+' -> '+a.targets.join(' | ')).join(' / '),
    state.controlledAlive.length?'Continue only GM turns until PLAYER or end.':'I authorize continuing GM turns while all controlled actors are down; stop at any PLAYER turn or end.',
    'Read next actor, round and legal targets from each tool result; never repeat an already acted actor. On error correct once using current state, otherwise stop. Stop at PLAYER, narrate only committed actions. No campaign writes.)'].join('\n');
  session.handoffDraft=draft;
  input.value=draft;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();
  return {ok:true};
}
// Non-advancing chat requests are explicitly prepared by the human panel.
const requestMode=()=>latestUserText().match(/^\(OOC — SilverCore (DIALOGUE|PROPOSAL|NARRATION) request [a-zA-Z0-9-]+\)/)?.[1]??null;
function prepareRequest(req){
 const {failure,session,state}=validatePanel(req,true);if(failure)return failure;
 if(session.proposal)return error('PROPOSAL_PENDING','Review or reject the pending proposal first.');
 if(!['DIALOGUE','PROPOSAL','NARRATION'].includes(req.mode))return error('INVALID_MODE','Choose a chat request mode.');
 if(state.outcome&&req.mode!=='NARRATION')return error('BATTLE_OVER','Use final narration after the encounter.');
 const input=document.getElementById('send_textarea');if(!input||typeof input.value!=='string')return error('NO_CHAT_INPUT','Chat input unavailable.');
 if(input.value.startsWith('(OOC — SilverCore '))return error('DRAFT_EXISTS','Send or clear the existing SilverCore request first.');
 const token=globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 const head='(OOC — SilverCore '+req.mode+' request '+token+')';
 const instruction=req.mode==='DIALOGUE'?'Dialogue only. Read SilverCoreState if needed. Do not advance combat or call Act, Delegate or Propose. If a consequential action is requested, ask the player to use Prepare proposal.':req.mode==='PROPOSAL'?'Read SilverCoreState FIRST, before drafting. Use SilverCoreDraftAbility for improvised/reusable abilities or SilverCoreDraftOutcome for escape/negotiation. Use structured parameters, not JSON strings. powerPercent is integer percent (50 = 0.5x, 80 = 0.8x, 100 = 1x, STATUS = 0); never use raw damage. Use coefficientPercent for effect potency and factorPercent for conditional factors (25 = 0.25x, 200 = 2x). DRAIN_MP recipient TARGET or omitted. Actor/round are automatic. On error correct schema/format once only, keeping every requested mechanical value. If requested mechanics exceed engine limits, stop and explain; do not cap, substitute, or remove them without fresh user approval. Do not execute or delegate. Wait for panel approval.':'Read SilverCoreState once, then narrate only committed actions and outcome. No new combat actions, proposals or campaign writes.';
 const draft=[head,instruction,contextLine(session),'Authoritative: Round '+state.round+', '+state.actions+' actions, next '+(state.next??'ended')+', outcome '+(state.outcome??'none')+'.','Ledger: '+state.ledger.replaceAll('\n','; '),...(session.timelineNote?[session.timelineNote]:[]),...(session.pendingLocal.length?['Already committed locally: '+session.pendingLocal.map(localLine).join(' / ')]:[]),'Player request:',input.value.trim()].join('\n');
 session.request={head,mode:req.mode,round:state.round,actions:state.actions,next:state.next,playerText:input.value.trim(),used:false,failures:0};
 input.value=draft;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();return {ok:true};
}
function propose(session,args,builder=null){
 if(!session)return noSession();
 const request=session.request,s=session.battle.state();
 if(!request||request.mode!=='PROPOSAL'||!latestUserText().startsWith(request.head+'\n')||request.used)
  return error('PROPOSAL_REQUEST_REQUIRED','Prepare and send a fresh proposal request from the panel.');
 if(request.round!==s.round||request.actions!==s.actions||request.next!==s.next)return error('STALE_PROPOSAL','Combat changed; prepare a new request.');
 if(session.syncRequired)return error('SYNC_REQUIRED','Read SilverCoreState before proposing.');
 if(session.proposal)return error('PROPOSAL_PENDING','Player must review or reject the existing proposal.');
 if((request.failures??0)>=2)return error('PROPOSAL_RETRY_LIMIT','Stop calling proposal tools. Explain the issue and ask the player to prepare a fresh request.');
 try{
  const p=parseProposal(builder?JSON.stringify(builder(args,s)):args.proposalJson,session.battle);
  session.proposal={id:request.head,revision:session.save.stamp,data:p,editVersion:0,description:proposalDescription(p,session.battle)};request.used=true;request.feedback=null;
  redraw();return {ok:true,proposal:p,instruction:'WAIT: player must approve in SilverCore panel. No action has committed.'};
 }catch(e){request.failures=(request.failures??0)+1;const result={...error('INVALID_PROPOSAL',e.message),attemptsRemaining:Math.max(0,2-request.failures),instruction:request.failures>=2?'STOP. Explain the failure; ask for a fresh proposal request.':'Correct schema or format once, preserving every requested mechanical value. If mechanics exceed limits, STOP and explain; never silently cap or substitute.'};request.feedback={message:e.message,attemptsRemaining:result.attemptsRemaining};redraw();return result;}
}
function reviewProposal(req){
 const {failure,session}=validatePanel(req);if(failure)return failure;
 const pending=session.proposal;
 if(!pending||pending.id!==req.id||pending.revision!==session.save.stamp||req.editVersion!==pending.editVersion)return error('STALE_PROPOSAL','Proposal no longer matches current combat.');
 if(req.decision==='REJECT'){session.proposal=null;redraw();return {ok:true};}
 if(req.decision==='REVISE'){
  const input=document.getElementById('send_textarea');
  if(!input||typeof input.value!=='string')return error('NO_CHAT_INPUT','Chat input unavailable.');
  if(input.value.trim())return error('DRAFT_EXISTS','Send or clear the current chat input first.');
  input.value=(session.request?.playerText??pending.data.title)+'\nRevision requested: ';
  input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();
  session.proposal=null;redraw();return {ok:true};
 }
 if(req.decision==='EDIT'){
  try{
   const p=editProposal(pending.data,req.data,session.battle);
   session.proposal={...pending,data:p,editVersion:pending.editVersion+1,description:proposalDescription(p,session.battle)};
   redraw();return {ok:true};
  }catch(e){return error('INVALID_PROPOSAL',e.message);}
 }
 if(req.decision==='SAVE'){
  try{
   if(!pending.data.definition)throw new Error('No reusable ability definition in this proposal.');
   const definition=verifyTemplate(pending.data.definition);
   mergeAbilityLibrary(window.localStorage,req.scope,[definition]);
   try{window.localStorage.setItem('silvercore.last-library',req.scope.trim());}catch{}
   if(pending.data.type==='ABILITY_DRAFT')session.proposal=null;
   redraw();return {ok:true};
  }catch(e){return error('LIBRARY_ERROR',e.message);}
 }
 if(req.decision!=='APPROVE'||pending.data.type==='ABILITY_DRAFT')return error('INVALID_APPROVAL','Save a reusable ability draft or reject it.');
 if(journalFull(session))return error('JOURNAL_FULL','Sandbox journal limit reached.');
 try{
  const p=pending.data,r=commitProposal(p,session.battle);
  if(!r.ok)return error(r.code,r.message);
  record(session,r,'PANEL',p.definition?.name??p.title,p);session.playerBoundaryKey=userMessageKey();session.proposal=null;redraw();
  return {ok:true};
 }catch(e){return error('INVALID_PROPOSAL',e.message);}
}
function connectPanel(){
  if(typeof document==='undefined')return;
  const {eventSource,event_types:t}=context();
  safetyReady=Boolean(typeof context().isGenerating==='function'||(eventSource?.on&&t?.GENERATION_STARTED&&t?.GENERATION_ENDED));
  if(eventSource?.on&&t){
    if(t.GENERATION_STARTED)eventSource.on(t.GENERATION_STARTED,()=>{generationGate.started();redraw();});
    if(t.GENERATION_ENDED)eventSource.on(t.GENERATION_ENDED,()=>{generationGate.finished();redraw();});
    if(t.GENERATION_STOPPED)eventSource.on(t.GENERATION_STOPPED,()=>{generationGate.finished();redraw();});
    if(t.CHAT_CHANGED)eventSource.on(t.CHAT_CHANGED,()=>{activeKey=null;redraw();});
  }
  panel=installPanel({view:panelView,execute:panelExecute,delegate:panelDelegate,setPanelOnly:panelLock,handoff:panelHandoff,checkpoint:panelCheckpoint,restore:panelRestore,retrySave:panelRetry,setupView:panelSetupView,start:panelStart,prepareRequest,reviewProposal});
}
function resolve(session,args){
  if(!session)return noSession();
  if(requestMode()||session.proposal)return error('REVIEW_OR_DIALOGUE','This request is non-advancing. Wait for panel review or a fresh ordinary combat handoff.');
  if(journalFull(session))return error('JOURNAL_FULL','Sandbox journal limit reached.');
  const before=session.battle.state();
  const marker=userMessageKey();
  const syncError=syncGuard(session,before,args);if(syncError)return syncError;
  if(args.actor===before.next&&args.round===before.round&&(before.actors.find(a=>a.id===before.next)?.roundActions??1)>1&&args.actionIndex!==before.actions)
    return response({...error('ACTION_INDEX_REQUIRED','For a multi-slot actor, use actionIndex equal to current actions (see nextActionIndex in COMPACT). Never replay an earlier slot.'),state:before},modeOf(args,session));
  if(session.panelOnly&&before.nextController==='PLAYER'&&args.actor===before.next&&args.round===before.round)
    return response({...error('PANEL_ONLY','Player turn locked to combat panel; do not call Act.'),state:before},modeOf(args,session));
  // Only block an otherwise current player turn; stale/out-of-order attempts still get engine errors.
  if(before.nextController==='PLAYER'&&args.actor===before.next&&args.round===before.round){
    if(!marker||marker===session.playerBoundaryKey){
      return response({...error('PLAYER_INPUT_REQUIRED','Fresh player declaration required.'),state:before},modeOf(args,session));
    }
  }
  const r=session.battle.act(args);
  if(r.ok){
    if(r.state.nextController==='PLAYER')session.playerBoundaryKey=marker;
    record(session,r,'CHAT',before.nextAbilities.find(a=>a.id===args.ability)?.name??args.ability);
    redraw();
  }
  if(modeOf(args,session)==='DEBUG')r.state=session.battle.state(true);
  const reply=response(r,modeOf(args,session));
  if(!r.ok&&['STALE_ROUND','ALREADY_ACTED','OUT_OF_TURN'].includes(r.code))reply.instruction=before.nextController==='GM'?'Use current state.next, state.round and listed legal ability/target for one correction; never replay a committed actor. Stop if still rejected.':'STOP: wait for panel-controlled player or ended encounter.';
  return reply;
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
      current();if(loadErrors.has(key))return noSession();
      if(sessions.has(key))return response({...error('ALREADY_STARTED','Sandbox is already running. State has not been reset.'),state:sessions.get(key).battle.state()},'COMPACT',true);
      if(!SCENARIO_IDS.includes(scenario))return error('UNKNOWN_SCENARIO','Choose SMOKE, PARTY or STATUS.');
      let battle;
      try{battle=createBattle(getScenario(scenario),{mode:controlMode,companionIds});}
      catch(e){return error('INVALID_CONTROL',e instanceof Error?e.message:'Invalid party control.');}
      const reportMode=modes.includes(report)?report:'COMPACT';
      const save=newSave(key,{scenario,mode:controlMode,companionIds,report:reportMode});
      const session={key,save,battle,report:reportMode,playerBoundaryKey:userMessageKey(),entries:[],pendingLocal:[],syncRequired:false,handoffDraft:null,panelOnly:false};
      sessions.set(key,session);saveSession(session);redraw();
      const result=read(session,session.report);
      // One-time stat overview so a compact start still provides tactical context.
      if(session.report==='COMPACT')result.intel=battle.state(true).actors.map(a=>a.id+': ATK '+a.atk+' MATK '+a.matk+' DEF '+a.def+' MDEF '+a.mdef+' SPD '+a.spd+' GRD '+a.grd+' WIS '+a.wis+(Object.keys(a.affinities).length?' '+JSON.stringify(a.affinities):'')+(Object.keys(a.susceptibilities).length?' '+JSON.stringify(a.susceptibilities):''));
      return result;
    }),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCoreGenerate',displayName:'SilverCore — Generate Encounter Draft',
    description:'Read-only sandbox draft generation when the player requests it. GM maps narrative context to biome, opening, family and difficulty. BOSS only on explicit player-approved boss intent. partyJson must be an explicit approved allied actor array or full exported editor config (only allies used); never infer or invent party stats, levels or abilities. For lorebook enemies, namedEnemiesJson is an array of objects with exact name, template ID or explicit family, optional species, role, level, lore and overrides. Lore is descriptive, not executed; use structured overrides to preserve known mechanics. Return draft for review and import; do not start an encounter, mutate combat, update trackers or claim balance is guaranteed.',
    parameters:schema({namedEnemiesJson:{type:'string',description:'Optional JSON array of named enemy specifications (maximum six). Keep exact lore names; explicit family or built-in template ID is required.'},partyJson:{type:'string',description:'Exact approved party actor array or exported encounter JSON.'},level:{type:'integer',minimum:1,maximum:100},biome:{type:'string',enum:[...BIOMES]},family:{type:'string',enum:[...FAMILIES]},terrain:{type:'string',enum:[...TERRAIN]},condition:{type:'string',enum:[...CONDITIONS]},time:{type:'string',enum:[...TIMES]},bossComposition:{type:'string',enum:[...BOSS_COMPOSITIONS]},enemyNames:{type:'array',items:{type:'string',maxLength:80},maxItems:6},difficulty:{type:'string',enum:[...DIFFICULTIES]},opening:{type:'string',enum:['STANDARD','PREEMPTIVE','AMBUSHED','FLANKING','ENCIRCLED']},formation:{type:'boolean'},count:{type:'integer',minimum:0,maximum:6},seed:{type:'string',maxLength:80}},['partyJson','level','biome','difficulty']),
    action:asJSON(({partyJson,namedEnemiesJson,...options})=>{
      try{
        if(typeof partyJson!=='string'||new TextEncoder().encode(partyJson).length>180000)throw new Error('Explicit approved party JSON required (maximum 180 KB).');
        const parsed=JSON.parse(partyJson);
        const party=Array.isArray(parsed)?parsed:parsed?.actors?.filter(a=>a.side==='ALLY');
        const result=generateEncounter(party,{...options,...(namedEnemiesJson===undefined?{}:{namedEnemies:parseIdentities(namedEnemiesJson)})});
        return {ok:true,instruction:'DRAFT ONLY: player reviews and imports config via New encounter > Import / export encounter JSON. Do not start or resolve actions.',...result};
      }catch(e){return error('INVALID_GENERATION_INPUT',e.message)}
    }),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCoreState',displayName:'SilverCore — Read State',
    description:'Read authoritative state without consuming a turn. report COMPACT, DETAILED (last math), DEBUG (all stats/abilities); details=true aliases DEBUG.',
    parameters:schema({details:{type:'boolean'},report:{type:'string',enum:modes}},[]),shouldRegister:()=>Boolean(current()||loadErrors.has(chatKey())),
    action:asJSON(({details,report})=>current()?reportState(current(),details===true?'DEBUG':modeOf({report},current())):noSession()),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCoreDraftAbility',displayName:'SilverCore — Draft ability',
    description:'Preferred tool after Prepare proposal. Draft an IMPROVISE single-use move or ABILITY_DRAFT reusable skill. Actor/round/index automatically taken from current state. IMPROVISE requires target token. Use category PHYSICAL or MAGICAL for DAMAGE; form SLASH/PIERCE/BLUNT/NONE; element NONE or named element; range MELEE/RANGED/MAGIC. Effects are structured objects: e.g. {operation:APPLY_STATUS,condition:ON_DAMAGE,status:SLOW,duration:1,chance:50}; mana siphon {operation:DRAIN_MP,condition:ON_DAMAGE,flat:5}. powerPercent is an INTEGER percent: 50 = 0.5x, 80 = 0.8x, 100 = 1x, STATUS = 0; temporary max 300. coefficientPercent and factorPercent are also integer percentages. DRAIN_MP recipient TARGET or omit; caster receives actual drained MP. Chance is percent 0–100. Do not change, cap or drop requested mechanics to pass validation; explain impossible requests instead. Human approval required, no action executed.',
    parameters:schema(draftFields,draftRequired),shouldRegister:()=>Boolean(current()&&!current().battle.state().outcome),action:asJSON(args=>propose(current(),args,buildDraft)),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCoreDraftOutcome',displayName:'SilverCore — Draft outcome',
    description:'After Prepare proposal only, draft a negotiated outcome or escape/surrender. Use exact living opponent target ID; condition subject SOURCE (current ally) or TARGET (opponent), not actor IDs. Example requirements {subject:TARGET,metric:HP_PERCENT,op:LTE,value:60}. Actor/round/index bound automatically. Human approval required; no execution.',
    parameters:schema(outcomeFields,outcomeRequired),shouldRegister:()=>Boolean(current()&&!current().battle.state().outcome),action:asJSON(args=>propose(current(),args,buildOutcome)),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCorePropose',displayName:'SilverCore — Draft GM Proposal',
    description:'Advanced legacy JSON tool; prefer SilverCoreDraftAbility or SilverCoreDraftOutcome. Only after a player sends Prepare proposal from the panel. Read SilverCoreState if needed. Draft one proposal for human approval, NEVER execute it. JSON: {type:IMPROVISE|ABILITY_DRAFT|OUTCOME,title,rationale}. IMPROVISE adds actor,round,actionIndex,target,definition (full alpha.2 ability schema; proficiency 0, power <=3, <=3 hits, no cooldown, known statuses; exact target token). ABILITY_DRAFT adds definition only, for reusable library review. OUTCOME adds actor,round,actionIndex,target (living opponent),outcome ESCAPED (party escapes)|SURRENDERED (party yields)|ENEMY_SURRENDERED|NEGOTIATED,mpCost,requirements (condition tree; e.g. {subject:SOURCE,metric:HP_PERCENT,op:LTE,value:40}). Outcomes consume a living ally turn; engine checks conditions, player approves. For a new temporary mechanic express it as an IMPROVISE ability using existing effects. No arbitrary stat edits, actor spawning, scripting, campaign writes, or hidden action. Full ability fields: id,name,kind,power,mpCost,proficiency; DAMAGE category,form,element,range,hits; STATUS targetSide,range,spell,effects; optional targetMode,maxTargets,requirements,powerModifiers,effects. On success stop and tell player to review in panel.',
    parameters:schema({proposalJson:{type:'string',maxLength:12000}},['proposalJson']),
    shouldRegister:()=>Boolean(current()&&!current().battle.state().outcome),action:asJSON(args=>propose(current(),args)),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCoreAct',displayName:'SilverCore — Resolve Action',
    description:'Resolve one legal nextAbilities action using exact round, next actor, listed target token (exact string: actor ID, comma-separated selected IDs, FRONT/BACK for row or ALL for all). targetGroups lists affected actors; one action costs MP once. Narrate per-target results and effects. Multi-slot enemies require actionIndex equal to current state.actions (nextActionIndex in COMPACT); follow next after every success. PLAYER requires fresh explicit user choice; GM chooses independently. Continue GM turns sequentially to PLAYER/end; pause if all controlled down unless user authorizes. Never narrate rejected/uncommitted actions or alter campaign. Use ledger/events, no invented math. Delegation uses SilverCoreDelegate. Combat control does not grant NPC speech/thought control. Panel actions already committed; SYNC_REQUIRED means read State; PANEL_ONLY means wait for player tap.',
    parameters:schema({round:{type:'integer',minimum:1},actor:{type:'string'},ability:{type:'string'},target:{type:'string'},actionIndex:{type:'integer',minimum:0},report:{type:'string',enum:modes}},['round','actor','ability','target']),
    shouldRegister:()=>Boolean(current()),action:asJSON(args=>resolve(current(),args)),stealth:false,
  });
  registerFunctionTool({
    name:'SilverCoreDelegate',displayName:'SilverCore — Delegate Companion Turn',
    description:'Explicit fresh user delegation of current PLAYER companion only; never V/enemies. Transfers one turn to GM without consuming it; resolve with Act. Control restores automatically.',
    parameters:schema({round:{type:'integer',minimum:1},actor:{type:'string'},confirmation:{type:'string',enum:['DELEGATE_TURN']}},['round','actor','confirmation']),
    shouldRegister:()=>{const s=current()?.battle.state();return Boolean(s&&s.nextController==='PLAYER'&&s.next!==s.playerId);},
    action:asJSON(args=>{
      const session=current();
      if(!session)return noSession();
      if(requestMode()||session.proposal)return error('REVIEW_OR_DIALOGUE','Non-advancing request or pending proposal.');
      if(journalFull(session))return error('JOURNAL_FULL','Sandbox journal limit reached.');
      const before=session.battle.state();
      const marker=userMessageKey();
      const syncError=syncGuard(session,before,args);if(syncError)return syncError;
      if(session.panelOnly)return response({...error('PANEL_ONLY','Delegate companions from the combat panel.'),state:before},session.report);
      if(args.confirmation!=='DELEGATE_TURN')return response({...error('CONFIRMATION_REQUIRED','Explicit user delegation required.'),state:before},session.report);
      if(!marker||marker===session.playerBoundaryKey)return response({...error('PLAYER_INPUT_REQUIRED','Wait for a fresh player message explicitly delegating this companion.'),state:before});
      const result=session.battle.delegate(args);
      if(session.report==='DEBUG')result.state=session.battle.state(true);
      if(result.ok){session.playerBoundaryKey=marker;recordDelegation(session,result,'CHAT');redraw();}
      return response(result,session.report,true);
    }),stealth:false,
  });
  console.info('[SilverCore] '+VERSION+' sandbox tools registered.');
  try{connectPanel();}catch(e){console.warn('[SilverCore] Panel unavailable; chat tools still work',e);}
}
try{
  const ctx=context();
  if(ctx.eventSource&&ctx.event_types?.APP_READY){
    let registered=false;
    ctx.eventSource.on(ctx.event_types.APP_READY,()=>{if(!registered){register();registered=true;}});
  }else register();
}catch(err){console.error('[SilverCore] registration failed:',err);}
