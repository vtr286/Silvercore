import test from 'node:test';
import assert from 'node:assert/strict';
import {getScenario} from './scenarios.js';
import {validateCustom,blankActor,blankAbility,parseConfig,setupBattle} from './encounter.js';
import {newSave,reviseSave,replaySave,restorePatch,checkpoint,chooseSave} from './persistence.js';
const full={mode:'FULL_PARTY',companionIds:[]};
function big(){
 const c=getScenario('STATUS');c.name='Custom 6v6';for(const side of ['ALLY','ENEMY'])while(c.actors.filter(a=>a.side===side).length<6)c.actors.push(blankActor(side,c.actors));return c;
}
test('6v6 encounter uses arbitrary unique actor IDs, names, speeds and full party control',()=>{
 const c=big();c.actors[0].id='captain';c.actors[0].name='Captain';c.actors[0].spd=99;
 const s=validateCustom(c,full).state(true);assert.equal(s.actors.length,12);assert.equal(s.next,'captain');assert.equal(s.controlledIds.length,6);assert.equal(s.playerId,'captain');
 assert.equal(s.nextAbilities.find(a=>a.id==='attack').targets.length,5);
});
test('custom ability definitions resolve exact power and preserve input',()=>{
 const c=getScenario('SMOKE');const a=c.actors[0];a.id='hero';a.atk=30;a.abilities=[{...blankAbility('DAMAGE',[]),id:'sweep',name:'Heavy swing',power:1.5,mpCost:2}];
 const b=validateCustom(c,full);const r=b.act({round:1,actor:'hero',ability:'sweep',target:'E1'});assert.equal(r.ok,true);assert.equal(r.result.damage,40);assert.equal(r.result.mpAfter,10);assert.equal(c.actors[0].mp,12);
});
test('custom setup roundtrip replays exact roster, action and rollback',()=>{
 const c=big();const setup={scenario:'CUSTOM',config:c,mode:'FULL_PARTY',companionIds:[],report:'COMPACT'};
 let rec=newSave('chat-custom',setup);const b=setupBattle(setup);let s=b.state();
 const actor=s.next,ability=s.nextAbilities.find(a=>a.id==='attack');const target=ability.targets[0];const op={kind:'ACTION',source:'CHAT',round:1,actor,ability:'attack',target};
 assert.equal(b.act(op).ok,true);rec=reviseSave(rec,{journal:[op]});
 assert.deepEqual(replaySave(JSON.parse(JSON.stringify(rec)),rec.key).battle.state(true),b.state(true));
 const rewind=reviseSave(rec,restorePatch(rec,rec.checkpoints[0].id));assert.equal(replaySave(rewind,rec.key).battle.state().actions,0);
 assert.equal(chooseSave(rec,rewind,rec.key).record.stamp,rewind.stamp);
});
test('reject invalid custom malformed stats, duplicate IDs, reserved IDs, oversized roster',()=>{
 const cases=[
 c=>c.actors[0].hp=999999,
 c=>c.actors[1].id=c.actors[0].id,
 c=>c.actors[0].id='FRONT',
 c=>c.actors[0].id='__proto__',
 c=>c.actors[0].abilities[0].id='defend',
 c=>c.actors[0].abilities[0].power=Infinity,
 c=>c.actors.push(blankActor('ENEMY',c.actors)),
 c=>c.actors[0].player=false,
 c=>c.actors[0].abilities[0].script='alert(1)'
 ];
 for(const mutate of cases){const c=big();mutate(c);assert.throws(()=>validateCustom(c,full));}
});
test('custom hybrid party selects 5 companions and rejects hostile selections',()=>{
 const c=big(),ids=c.actors.filter(a=>a.side==='ALLY'&&!a.player).map(a=>a.id);
 assert.equal(validateCustom(c,{mode:'HYBRID',companionIds:ids}).state().controlledIds.length,6);
 assert.throws(()=>validateCustom(c,{mode:'HYBRID',companionIds:['E1']}));
});
test('JSON import and custom status definitions validate, malformed/oversize JSON refused',()=>{
 const c=getScenario('SMOKE'),a=c.actors[0];a.abilities.push(blankAbility('STATUS',a.abilities));a.abilities.push(blankAbility('HEAL',a.abilities));
 assert.deepEqual(parseConfig(JSON.stringify(c)),c);assert.throws(()=>parseConfig('{bad'));assert.throws(()=>parseConfig(' '.repeat(180001)));
});
test('full custom 6v6 fight ends without phantom turns or extra actions',()=>{
 const actors=[];for(const side of ['ALLY','ENEMY'])for(let i=0;i<6;i++)actors.push(blankActor(side,actors));
 const b=validateCustom({name:'Twelve-unit arena',opening:'STANDARD',formation:true,actors},full);
 let count=0,s=b.state();
 while(!s.outcome&&count<200){const action=s.nextAbilities.find(a=>a.id==='skill_1');assert.ok(action);const r=b.act({round:s.round,actor:s.next,ability:action.id,target:action.targets[0]});assert.equal(r.ok,true);count++;s=b.state();}
 assert.ok(['VICTORY','DEFEAT'].includes(s.outcome));assert.equal(s.actions,count);assert.equal(s.next,null);
 assert.equal(s.actors.filter(a=>a.hp>0&&a.side===(s.outcome==='VICTORY'?'ENEMY':'ALLY')).length,0);
});

import {inspectAbilities} from './help.js';

test('read-only ability catalog includes unaffordable, silenced and custom skills plus basic actions',()=>{
 const c=getScenario('STATUS'),a=c.actors.find(x=>x.id==='A1');a.mp=0;a.hp=0;a.statuses=[{status:'SILENCE'}];a.abilities.push({...blankAbility('DAMAGE',a.abilities),name:'Custom strike'});
 const before=JSON.stringify(a),list=inspectAbilities(a,true);
 const frost=list.find(x=>x.id==='frost_lance');assert.deepEqual(frost.reasons,['Down','Insufficient MP','Silenced']);assert.match(frost.description,/1.5/);
 assert.deepEqual(list.find(x=>x.name==='Custom strike').reasons,['Down']);assert.ok(list.some(x=>x.id==='defend'));assert.ok(list.some(x=>x.id==='reposition'));
 assert.ok(!inspectAbilities(a,false).some(x=>x.id==='reposition'));assert.equal(JSON.stringify(a),before);
});
