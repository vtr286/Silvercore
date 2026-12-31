import test from 'node:test';
import assert from 'node:assert/strict';
import {builtInAbilities,instantiateAbility,parseAbilityLibrary,readAbilityLibrary,writeAbilityLibrary,verifyTemplate} from './abilities.js';
import {getScenario} from './scenarios.js';
import {createBattle} from './engine.js';
import {inspectAbilities} from './help.js';
import {newSave,reviseSave,replaySave} from './persistence.js';
const get=id=>builtInAbilities().find(a=>a.id===id);
const fixture=()=>{const c=getScenario('STATUS');c.actors=c.actors.filter(a=>['V','E2','E3'].includes(a.id));for(const a of c.actors){a.hp=a.maxHP=200;a.mp=a.maxMP=100;a.spd=a.id==='V'?20:a.id==='E2'?10:8;a.grd=0;a.def=a.mdef=0;}return c};
const control={mode:'FULL_PARTY',companionIds:[]};
const act=(b,ability,target)=>{const s=b.state();return b.act({round:s.round,actor:s.next,ability,target})};
test('catalogue validates, snapshot copies are independent, proficiency belongs to actor',()=>{
 const list=builtInAbilities();assert.equal(list.length,20);assert.equal(new Set(list.map(a=>a.id)).size,20);
 const template=get('bastion_bash'),actor=instantiateAbility(template,75);
 actor.effects[0].duration=3;assert.equal(template.effects[0].duration,1);assert.equal(actor.proficiency,75);assert.equal(template.proficiency,0);
 assert.throws(()=>verifyTemplate({...template,cooldown:-1}));assert.throws(()=>verifyTemplate({...template,cooldown:11}));assert.throws(()=>verifyTemplate({...template,effects:[{status:'STUN',duration:1,condition:'ON_DAMAGE',recipient:'OTHER'}]}));
 assert.throws(()=>parseAbilityLibrary(JSON.stringify([template,template])));
 assert.throws(()=>verifyTemplate({...template,id:'defend'}));
});
test('isolated local ability libraries export/import and cannot mutate instantiated actor abilities',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 const a=get('bracing_cut');writeAbilityLibrary(storage,'A',[a]);assert.deepEqual(readAbilityLibrary(storage,'B'),[]);
 const copy=instantiateAbility(readAbilityLibrary(storage,'A')[0],25);
 const revised={...a,power:1.75};writeAbilityLibrary(storage,'A',[revised]);assert.equal(copy.power,a.power);writeAbilityLibrary(storage,'B',parseAbilityLibrary(JSON.stringify(readAbilityLibrary(storage,'A'))));assert.equal(readAbilityLibrary(storage,'B')[0].power,1.75);
});
test('damage applies target and caster effects, cooldown commits once and blocks next full round',()=>{
 const c=fixture(),v=c.actors[0];v.abilities=[get('bastion_bash')];const b=createBattle(c,control);
 const journal=[];const commit=(ability,target)=>{const s=b.state(),op={kind:'ACTION',source:'PANEL',round:s.round,actor:s.next,ability,target};const r=b.act(op);assert.ok(r.ok);journal.push(op);return r;};
 const r=commit('bastion_bash','E2');assert.equal(r.result.cooldownReadyRound,3);
 assert.ok(r.result.events.some(e=>e.actor==='V'&&e.status==='BARRIER'&&e.type==='APPLY'));assert.ok(r.result.events.some(e=>e.actor==='E2'&&e.status==='STUN'&&e.type==='APPLY'));
 assert.equal(r.result.mpAfter,95);
 while(b.state().round<2)commit('defend',b.state().next);
 assert.equal(b.state().next,'V');assert.equal(b.state().unavailableAbilities.find(a=>a.id==='bastion_bash').readyRound,3);
 assert.match(inspectAbilities(b.state(true).actors[0],true).find(a=>a.id==='bastion_bash').reasons.join(' '),/Ready R3/);
 const before=b.state(true);assert.equal(act(b,'bastion_bash','E2').code,'COOLDOWN');assert.deepEqual(b.state(true),before);
 while(b.state().round<3)commit('defend',b.state().next);
 assert.ok(b.state().nextAbilities.some(a=>a.id==='bastion_bash'));
 const setup={scenario:'CUSTOM',mode:'FULL_PARTY',companionIds:[],report:'COMPACT',config:c};
 const save=reviseSave(newSave('test',setup),{journal:journal.slice(0,2)});
 const restored=replaySave(save,'test').battle.state(true);assert.equal(restored.actors[0].cooldowns.bastion_bash,3);
 const full=reviseSave(save,{journal});assert.deepEqual(replaySave(full,'test').battle.state(true),b.state(true));
});
test('source ON_DAMAGE effect does not apply on zero damage, does apply when target dies',()=>{
 let c=fixture();c.actors[0].abilities=[get('bastion_bash')];c.actors[1].def=1000;
 let b=createBattle(c,control),r=act(b,'bastion_bash','E2');assert.ok(r.ok);assert.equal(r.result.damage,0);assert.ok(!r.result.events.some(e=>e.actor==='V'&&e.status==='BARRIER'));
 c=fixture();c.actors[0].abilities=[get('bastion_bash')];c.actors[1].hp=1;b=createBattle(c,control);r=act(b,'bastion_bash','E2');assert.ok(r.result.defeated);assert.ok(r.result.events.some(e=>e.actor==='V'&&e.status==='BARRIER'));
});
test('cooldown stops multi-slot spam within same round; MP not spent on rejection',()=>{
 const c=fixture();c.actors=c.actors.filter(a=>a.id!=='E3');const e=c.actors[1];e.spd=30;e.roundActions=3;e.abilities=[get('storm_focus')];e.matk=20;const b=createBattle(c,control);
 const first=act(b,'storm_focus','V');assert.ok(first.ok);assert.equal(first.result.cooldownReadyRound,3);
 while(b.state().next!=='E2')assert.ok(act(b,'defend',b.state().next).ok);
 assert.equal(b.state().round,1);const before=b.state(true);assert.equal(act(b,'storm_focus','V').code,'COOLDOWN');assert.deepEqual(b.state(true),before);
});
test('all prototype abilities execute legally and expose description',()=>{
 for(const a of builtInAbilities()){
  const c=fixture();c.actors[0].abilities=[a];c.actors[0].matk=35;c.actors[0].wis=24;
  if(a.id==='second_wind')c.actors[0].hp=100;
  const b=createBattle(c,control),s=b.state();
  const choice=s.nextAbilities.find(x=>x.id===a.id);assert.ok(choice,a.id);
  const r=act(b,a.id,choice.targets[0]);assert.ok(r.ok,a.id);assert.equal(r.result.mpAfter,a.id==='mana_siphon'?100:100-a.mpCost);
 }
});
