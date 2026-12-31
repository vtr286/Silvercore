import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle,validateAbility} from './engine.js';
import {getScenario} from './scenarios.js';
import {builtInAbilities,verifyTemplate} from './abilities.js';
import {newSave,reviseSave,replaySave} from './persistence.js';
import {probeEncounter} from './balance.js';
const get=id=>builtInAbilities().find(a=>a.id===id);
const ctrl={mode:'FULL_PARTY',companionIds:[]};
function fixture(){
 const c=getScenario('STATUS');c.combatSeed='alpha2-test';
 for(const [i,a] of c.actors.entries()){a.hp=a.maxHP=200;a.mp=a.maxMP=100;a.spd=30-i;a.def=a.mdef=a.grd=0;a.atk=a.matk=a.wis=20;a.affinities={};a.susceptibilities={};}
 return c;
}
const a=(b,id,target)=>{const s=b.state();return b.act({round:s.round,actor:s.next,ability:id,target})};
const unit=(b,id)=>b.state(true).actors.find(x=>x.id===id);
const advanceTo=(b,id)=>{let n=0;while(b.state().next!==id){assert.ok(++n<20);assert.ok(a(b,'defend',b.state().next).ok);}};
const effect=(status,duration=2)=>({status,duration,condition:'ON_USE',...(['POISON','BURN','BLEED','REGEN','BARRIER'].includes(status)?{flat:4}:{})});
const status=(id,targetSide,effects,extra={})=>({id,name:id,kind:'STATUS',power:0,mpCost:0,proficiency:0,spell:false,range:'MAGIC',targetSide,effects,...extra});
test('SELECTED exact tokens, deduplicated targets, once cost and cooldown, stable order',()=>{
 const c=fixture(),v=c.actors[0];v.abilities=[get('chain_lightning')];const b=createBattle(c,ctrl);
 const menu=b.state().nextAbilities[0];assert.deepEqual(menu.targetGroups['E1,E3'],['E1','E3']);assert.equal(menu.targets.length,7);
 const before=b.state(true);for(const token of ['E3,E1','E1,E1','E1,V','ALL','E1,E2,E3,E4',null]){assert.equal(a(b,'chain_lightning',token).ok,false);assert.deepEqual(b.state(true),before);}
 const r=a(b,'chain_lightning','E1,E3');assert.ok(r.ok);assert.equal(r.result.mpAfter,92);assert.equal(r.result.cooldownReadyRound,3);
 assert.deepEqual(r.result.targetResults.map(t=>[t.target,t.effectiveDamage]),[['E1',15],['E3',15]]);assert.equal(r.result.effectiveDamage,30);assert.equal(unit(b,'E2').hp,200);assert.equal(b.state().actions,1);
});
test('ROW obeys protection, ALL magic reaches rear, no row ability in formation-free combat',()=>{
 const c=fixture();c.actors[0].abilities=[get('crescent_sweep'),get('frost_nova')];let b=createBattle(c,ctrl);
 const row=b.state().nextAbilities.find(x=>x.id==='crescent_sweep');assert.deepEqual(row.targets,['FRONT']);assert.deepEqual(row.targetGroups.FRONT,['E1','E2']);
 assert.deepEqual(b.state().nextAbilities.find(x=>x.id==='frost_nova').targetGroups.ALL,['E1','E2','E3']);
 const r=a(b,'crescent_sweep','FRONT');assert.deepEqual(r.result.targetResults.map(x=>x.target),['E1','E2']);assert.equal(unit(b,'E3').hp,200);
 c.formation=false;b=createBattle(c,ctrl);assert.ok(!b.state().nextAbilities.some(x=>x.id==='crescent_sweep'));assert.ok(b.state().nextAbilities.some(x=>x.id==='frost_nova'));
});
test('ALL multi-hit damage resolves per target, handles absorb, immunity, overkill and victory',()=>{
 const c=fixture(),v=c.actors[0];v.abilities=[{...get('frost_nova'),hits:2,effects:[]}];c.actors.find(x=>x.id==='E1').hp=1;c.actors.find(x=>x.id==='E2').affinities.ICE='IMMUNE';const e3=c.actors.find(x=>x.id==='E3');e3.affinities.ICE='ABSORB';e3.hp=160;
 let b=createBattle(c,ctrl),r=a(b,'frost_nova','ALL');assert.deepEqual(r.result.targetResults.map(t=>[t.target,t.hits.length,t.effectiveDamage,t.hpAfter]),[['E1',1,1,0],['E2',2,0,200],['E3',2,0,188]]);assert.equal(r.result.effectiveDamage,1);assert.ok(r.result.skipped.includes('E1'));
 for(const t of c.actors.filter(x=>x.side==='ENEMY')){t.hp=1;t.affinities={};}
 b=createBattle(c,ctrl);r=a(b,'frost_nova','ALL');assert.equal(r.state.outcome,'VICTORY');assert.equal(r.result.targetResults.length,3);assert.equal(r.result.mpAfter,91);
});
test('seeded per-target chance and source chance once; replay/reject stable; boundaries exact',()=>{
 const c=fixture();c.actors[0].abilities=[{...get('frost_nova'),effects:[{...effect('SLOW'),chance:50,condition:'ON_DAMAGE'},{...effect('BURN'),chance:0},{...effect('HASTE'),chance:100,recipient:'SOURCE'}]}];
 const b=createBattle(c,ctrl),before=b.state(true);assert.equal(a(b,'frost_nova','E1').ok,false);assert.deepEqual(b.state(true),before);
 const r=a(b,'frost_nova','ALL'),rolls=r.result.events.filter(x=>x.type==='ROLL');assert.equal(rolls.length,7);
 assert.equal(rolls.filter(x=>x.effect==='HASTE').length,1);assert.equal(rolls.filter(x=>x.effect==='BURN'&&x.success).length,0);assert.equal(rolls.find(x=>x.effect==='HASTE').success,true);
 assert.equal(new Set(rolls.filter(x=>x.effect==='SLOW').map(x=>x.roll)).size,3);
 const setup={scenario:'CUSTOM',mode:ctrl.mode,companionIds:[],report:'COMPACT',config:c};
 const save=reviseSave(newSave('key',setup),{journal:[{kind:'ACTION',source:'PANEL',round:1,actor:'V',ability:'frost_nova',target:'ALL'}]});
 const replay=replaySave(save,'key');assert.deepEqual(replay.entries[0].result.result,r.result);assert.deepEqual(replay.battle.state(true),b.state(true));
 const changed=structuredClone(c);changed.combatSeed='different';const other=a(createBattle(changed,ctrl),'frost_nova','ALL');assert.notDeepEqual(other.result.events.filter(x=>x.type==='ROLL').map(x=>x.roll),rolls.map(x=>x.roll));
});
test('nested requirements and conditional pre-cast power evaluated per target',()=>{
 const c=fixture();c.actors[0].hp=100;
 c.actors[0].abilities=[{...get('executioners_edge'),targetMode:'ALL',range:'MAGIC',requirements:{all:[{subject:'SOURCE',metric:'HP_PERCENT',op:'LTE',value:50},{any:[{subject:'TARGET',metric:'HP_PERCENT',op:'LT',value:25},{not:{subject:'TARGET',metric:'STATUS',status:'BURN'}}]}]}}];
 c.actors.find(x=>x.id==='E1').hp=49;c.actors.find(x=>x.id==='E2').hp=50;
 let b=createBattle(c,ctrl),r=a(b,'executioners_edge','ALL');assert.deepEqual(r.result.targetResults.map(t=>t.damage),[35,20,20]);assert.deepEqual(r.result.targetResults[0].powerFactors,[1.75]);assert.equal(r.result.targetResults[1].powerFactors,undefined);
 c.actors[0].hp=101;b=createBattle(c,ctrl);assert.equal(b.state().unavailableAbilities[0].reason,'REQUIREMENT');const prev=b.state(true);assert.ok(!a(b,'executioners_edge','ALL').ok);assert.deepEqual(b.state(true),prev);
});
test('effect condition pre-cast and actual damage required, source effect once even with two targets',()=>{
 const c=fixture();c.actors[0].abilities=[{...get('chain_lightning'),effects:[{operation:'RESTORE_HP',condition:'ON_DAMAGE',recipient:'SOURCE',flat:7,when:{subject:'TARGET',metric:'HP_PERCENT',op:'LT',value:100}},{...effect('SLOW'),condition:'ON_DAMAGE',when:{subject:'TARGET',metric:'HP_PERCENT',op:'LT',value:100}}]}];c.actors[0].hp=100;c.actors.find(x=>x.id==='E1').hp=190;c.actors.find(x=>x.id==='E2').hp=180;
 const b=createBattle(c,ctrl),r=a(b,'chain_lightning','E1,E2,E3');assert.equal(unit(b,'V').hp,107);assert.equal(r.result.events.filter(x=>x.type==='RESOURCE').length,1);assert.deepEqual(r.result.events.filter(x=>x.status==='SLOW').map(x=>x.actor),['E1','E2']);
});
test('status removal specific, negative and positive categories, ALL excludes internal Resolve',()=>{
 const c=fixture(),[v,m,h,e1]=c.actors;v.abilities=[status('buff','SELF',[effect('PROTECT'),effect('SHELL'),effect('BARRIER')])];m.abilities=[status('specific','ALLY',[{operation:'REMOVE_STATUS',condition:'ON_USE',statuses:['BURN']}])];h.abilities=[status('cleanse','ALLY',[{operation:'REMOVE_STATUS',condition:'ON_USE',category:'NEGATIVE'}])];e1.abilities=[status('hex','ENEMY',[effect('BURN'),effect('POISON'),effect('SLOW')])];e1.spd=50;
 const b=createBattle(c,ctrl);assert.ok(a(b,'hex','V').ok);assert.ok(a(b,'buff','V').ok);
 assert.ok(a(b,'specific','V').ok);assert.deepEqual(unit(b,'V').statuses.map(x=>x.status),['POISON','SLOW','PROTECT','SHELL','BARRIER']);
 assert.ok(a(b,'cleanse','V').ok);assert.deepEqual(unit(b,'V').statuses.map(x=>x.status),['PROTECT','SHELL','BARRIER']);
 // Positive removal from enemy, then full status removal on self.
 const d=fixture();d.actors[0].abilities=[get('nullification')];const enemy=d.actors[3];enemy.spd=50;enemy.abilities=[status('enemybuff','SELF',[effect('PROTECT'),effect('MIGHT'),effect('POISON')])];
 const x=createBattle(d,ctrl);assert.ok(a(x,'enemybuff','E1').ok);assert.ok(a(x,'nullification','E1').ok);assert.deepEqual(unit(x,'E1').statuses.map(e=>e.status),['POISON']);
 const z=fixture();z.actors[0].abilities=[status('strip','ENEMY',[{operation:'REMOVE_STATUS',category:'ALL',condition:'ON_USE'}])];z.actors[3].spd=50;z.actors[3].abilities=[status('buff','SELF',[effect('PROTECT'),effect('POISON')])];const y=createBattle(z,ctrl);assert.ok(a(y,'buff','E1').ok);assert.ok(a(y,'strip','E1').ok);assert.deepEqual(unit(y,'E1').statuses,[]);
 assert.throws(()=>verifyTemplate(status('bad','ENEMY',[{operation:'REMOVE_STATUS',statuses:['RESOLVE'],condition:'ON_USE'}])));
});
test('self heal, capped HP/MP restoration, actual MP drain and cost',()=>{
 const c=fixture();c.actors[0].hp=99;c.actors[0].mp=96;c.actors[0].abilities=[{...get('second_wind'),effects:[...get('second_wind').effects,{operation:'RESTORE_MP',flat:20,condition:'ON_USE'}]}];
 let b=createBattle(c,ctrl),r=a(b,'second_wind','V');assert.equal(unit(b,'V').hp,139);assert.equal(r.result.mpAfter,100);assert.equal(r.result.events.filter(e=>e.type==='RESOURCE').length,2);
 c.actors[0].mp=30;c.actors[0].abilities=[get('mana_siphon')];c.actors[3].mp=3;b=createBattle(c,ctrl);r=a(b,'mana_siphon','E1');assert.equal(r.result.mpAfter,31);assert.equal(unit(b,'E1').mp,0);assert.equal(r.result.events.find(e=>e.type==='RESOURCE').sourceAfter,31);
});
test('group healing, selected ally restrictions, no revival',()=>{
 const c=fixture();c.actors[0].abilities=[{...get('purifying_light'),targetMode:'ALL'}];c.actors[0].hp=190;c.actors[1].hp=120;c.actors[2].hp=0;
 const b=createBattle(c,ctrl),menu=b.state().nextAbilities[0];assert.deepEqual(menu.targetGroups.ALL,['V','A1']);
 const r=a(b,'purifying_light','ALL');assert.equal(r.result.effectiveHealing,25);assert.equal(unit(b,'A2').hp,0);assert.equal(r.result.mpAfter,94);
});
test('strict validation rejects malformed operations, conditions, chance, targeting and modifiers',()=>{
 const base=get('frost_nova');
 for(const patch of [{targetMode:'BAD'},{targetMode:'SELF'},{targetMode:'ROW',maxTargets:3},{requirements:{all:[]}},{requirements:{subject:'SOURCE',metric:'HP_PERCENT',op:'LIKE',value:2}},{requirements:{exec:'anything'}},{powerModifiers:[{when:{subject:'TARGET',metric:'HP_PERCENT',op:'LT',value:50},factor:4}]},{effects:[{...effect('SLOW'),chance:100.01}]},{effects:[{...effect('SLOW'),chance:.001}]},{effects:[{operation:'REMOVE_STATUS',category:'ALL',statuses:['BURN'],condition:'ON_USE'}]},{effects:[{operation:'RESTORE_MP',flat:4,stat:'WIS',coefficient:1,condition:'ON_USE'}]}])assert.throws(()=>validateAbility({...base,...patch}));
});
test('balance probes execute group actions and produce bounded estimates',()=>{
 const c=fixture();c.actors[0].abilities=[get('chain_lightning'),get('frost_nova')];const results=probeEncounter(c,30);assert.equal(results.length,2);assert.ok(results.every(x=>x.actions>0&&x.actions<=30));
});
