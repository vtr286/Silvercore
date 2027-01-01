import test from 'node:test';
import assert from 'node:assert/strict';
import {copyPartyCondition} from './encounter.js';
import {getScenario} from './scenarios.js';
import {makeSeed} from './generator.js';
test('party condition preserves downed allies and original loadouts, rejects mismatches',()=>{
 const cfg=getScenario('STATUS'),party=cfg.actors.filter(a=>a.side==='ALLY');
 const live=party.map((a,i)=>({id:a.id,hp:i===0?0:a.hp-1,mp:Math.max(0,a.mp-1)}));
 const copy=copyPartyCondition(cfg,live);
 assert.deepEqual(copy.map(({id,hp,mp})=>({id,hp,mp})),live);
 assert.deepEqual(copy.map(a=>a.abilities),party.map(a=>a.abilities));
 assert.ok(party[0].hp>0);assert.notEqual(copy[0].abilities,party[0].abilities);
 assert.throws(()=>copyPartyCondition(cfg,live.slice(1)),/match/);
 assert.throws(()=>copyPartyCondition(cfg,live.map(a=>({...a,hp:1000001}))),/Invalid/);
});
test('fresh seeds are distinct and valid persisted values',()=>{
 const seeds=Array.from({length:10},makeSeed);assert.equal(new Set(seeds).size,10);assert.ok(seeds.every(s=>typeof s==='string'&&s.length>0&&s.length<=80));
});
