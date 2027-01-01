import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDraft,draftFields,draftRequired} from './gm-drafts.js';
import {parseProposal,editProposal,commitProposal} from './proposals.js';
import {replaySave,newSave} from './persistence.js';
import {createBattle} from './engine.js';
import {getScenario} from './scenarios.js';
import {saveSetup,encounterSetups,deleteSetup} from './setups.js';
import {builtInAbilities,mergeAbilityDefinitions} from './abilities.js';
const ctrl={mode:'FULL_PARTY',companionIds:[]};
const fresh=()=>createBattle(getScenario('SMOKE'),ctrl);
const feint={type:'IMPROVISE',title:'Shield Feint',rationale:'Distract Raider',target:'E1',kind:'DAMAGE',powerPercent:50,mpCost:2,category:'PHYSICAL',form:'BLUNT',effects:[{operation:'APPLY_STATUS',status:'SLOW',duration:1,condition:'ON_DAMAGE',chance:50}]};
const parse=(a,b)=>parseProposal(JSON.stringify(buildDraft(a,b.state())),b);
test('integer percentage tool replaces decimal power and rejects ambiguous or invalid inputs',()=>{
 const b=fresh();assert.equal(draftFields.powerPercent.type,'integer');assert.ok(draftRequired.includes('powerPercent'));assert.equal(draftFields.power,undefined);
 const p=parse(feint,b);assert.equal(p.definition.power,.5);
 for(const powerPercent of [NaN,.5,301,-1,'50'])assert.throws(()=>parse({...feint,powerPercent},b));
 assert.throws(()=>parse({...feint,power:.5},b));
 const result=commitProposal(p,b);assert.equal(result.result.damage,5);assert.equal(result.result.mpAfter,10);assert.ok(result.result.events.some(e=>e.roll===63.88));
});
test('integer percentages also preserve potency and conditional power factors',()=>{
 const b=fresh(),p=parse({...feint,type:'ABILITY_DRAFT',powerPercent:80,effects:[{operation:'APPLY_STATUS',condition:'ON_DAMAGE',status:'BURN',duration:2,stat:'ATK',coefficientPercent:25}],powerModifiers:[{factorPercent:175,when:{subject:'SOURCE',metric:'HP_PERCENT',op:'LTE',value:30}}]},b);
 assert.equal(p.definition.power,.8);assert.equal(p.definition.effects[0].coefficient,.25);assert.equal(p.definition.powerModifiers[0].factor,1.75);
 assert.throws(()=>parse({...feint,effects:[{operation:'APPLY_STATUS',condition:'ON_DAMAGE',status:'BURN',duration:2,stat:'ATK',coefficientPercent:.25}]},b));
});
test('human edits are non-mutating and revalidate the original proposal and turn',()=>{
 const b=fresh(),p=parse({...feint,powerPercent:100},b),before=JSON.stringify(b.state(true));
 const next=editProposal(p,{...p,definition:{...p.definition,power:.5}},b);
 assert.equal(next.definition.power,.5);assert.equal(p.definition.power,1);assert.equal(JSON.stringify(b.state(true)),before);
 for(const patch of [{type:'ABILITY_DRAFT'},{actor:'E1'},{target:'A1'},{round:2},{definition:{...p.definition,power:4}},{definition:{...p.definition,mpCost:500}}])assert.throws(()=>editProposal(p,{...p,...patch},b));
 assert.equal(JSON.stringify(b.state(true)),before);
 const r=commitProposal(next,b);assert.equal(r.result.damage,5);assert.throws(()=>editProposal(p,next,b));
 const save=newSave('test',{scenario:'SMOKE',...ctrl,report:'COMPACT'});save.journal=[{kind:'PROPOSAL',source:'PANEL',round:1,actor:'V',proposal:next}];
 assert.deepEqual(replaySave(save,'test').battle.state().ledger,b.state().ledger);
});
test('Arcane Reversal with 80% power siphons real MP from a surviving caster',()=>{
 const c=getScenario('STATUS'),mage=c.actors.find(x=>x.id==='A1'),enemy=c.actors.find(x=>x.id==='E3');mage.spd=99;
 const b=createBattle(c,ctrl),p=parse({type:'ABILITY_DRAFT',title:'Arcane Reversal',rationale:'Siphon mana',kind:'DAMAGE',powerPercent:80,mpCost:3,category:'MAGICAL',element:'ARCANE',cooldown:2,effects:[{operation:'DRAIN_MP',condition:'ON_DAMAGE',recipient:'TARGET',flat:5}]},b);
 mage.abilities.push(p.definition);const live=createBattle(c,ctrl);
 const result=live.act({round:1,actor:'A1',ability:'arcane_reversal',target:'E3'});
 assert.ok(result.ok);assert.equal(result.result.damage,14);assert.equal(result.result.mpAfter,32);assert.equal(result.result.cooldownReadyRound,4);
 assert.equal(result.state.actors.find(x=>x.id===enemy.id).mp,15);assert.equal(result.state.actors.find(x=>x.id===enemy.id).hp,41);
});
test('encounter setup retains all starting mechanics and control without overwrite or shared references',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 const cfg=getScenario('STATUS');cfg.combatSeed='alpha6';cfg.actors[0].abilities.push(builtInAbilities()[0]);const control={mode:'HYBRID',companionIds:['A1']};
 saveSetup(storage,{name:'Forest test',config:cfg,control});cfg.actors[0].hp=1;control.companionIds.pop();
 const saved=encounterSetups(storage)[0];assert.equal(saved.config.actors[0].hp,85);assert.equal(saved.config.combatSeed,'alpha6');assert.equal(saved.config.actors[0].abilities.at(-1).id,'bracing_cut');assert.deepEqual(saved.control.companionIds,['A1']);
 assert.throws(()=>saveSetup(storage,saved));assert.throws(()=>saveSetup(storage,{...saved,config:{...saved.config,actors:[]}}));
 assert.deepEqual(encounterSetups(storage),[saved]);saveSetup(storage,{...saved,name:'Second'});deleteSetup(storage,'Forest test');assert.equal(encounterSetups(storage)[0].name,'Second');
});

test('merge library into draft preserves unsaved abilities and protects conflicting IDs',()=>{
 const [a,b]=builtInAbilities(),unsaved=[a],saved=[b];const result=mergeAbilityDefinitions(unsaved,saved);
 assert.deepEqual(result,[a,b]);assert.deepEqual(unsaved,[a]);assert.deepEqual(saved,[b]);assert.throws(()=>mergeAbilityDefinitions(unsaved,[{...a,power:2}]));
});
