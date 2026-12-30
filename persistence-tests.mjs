import test from 'node:test';
import assert from 'node:assert/strict';
import {newSave,reviseSave,checkpoint,restorePatch,replaySave,chooseSave} from './persistence.js';
import {createBattle} from './engine.js';
import {getScenario} from './scenarios.js';
import {abilityHelp,noteHelp,statusHelp,actorHelp} from './help.js';
const key='sandbox-one',setup={scenario:'STATUS',mode:'FULL_PARTY',companionIds:[],report:'COMPACT'};
const ops=[
 [1,'E2','venom_bite','V'],[1,'E3','shadow_bolt','V'],[1,'V','shield_bash','E2'],
 [1,'A1','firebolt','E2'],[1,'E1','attack','V'],[1,'A2','renew','V']
].map(([round,actor,ability,target])=>({kind:'ACTION',source:['V','A1','A2'].includes(actor)?'PANEL':'CHAT',round,actor,ability,target}));
test('journal replay exactly reconstructs battle after round-end effects and stun skips',()=>{
 const b=createBattle(getScenario('STATUS'),{mode:'FULL_PARTY'});for(const op of ops)assert.equal(b.act(op).ok,true);
 const r=reviseSave(newSave(key,setup),{journal:ops,panelOnly:true,pending:[5]});
 const restored=replaySave(r,key);assert.deepEqual(restored.battle.state(true),b.state(true));assert.equal(restored.entries.length,6);assert.equal(restored.battle.state().next,'E3');
});
test('journal replay preserves a temporary delegation and rejects illegal entries',()=>{
 const r=reviseSave(newSave(key,setup),{journal:[...ops.slice(0,3),{kind:'DELEGATE',source:'PANEL',round:1,actor:'A1'}]});
 assert.equal(replaySave(r,key).battle.state().nextController,'GM');
 assert.throws(()=>replaySave({...r,journal:[ops[1]]},key),/Illegal journal/);
 assert.throws(()=>replaySave(r,'other'),/different chat/);
});
test('checkpoint restores exact state, removes later actions, retains panel-only preference',()=>{
 let r=reviseSave(newSave(key,setup),{journal:ops.slice(0,3),panelOnly:true});
 const c=checkpoint(r,replaySave(r,key).battle.state());
 r=reviseSave(r,{checkpoints:[...r.checkpoints,c],journal:ops,pending:[5]});
 const restored=reviseSave(r,restorePatch(r,c.id));
 assert.equal(restored.journal.length,3);assert.equal(restored.panelOnly,true);assert.deepEqual(restored.pending,[]);
 assert.equal(replaySave(restored,key).battle.state().next,'A1');
 assert.equal(chooseSave(r,restored,key).record.stamp,restored.stamp);
});
test('server and local divergent save copies fail closed',()=>{
 const a=newSave(key,setup),b=reviseSave(a,{panelOnly:true}),c=reviseSave(a,{journal:ops});
 assert.equal(chooseSave(a,b,key).source,'LOCAL');
 assert.equal(chooseSave(b,a,key).source,'SERVER');
 assert.throws(()=>chooseSave(b,c,key),/Competing/);
 assert.throws(()=>chooseSave(a,{...a,panelOnly:true},key),/disagree/);
});
test('ability, affinity, status and stat help describe the actual fixture',()=>{
 const b=replaySave(reviseSave(newSave(key,setup),{journal:ops.slice(0,2)}),key).battle.state(true);
 const bash=b.nextAbilities.find(a=>a.id==='shield_bash');
 assert.match(abilityHelp(bash),/4 MP/);assert.match(abilityHelp(bash),/STUN/);assert.match(abilityHelp(bash),/0.8/);
 assert.match(noteHelp('WEAK'),/1.25/);assert.match(noteHelp('STUN:IMMUNE'),/blocked/);
 assert.match(statusHelp({status:'POISON',potency:4,remaining:2}),/Potency: 4/);
 assert.match(actorHelp(b.actors.find(a=>a.id==='V')),/ATK 28/);
});
