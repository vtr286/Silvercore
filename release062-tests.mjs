import test from 'node:test';
import assert from 'node:assert/strict';
import {generateEncounter} from './generator.js';
import {getScenario} from './scenarios.js';
import {compactRoster,contextLine,requestInstruction,originalRequest} from './gm-context.js';
const p=()=>getScenario('STATUS').actors.filter(a=>a.side==='ALLY');
const o={level:5,biome:'FOREST',difficulty:'NORMAL',count:1,seed:'curve-test',estimate:false,namedEnemies:[{name:'Test Treant',template:'treant'}]};
const e=(party,opts)=>generateEncounter(party,{...o,...opts}).config.actors.find(a=>a.side==='ENEMY');
const nums=a=>Object.fromEntries(['hp','maxHP','mp','maxMP','atk','matk','def','mdef','spd','grd'].map(k=>[k,a[k]]));
test('absolute level scaling increases HP and combat stats independently of party condition',()=>{
 const a=e(p(),{scaling:'LEVEL'}),b=e(p(),{scaling:'LEVEL',level:100});
 assert.ok(b.maxHP>a.maxHP*5);assert.ok(b.atk>a.atk*3);
 const stronger=p();for(const a of stronger){a.hp=a.maxHP*=10;a.atk*=10;a.matk*=10;a.def*=10;a.spd*=2;}
 assert.deepEqual(nums(e(stronger,{scaling:'LEVEL'})),nums(a));
 assert.ok(e(p(),{scaling:'LEVEL',curve:{hpGrowth:20}}).hp>a.hp);
 assert.ok(e(p(),{scaling:'LEVEL',curve:{baseScale:200}}).hp>a.hp);
});
test('fixed profiles ignore party, absolute level and seed for same species and rank; overrides win',()=>{
 const a=e(p(),{scaling:'FIXED'});const tired=p();tired[0].hp=1;tired[1].hp=0;
 const b=e(tired,{scaling:'FIXED',level:100,seed:'another'});
 assert.deepEqual(nums(a),nums(b));
 const c=e(p(),{scaling:'FIXED',namedEnemies:[{name:'Exact',template:'treant',overrides:{maxHP:999,atk:77}}]});
 assert.equal(c.hp,999);assert.equal(c.maxHP,999);assert.equal(c.atk,77);
 assert.throws(()=>e(p(),{scaling:'LEVEL',curve:{hpGrowth:-1}}),/curve/);
 assert.throws(()=>e(p(),{scaling:'OTHER'}),/scaling/);
});
test('compact roster preserves actual declared affinities and separates statuses',()=>{
 const a=getScenario('STATUS').actors.map(x=>({...x,susceptibilities:x.susceptibilities??{}})),c=contextLine(a,'DIALOGUE');
 assert.match(c,/E1 SLASH=RESIST/);assert.match(c,/E1 status BURN=RESISTANT/);assert.match(c,/E1 status STUN=IMMUNE/);assert.match(c,/E2 FIRE=WEAK/);assert.match(c,/E3 LIGHT=WEAK/);assert.match(c,/Unlisted affinities are NEUTRAL/);
 assert.doesNotMatch(contextLine(a,'NARRATION'),/FIRE=WEAK/);
 assert.equal(compactRoster(a).find(a=>a.id==='V').affinities,undefined);
 assert.match(requestInstruction('PROPOSAL'),/never change requested mechanics/);
});
test('revision restores exact sent text including additions after preparation and preserves line breaks',()=>{
 const head='(OOC — SilverCore PROPOSAL request test)';
 const sent=head+'\nInstructions.\nPlayer request: \nactual text\nsecond line';
 assert.equal(originalRequest(sent,head,'old'),'actual text\nsecond line');
 assert.equal(originalRequest(head+'\nPlayer request: text edited inline',head,'old'),'text edited inline');
 assert.equal(originalRequest('different',head,'fallback'),'fallback');
});
