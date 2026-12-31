import test from 'node:test';
import assert from 'node:assert/strict';
import {BESTIARY,speciesPool} from './bestiary.js';
import {contextPool,BIOMES} from './ecology.js';
import {generateEncounter} from './generator.js';
import {getScenario} from './scenarios.js';
import {readBestiary,writeBestiary,parseIdentities,parseBestiary,templateFromActor} from './identity.js';
import {validateCustom} from './encounter.js';
import {newSave,replaySave} from './persistence.js';
const party=getScenario('STATUS').actors.filter(a=>a.side==='ALLY');
const o={level:4,biome:'FOREST',difficulty:'NORMAL',seed:'identity',count:1,estimate:false};
const enemy=r=>r.config.actors.find(a=>a.side==='ENEMY');
test('75 original templates validate with distinct species and every individual move',()=>{
 assert.equal(BESTIARY.length,75);assert.equal(new Set(BESTIARY.map(s=>s.id)).size,75);
 for(const s of BESTIARY)for(const seed of ['a','b','c']){
  const r=generateEncounter(party,{...o,seed,biome:s.habitats[0],difficulty:'BOSS',namedEnemies:[{name:s.species,template:s.id}]});
  const a=enemy(r);assert.equal(a.identity.species,s.species);assert.equal(a.identity.family,s.family);assert.ok(a.abilities.some(b=>b.kind==='DAMAGE'&&b.mpCost===0));
  assert.ok(a.abilities.length>=3);validateCustom(r.config,{mode:'FULL_PARTY',companionIds:[]});
 }
});
test('native habitats and compatible mixed family associations on all biomes',()=>{
 for(const biome of BIOMES)for(const seed of ['a','b','c']){
  const r=generateEncounter(party,{...o,biome,seed,count:6});
  const p=r.preview.enemies.map(x=>BESTIARY.find(s=>s.id===x.template));
  assert.equal(new Set(p.map(x=>x.group)).size,1);
  if(biome!=='OTHER')assert.ok(p.every(x=>x.habitats.includes(biome)));
 }
});
test('named lorebook enemy retains identity, fixed level and exact explicit overrides',()=>{
 const spec={name:'Nemea of the Lost Orchard',species:'Crowned Root Horror',family:'PLANT',role:'guard',level:12,lore:'Guardian of the orchard.',overrides:{maxHP:333,maxMP:9,atk:44,roundActions:2,affinities:{FIRE:'IMMUNE'}}};
 const r=generateEncounter(party,{...o,namedEnemies:[spec],estimate:true});
 const a=enemy(r);assert.equal(a.name,spec.name);assert.equal(a.identity.species,spec.species);assert.equal(a.identity.level,12);assert.equal(a.identity.lore,spec.lore);assert.equal(a.maxHP,333);assert.equal(a.hp,333);assert.equal(a.mp,9);assert.equal(a.atk,44);assert.equal(a.roundActions,2);assert.equal(a.affinities.FIRE,'IMMUNE');assert.equal(r.preview.adjustment,'NONE');
 const setup={scenario:'CUSTOM',mode:'FULL_PARTY',companionIds:[],report:'COMPACT',config:r.config};
 const save=newSave('custom',setup);const replay=replaySave(save,'custom').battle.state(true);assert.deepEqual(replay.actors.find(x=>x.id===a.id).identity,a.identity);
 const b=enemy(generateEncounter(party,{...o,seed:'different',namedEnemies:[templateFromActor(a)]}));assert.deepEqual(b.abilities,a.abilities);assert.equal(b.maxHP,a.maxHP);
});
test('campaign bestiaries are isolated and can be exported/imported with validation',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 const t={name:'Unknown Beast',family:'BEAST',species:'An original creature',level:8,overrides:{maxHP:150}};
 writeBestiary(storage,'one',[t]);assert.deepEqual(readBestiary(storage,'one'),[t]);assert.deepEqual(readBestiary(storage,'two'),[]);
 writeBestiary(storage,'two',parseBestiary(JSON.stringify(readBestiary(storage,'one'))));assert.deepEqual(readBestiary(storage,'two'),[t]);
 assert.throws(()=>writeBestiary(storage,'one',[t,t]));assert.deepEqual(readBestiary(storage,'one'),[t]);
 assert.throws(()=>parseIdentities('[{"name":"bad","family":"BEAST","overrides":{"id":"V"}}]'));assert.throws(()=>generateEncounter(party,{...o,namedEnemies:[{name:'bad',family:'BEAST',overrides:{maxHP:-1}}]}));
});
test('seeded loadout variation with a stable species and lower level gating',()=>{
 const rs=Array.from({length:20},(_,i)=>enemy(generateEncounter(party,{...o,seed:String(i),namedEnemies:[{name:'Greywolf',template:'greywolf'}]})));
 assert.ok(new Set(rs.map(a=>a.abilities.map(b=>b.id).join(','))).size>1);assert.ok(new Set(rs.map(a=>a.spd)).size>1);
 assert.equal(enemy(generateEncounter(party,{...o,level:1,namedEnemies:[{name:'Greywolf',template:'greywolf'}]})).abilities.length,1);
});
test('simulation is warning-only: same config with/without estimate',()=>{
 const options={...o,difficulty:'BOSS',namedEnemies:[{name:'Great Wall',family:'CONSTRUCT',overrides:{maxHP:99999,atk:9999,matk:9999,roundActions:3}}]};
 const a=generateEncounter(party,options),b=generateEncounter(party,{...options,estimate:true});assert.deepEqual(a.config,b.config);assert.equal(b.preview.threat,'OVERWHELMING');assert.ok(b.preview.warnings.some(w=>w.includes('Both sampled strategies lost')));
});
