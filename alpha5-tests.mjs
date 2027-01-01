import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDraft,buildOutcome} from './gm-drafts.js';
import {parseProposal,commitProposal} from './proposals.js';
import {createBattle} from './engine.js';
import {getScenario} from './scenarios.js';
import {mergeAbilityLibrary,readAbilityLibrary,builtInAbilities} from './abilities.js';
import {saveProfile,profiles,deleteProfile} from './profiles.js';
const battle=()=>createBattle(getScenario('SMOKE'),{mode:'FULL_PARTY',companionIds:[]});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
const parse=(p,b)=>parseProposal(JSON.stringify(p),b);
test('structured Shield Feint reproduces alpha4 proposal without model-supplied actor or cursor',()=>{
 const b=battle();const p=parse(buildDraft({type:'IMPROVISE',title:'Shield Feint',rationale:'Distract Raider',target:'E1',kind:'DAMAGE',powerPercent:50,mpCost:2,category:'PHYSICAL',form:'BLUNT',effects:[{operation:'APPLY_STATUS',status:'SLOW',duration:1,condition:'ON_DAMAGE',chance:50}]},b.state()),b);
 assert.equal(p.actor,'V');assert.equal(p.actionIndex,0);assert.equal(p.definition.range,'MELEE');
 const r=commitProposal(p,b);assert.equal(r.result.damage,5);assert.equal(r.result.mpAfter,10);assert.ok(r.result.events.some(x=>x.type==='ROLL'&&x.roll===63.88));
});
test('structured Arcane Reversal preserves requested siphon mechanic',()=>{
 const b=battle();const p=parse(buildDraft({type:'ABILITY_DRAFT',title:'Arcane Reversal',rationale:'Siphon mana',kind:'DAMAGE',powerPercent:80,mpCost:3,category:'MAGICAL',cooldown:2,effects:[{operation:'DRAIN_MP',condition:'ON_DAMAGE',flat:5}]},b.state()),b);
 assert.equal(p.definition.form,null);assert.equal(p.definition.range,'MAGIC');assert.equal(p.definition.cooldown,2);assert.equal(p.definition.effects[0].operation,'DRAIN_MP');assert.equal(b.state().actions,0);
});
test('structured outcomes bind current actor and reject false conditions',()=>{
 const b=battle(),a={title:'Truce',rationale:'Withdraw',target:'E1',outcome:'NEGOTIATED',mpCost:0,requirements:{subject:'TARGET',metric:'HP_PERCENT',op:'LTE',value:60}};
 assert.throws(()=>parse(buildOutcome(a,b.state()),b));a.requirements.value=100;assert.equal(parse(buildOutcome(a,b.state()),b).actor,'V');
});
test('merge saves individual abilities without losing other entries or silently overwriting',()=>{
 const st=storage(),[a,b]=builtInAbilities();mergeAbilityLibrary(st,'sandbox',[a]);mergeAbilityLibrary(st,'sandbox',[b]);assert.equal(readAbilityLibrary(st,'sandbox').length,2);
 assert.throws(()=>mergeAbilityLibrary(st,'sandbox',[{...a,mpCost:9}]));assert.equal(readAbilityLibrary(st,'sandbox')[0].mpCost,a.mpCost);
 mergeAbilityLibrary(st,'sandbox',[{...a,mpCost:9}],{replace:true});assert.equal(readAbilityLibrary(st,'sandbox')[0].mpCost,9);
});
test('party profiles preserve independent actor ability copies and control mode',()=>{
 const st=storage(),cfg=getScenario('STATUS'),a=cfg.actors.filter(a=>a.side==='ALLY');a[0].abilities.push(builtInAbilities()[0]);
 saveProfile(st,{name:'Test',actors:a,formation:cfg.formation,control:{mode:'HYBRID',companionIds:['A1']}});
 a[0].abilities.pop();const p=profiles(st)[0];assert.ok(p.actors[0].abilities.some(x=>x.id==='bracing_cut'));assert.equal(p.control.mode,'HYBRID');deleteProfile(st,'Test');assert.equal(profiles(st).length,0);
});
