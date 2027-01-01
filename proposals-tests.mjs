import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle} from './engine.js';
import {getScenario} from './scenarios.js';
import {parseProposal,commitProposal,proposalDescription} from './proposals.js';
import {newSave,reviseSave,replaySave,restorePatch} from './persistence.js';
const fresh=()=>createBattle(getScenario('SMOKE'),{mode:'FULL_PARTY'});
const draft=()=>({type:'IMPROVISE',title:'Trip',rationale:'Hook the foe off balance',actor:'V',round:1,actionIndex:0,target:'E1',definition:{id:'trip',name:'Trip',kind:'DAMAGE',category:'PHYSICAL',form:'BLUNT',element:null,range:'MELEE',hits:1,mpCost:2,power:.65,proficiency:0,effects:[{status:'SLOW',duration:1,condition:'ON_DAMAGE',chance:50}]}});
test('preview is read-only and approved improvised move is removed, with stable roll and MP cost',()=>{
 const b=fresh(),p=draft(),before=b.state(true);
 assert.deepEqual(parseProposal(JSON.stringify(p),b),p);assert.match(proposalDescription(p,b),/Raider/);
 assert.deepEqual(b.state(true),before);
 const r=commitProposal(p,b);assert.ok(r.ok);assert.equal(r.state.actions,1);assert.equal(r.result.mpAfter,10);assert.ok(r.result.events.some(e=>e.type==='ROLL'));
 assert.equal(b.state(true).actors[0].abilities.length,before.actors[0].abilities.length);assert.equal(r.state.nextAbilities.some(a=>a.id.startsWith('improv_')),false);
 assert.throws(()=>commitProposal(p,b),/exact current/);
 assert.deepEqual(commitProposal(p,fresh()).result,r.result);
});
test('invalid, stale, unaffordable, unknown and arbitrary changes are rejected without mutation',()=>{
 const b=fresh(),before=b.state(true),p=draft();
 for(const bad of [{...p,actionIndex:1},{...p,target:'A1'},{...p,hp:500},{...p,definition:{...p.definition,mpCost:999}},{...p,definition:{...p.definition,power:4}},{...p,definition:{...p.definition,cooldown:1}},{...p,definition:{...p.definition,effects:[{status:'XYZ',duration:1,condition:'ON_USE'}]}}]){
  assert.throws(()=>parseProposal(JSON.stringify(bad),b));assert.deepEqual(b.state(true),before);
 }
});
test('outcome requires a valid ally slot, target, resource and satisfied condition; rollback and replay exact',()=>{
 const b=fresh(),p={type:'OUTCOME',title:'Parley',rationale:'Opponent accepts terms',actor:'V',round:1,actionIndex:0,target:'E1',outcome:'NEGOTIATED',mpCost:2,requirements:{subject:'SOURCE',metric:'HP_PERCENT',op:'LTE',value:45}};
 assert.throws(()=>parseProposal(JSON.stringify(p),b),/requirements not met/i);
 p.requirements.value=100;const result=commitProposal(p,b);assert.equal(result.state.outcome,'NEGOTIATED');assert.equal(result.state.actions,1);assert.equal(result.state.next,null);
 const key='proposal',setup={scenario:'SMOKE',mode:'FULL_PARTY',companionIds:[],report:'COMPACT'};
 const save=reviseSave(newSave(key,setup),{journal:[{kind:'PROPOSAL',source:'PANEL',round:1,actor:'V',proposal:p}],pending:[0]});
 assert.deepEqual(replaySave(save,key).battle.state(true),b.state(true));
 assert.throws(()=>replaySave({...save,journal:[{...save.journal[0],source:'CHAT'}],pending:[]},key),/Invalid approved proposal/);
 assert.equal(replaySave(reviseSave(save,restorePatch(save,save.checkpoints[0].id)),key).battle.state().outcome,null);
});
test('library draft validates but cannot mutate combat or enter journal',()=>{
 const b=fresh(),before=b.state(true),p={type:'ABILITY_DRAFT',title:'Trip',rationale:'For future character',definition:draft().definition};
 assert.deepEqual(parseProposal(JSON.stringify(p),b),p);assert.throws(()=>commitProposal(p,b),/not combat journal/);assert.deepEqual(b.state(true),before);
});
