import test from 'node:test';
import assert from 'node:assert/strict';
import {generateEncounter,BIOMES,FAMILIES,DIFFICULTIES} from './generator.js';
import {getScenario} from './scenarios.js';
import {blankActor,validateCustom,parseConfig} from './encounter.js';
import {newSave,replaySave,reviseSave} from './persistence.js';
const party=()=>getScenario('STATUS').actors.filter(a=>a.side==='ALLY');
const opts={level:4,biome:'FOREST',family:'AUTO',difficulty:'NORMAL',seed:'thicket-23'};
const enemies=r=>r.config.actors.filter(a=>a.side==='ENEMY');
const total=r=>enemies(r).reduce((s,a)=>s+a.maxHP,0);
test('same explicit party, seed and context reproduce exact draft; original party unchanged',()=>{
 const p=party(),before=structuredClone(p);
 const a=generateEncounter(p,opts),b=generateEncounter(p,opts);
 assert.deepEqual(a,b);assert.deepEqual(p,before);assert.deepEqual(a.config.actors.filter(x=>x.side==='ALLY'),before);
 assert.notDeepEqual(generateEncounter(p,{...opts,seed:'other'}).config,a.config);
 assert.deepEqual(parseConfig(JSON.stringify(a.config)),a.config);
});
test('all supported biome, family and difficulty combinations validate with 1–6 enemies',()=>{
 for(const biome of BIOMES)for(const family of FAMILIES)for(const difficulty of DIFFICULTIES){
  const r=generateEncounter(party(),{...opts,biome,family,difficulty,estimate:false});
  assert.ok(enemies(r).length>=1&&enemies(r).length<=6);
  assert.equal(r.preview.enemies.length,enemies(r).length);
  assert.ok(enemies(r).every(a=>a.abilities.some(b=>b.kind==='DAMAGE'&&b.mpCost===0)));
  if(family!=='AUTO')assert.ok(r.preview.enemies.every(a=>a.family===family));
  if(difficulty==='BOSS')assert.ok(enemies(r).some(a=>a.rank==='BOSS'));
 }
});
test('difficulty HP totals increase; fatigue and casualties lower the generated budget',()=>{
 const p=party(),budget=DIFFICULTIES.map(difficulty=>total(generateEncounter(p,{...opts,difficulty,estimate:false})));
 assert.ok(budget.every((x,i)=>i===0||x>budget[i-1]));
 const injured=structuredClone(p);injured.forEach(a=>{a.hp=Math.max(1,Math.floor(a.hp/4));a.mp=0});
 assert.ok(total(generateEncounter(injured,opts))<total(generateEncounter(p,opts)));
 injured[1].hp=0;assert.ok(total(generateEncounter(injured,opts))<total(generateEncounter(p,opts)));
});
test('party count, opening, unique IDs, full party and six enemy cap',()=>{
 const p=party();p[0].id='E1';while(p.length<6)p.push(blankActor('ALLY',p));
 const r=generateEncounter(p,{...opts,count:6,opening:'AMBUSHED'});
 assert.equal(r.config.actors.length,12);assert.equal(r.config.opening,'AMBUSHED');
 assert.equal(new Set(r.config.actors.map(x=>x.id)).size,12);
 const state=validateCustom(r.config,{mode:'FULL_PARTY',companionIds:[]}).state();
 assert.equal(state.controlledIds.length,6);assert.equal(state.opening,'AMBUSHED');
});
test('reject invalid party, explicit level, count, boss count and invalid opening',()=>{
 for(const x of [{level:0},{level:101},{level:1.5},{level:undefined},{count:-1},{count:7},{difficulty:'BOSS',bossComposition:'SOLO',count:2},{difficulty:'BOSS',bossComposition:'MULTIPLE',count:1},{opening:'FLANKING',formation:false},{biome:'UNKNOWN'},{seed:' '.repeat(3)}])assert.throws(()=>generateEncounter(party(),{...opts,...x}));
 assert.throws(()=>generateEncounter([],opts));
 const p=party();p[0].atk=NaN;assert.throws(()=>generateEncounter(p,opts));
 const dead=party();dead.forEach(a=>a.hp=0);assert.throws(()=>generateEncounter(dead,opts));
 assert.throws(()=>generateEncounter(getScenario('STATUS').actors,opts));
});
test('generated custom encounter persists exact definition, runs legal actions and replays',()=>{
 const r=generateEncounter(party(),{...opts,biome:'RUINS',difficulty:'BOSS'});
 const setup={scenario:'CUSTOM',mode:'FULL_PARTY',companionIds:[],report:'COMPACT',config:r.config};
 let rec=newSave('generated',setup),b=validateCustom(r.config,{mode:'FULL_PARTY',companionIds:[]});
 let journal=[];
 for(let i=0;i<100&&!b.state().outcome;i++){
  const s=b.state(),ability=s.nextAbilities.find(a=>a.type==='DAMAGE'||a.kind==='DAMAGE')??s.nextAbilities.find(a=>a.id==='defend');
  const op={kind:'ACTION',source:'PANEL',round:s.round,actor:s.next,ability:ability.id,target:ability.targets[0]};
  assert.ok(b.act(op).ok);journal.push(op);
 }
 assert.ok(b.state().outcome);
 rec=reviseSave(rec,{journal});
 assert.deepEqual(replaySave(JSON.parse(JSON.stringify(rec)),rec.key).battle.state(true),b.state(true));
});
test('level gates advanced moves and remains bounded; no absolute-level stat double-scaling',()=>{
 const p=party(),a=generateEncounter(p,{...opts,family:'BEAST',level:1}),b=generateEncounter(p,{...opts,family:'BEAST',level:4});
 assert.ok(Math.abs(total(a)-total(b))<=3);assert.ok(enemies(a).every(x=>x.abilities.length===1));assert.ok(enemies(b).every(x=>x.abilities.length>=2&&x.abilities.length<=3));
 assert.equal(generateEncounter(p,{...opts,level:100,difficulty:'BOSS'}).preview.enemyLevel,100);
});
test('boss composition supports single, adds, and multiple bosses, and exact custom names',()=>{
 const p=party();
 for(const [bossComposition,count,ranks] of [['SOLO',1,['BOSS']],['ADDS',3,['BOSS','ELITE','NORMAL']],['MULTIPLE',4,['BOSS','BOSS','NORMAL','NORMAL']]]){
  const r=generateEncounter(p,{...opts,difficulty:'BOSS',bossComposition,count,enemyNames:['Test Name'],estimate:false});
  assert.deepEqual(enemies(r).map(a=>a.rank),ranks);assert.equal(enemies(r)[0].name,'Test Name');
 }
 assert.ok(new Set(Array.from({length:15},(_,i)=>enemies(generateEncounter(p,{...opts,seed:String(i),difficulty:'BOSS',count:1,estimate:false}))[0].name)).size>5);
});
test('layered context and family-specific skills and local simulation',()=>{
 const p=party(),a=generateEncounter(p,{...opts,biome:'JUNGLE',family:'ARTHROPOD',terrain:'DENSE_THICKET',condition:'CORRUPTED',time:'NIGHT',count:1});
 assert.equal(a.preview.terrain,'DENSE_THICKET');assert.ok(enemies(a)[0].abilities.some(b=>['Venom Fang','Rending Strike','Crushing Blow','Hamstring'].includes(b.name)));
 assert.equal(a.preview.probes.length,2);assert.ok(a.preview.probes.every(p=>p.actions<=96&&['VICTORY','DEFEAT','LIMIT'].includes(p.outcome)));
 const hard=generateEncounter(p,{...opts,difficulty:'HARD',count:1,estimate:false});assert.equal(enemies(hard)[0].roundActions,3);assert.ok(enemies(hard)[0].resolve);
});
test('solo opponent with Resolve cannot be permanently stun-locked and multiple slots replay',()=>{
 const c=getScenario('STATUS');c.actors=c.actors.filter(a=>['V','A1','A2','E2'].includes(a.id));const e=c.actors.find(a=>a.id==='E2');
 e.spd=7;e.hp=e.maxHP=500;e.resolve=true;e.roundActions=3;e.rank='NORMAL';
 const b=validateCustom(c,{mode:'FULL_PARTY',companionIds:[]}),journal=[];
 let denied=0,acted=0,resolveBlocked=0;
 for(let i=0;i<20&&!b.state().outcome;i++){
  const s=b.state(),a=s.next==='V'?s.nextAbilities.find(a=>a.id==='shield_bash'):s.next==='E2'?s.nextAbilities.find(a=>a.id==='attack'):null;
  const choice=a??s.nextAbilities.find(a=>a.id==='defend');
  const op={kind:'ACTION',source:'CHAT',round:s.round,actor:s.next,ability:choice.id,target:choice.targets[0]};
  const r=b.act(op);assert.ok(r.ok);journal.push(op);if(s.next==='E2')acted++;
  denied+=r.result.events.filter(e=>e.type==='SKIP'&&e.actor==='E2').length;
  resolveBlocked+=r.result.events.filter(e=>e.type==='BLOCKED'&&e.reason==='RESOLVE').length;
  assert.equal(r.state.turnSlots.length,r.state.order.length);
 }
 assert.ok(denied>0&&acted>0);
 const setup={scenario:'CUSTOM',mode:'FULL_PARTY',companionIds:[],report:'COMPACT',config:c};
 const rec=reviseSave(newSave('multi',setup),{journal});assert.deepEqual(replaySave(rec,'multi').battle.state(true),b.state(true));
});
test('Resolve blocks a repeat stun until a completed action and then expires',()=>{
 const c=getScenario('STATUS');c.actors=c.actors.filter(a=>['V','A1','E2'].includes(a.id));const e=c.actors.find(a=>a.id==='E2');e.spd=6;e.hp=e.maxHP=500;e.resolve=true;
 const b=validateCustom(c,{mode:'FULL_PARTY',companionIds:[]});
 const act=(actor,ability,target)=>{const s=b.state();assert.equal(s.next,actor);const r=b.act({round:s.round,actor,ability,target});assert.ok(r.ok);return r;};
 act('V','shield_bash','E2');const skipped=act('A1','defend','A1');assert.ok(skipped.result.events.some(e=>e.status==='RESOLVE'&&e.type==='APPLY'));
 const blocked=act('V','shield_bash','E2');assert.ok(blocked.result.events.some(e=>e.reason==='RESOLVE'&&e.type==='BLOCKED'));
 act('A1','defend','A1');const r=act('E2','attack','V');assert.ok(r.result.events.some(e=>e.status==='RESOLVE'&&e.type==='EXPIRE'));
 assert.ok(act('V','shield_bash','E2').result.events.some(e=>e.status==='STUN'&&e.type==='APPLY'));
});
