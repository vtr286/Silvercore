import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattle} from './engine.js';
import {getScenario} from './scenarios.js';
const action=(b,r,actor,ability,target)=>b.act({round:r,actor,ability,target});
const actor=(s,id)=>s.actors.find(x=>x.id===id);
const fixture=(id='SMOKE',edit=()=>{})=>{const c=getScenario(id);edit(c);return createBattle(c);};
const locked=(b,r,a,k,t,code)=>{const s=b.state(true);assert.equal(action(b,r,a,k,t).code,code);assert.deepEqual(b.state(true),s)};

test('SMOKE prior regression: defeat, passive guard, weakness, MP, round',()=>{
 const b=fixture();let x=action(b,1,'V','attack','E1');assert.equal(x.result.damage,15);assert.deepEqual(x.result.skipped,['E1']);
 x=action(b,1,'E2','attack','V');assert.equal(x.result.damage,8);
 x=action(b,1,'A1','firebolt','E2');assert.equal(x.result.damage,25);assert.equal(x.state.round,2);assert.equal(x.state.next,'V');assert.equal(actor(x.state,'V').hp,32);assert.equal(actor(x.state,'E2').hp,7);assert.equal(actor(x.state,'A1').mp,6);assert.deepEqual(x.state.order,['V','E2','A1']);
});
test('PARTY regression: correct stat owners and categories',()=>{
 const b=fixture('PARTY');let x=action(b,1,'E2','attack','V');assert.equal(x.result.damage,5);assert.equal(x.result.hpAfter,80);
 x=action(b,1,'E3','shadow_bolt','V');assert.equal(x.result.damage,21);assert.equal(x.result.hpAfter,59);
 x=action(b,1,'V','defend','V');assert.equal(x.state.next,'A1');
 x=action(b,1,'A1','firebolt','E2');assert.equal(x.result.damage,40);assert.equal(x.result.hpAfter,25);assert.equal(x.result.hits[0].defenseStat,4);
 x=action(b,1,'E1','attack','V');assert.equal(x.result.damage,0);assert.equal(x.result.hits[0].guard,9);
 x=action(b,1,'A2','mending_light','V');assert.equal(x.result.healing,24);assert.equal(x.result.hpAfter,83);assert.equal(x.state.round,2);assert.equal(x.state.next,'E2');
 x=action(b,2,'E2','attack','V');assert.equal(x.result.damage,0);x=action(b,2,'E3','shadow_bolt','V');assert.equal(x.result.damage,10);assert.equal(x.state.next,'V');assert.equal(actor(x.state,'V').defending,false);
});
test('invalid actions are atomic',()=>{
 const b=fixture();locked(b,1,'E2','attack','V','OUT_OF_TURN');locked(b,2,'V','attack','E2','STALE_ROUND');locked(b,1,'V','firebolt','E2','UNKNOWN_ABILITY');locked(b,1,'V','attack','A1','ILLEGAL_TARGET');locked(b,1,'V','defend','E2','ILLEGAL_TARGET');
 action(b,1,'V','attack','E2');locked(b,1,'V','attack','E2','ALREADY_ACTED');
});
test('invalid MP costs never consume turn or HP',()=>{
 const b=fixture('SMOKE',c=>{actor(c,'A1').spd=99;actor(c,'A1').mp=3});
 locked(b,1,'A1','firebolt','E2','INSUFFICIENT_MP');
});
test('advanced two-hit regression: exact affinity precedence and per-hit rounding',()=>{
 const b=fixture('SMOKE',c=>{
  c.opening='PREEMPTIVE';const v=actor(c,'V'),e=actor(c,'E2');v.atk=36;v.abilities=[{...v.abilities[0],id:'flame_strike',power:1.2,element:'FIRE',proficiency:76,hits:2,mpCost:5}];v.mp=24;v.maxMP=24;
  Object.assign(e,{hp:100,maxHP:100,def:10,grd:8,guardProficiency:50,defending:true,affinities:{FIRE:'RESIST',SLASH:'VERY_WEAK'}});
 });
 const x=action(b,1,'V','flame_strike','E2');
 assert.equal(x.result.damage,18);assert.equal(x.result.hpAfter,82);assert.equal(x.result.mpAfter,19);assert.deepEqual(x.result.hits.map(y=>[y.raw,y.net,y.modified,y.afterDefend,y.guard,y.damage]),[[43,33,35,17,8,9],[43,33,35,17,8,9]]);
});
test('absorption heals to max without guard/defend, cost once',()=>{
 const b=fixture('SMOKE',c=>{const v=actor(c,'V'),e=actor(c,'E2');v.abilities[0].element='FIRE';v.abilities[0].mpCost=3;Object.assign(e,{hp:30,maxHP:32,grd:100,defending:true,affinities:{FIRE:'ABSORB'}});});
 const x=action(b,1,'V','attack','E2');assert.equal(x.result.damage,0);assert.equal(x.result.hpAfter,32);assert.equal(x.result.hits[0].effectiveHealing,2);assert.equal(x.result.mpAfter,9);
});
test('immunity and zero damage clamp',()=>{
 const b=fixture('SMOKE',c=>{actor(c,'E2').affinities.SLASH='IMMUNE';actor(c,'E2').grd=100;});
 assert.equal(action(b,1,'V','attack','E2').result.damage,0);
});
test('healing caps at maximum, not starting current HP, exact rounding',()=>{
 const b=fixture('PARTY',c=>{const h=actor(c,'A2');h.spd=100;h.wis=23;h.healBonus=2;h.abilities[0].power=1.25;h.abilities[0].proficiency=50;actor(c,'V').hp=100;});
 const x=action(b,1,'A2','mending_light','V');assert.equal(x.result.healing,33);assert.equal(x.result.effectiveHealing,10);assert.equal(x.result.hpAfter,110);assert.equal(x.result.mpAfter,20);
});
test('ordinary healing does not revive',()=>{
 const b=fixture('PARTY',c=>{actor(c,'A2').spd=100;actor(c,'V').hp=0;});
 locked(b,1,'A2','mending_light','V','ILLEGAL_TARGET');
});
test('formation blocks melee rear until front defeated, but magic reaches rear',()=>{
 const b=fixture('PARTY',c=>{actor(c,'V').spd=100;actor(c,'A1').spd=99;});
 locked(b,1,'V','attack','E3','PROTECTED_REAR');
 action(b,1,'V','defend','V');assert.equal(action(b,1,'A1','firebolt','E3').result.damage,26);
 const e=fixture('PARTY',c=>{actor(c,'V').spd=100;actor(c,'E1').hp=0;actor(c,'E2').hp=0;});
 assert.equal(action(e,1,'V','attack','E3').ok,true);
});
test('row movement consumes a turn',()=>{
 const b=fixture('PARTY',c=>actor(c,'V').spd=100);
 locked(b,1,'V','reposition','FRONT','ILLEGAL_TARGET');const x=action(b,1,'V','reposition','BACK');assert.equal(actor(x.state,'V').row,'BACK');assert.equal(x.state.actions,1);assert.notEqual(x.state.next,'V');
});
test('five openings: queue order, first-round-only effects and tie order',()=>{
 const o={STANDARD:['E2','E3','V','A1','E1','A2'],PREEMPTIVE:['V','A1','A2','E2','E3','E1'],AMBUSHED:['E2','E3','E1','V','A1','A2'],FLANKING:['E2','E3','V','A1','E1','A2'],ENCIRCLED:['E2','E3','V','A1','E1','A2']};
 for(const [opening,expected] of Object.entries(o)){
  const b=fixture('PARTY',c=>c.opening=opening);assert.deepEqual(b.state().pending,expected);
  for(const id of expected) assert.equal(action(b,1,id,'defend',id).ok,true);
  assert.deepEqual(b.state().pending,o.STANDARD);assert.equal(b.state().openingActive,false);
 }
 const b=fixture('PARTY',c=>{actor(c,'E2').spd=12;actor(c,'E2').per=5;actor(c,'V').spd=12;actor(c,'V').per=5;});
 assert.deepEqual(b.state().order.slice(0,3),['E3','V','E2']);
 const t=fixture('PARTY',c=>{actor(c,'E2').spd=12;actor(c,'E2').per=6;actor(c,'V').spd=12;actor(c,'V').per=5;});
 assert.deepEqual(t.state().order.slice(0,3),['E3','E2','V']);
});
test('flanking and encircled bypass only correct side in round 1',()=>{
 const b=fixture('PARTY',c=>{c.opening='FLANKING';actor(c,'V').spd=100});
 assert.equal(action(b,1,'V','attack','E3').ok,true);
 const e=fixture('PARTY',c=>c.opening='ENCIRCLED');assert.equal(action(e,1,'E2','attack','A1').ok,true);
 const n=fixture('PARTY',c=>c.opening='FLANKING');locked(n,1,'E2','attack','A1','PROTECTED_REAR');
});
test('victory stops subsequent actions; downed player does not end battle while ally alive',()=>{
 const b=fixture('SMOKE',c=>{actor(c,'E1').hp=0;actor(c,'E2').hp=1;});
 assert.equal(action(b,1,'V','attack','E2').state.outcome,'VICTORY');locked(b,1,'V','attack','E2','BATTLE_OVER');
 const t=fixture('PARTY',c=>actor(c,'V').hp=1);
 const x=action(t,1,'E2','attack','V');assert.equal(x.state.playerDown,true);assert.equal(x.state.outcome,null);assert.deepEqual(x.result.skipped,['V']);
});
test('strict config and immutable external state',()=>{
 assert.throws(()=>fixture('SMOKE',c=>delete actor(c,'V').grd));
 assert.throws(()=>fixture('SMOKE',c=>actor(c,'V').abilities[0].status='STUN'));
 const b=fixture();const s=b.state(true);s.actors[0].hp=0;s.nextAbilities[0].power=20;
 assert.equal(actor(b.state(true),'V').hp,40);assert.equal(b.state().nextAbilities[0].power,1);
});
test('mocked adapter, actual tool names, isolated chats and read-only state',async()=>{
 const tools=new Map(),ctx={chatId:'one',characterId:0,characters:[{avatar:'test.png'}],chat:[{is_user:true,mes:'Start sandbox',send_date:'1'}],registerFunctionTool:t=>tools.set(t.name,t)};
 globalThis.SillyTavern={getContext:()=>ctx};await import('./index.js');
 const call=async(n,a)=>JSON.parse(await tools.get(n).action(a));
 const rawParty=JSON.stringify(getScenario('STATUS').actors.filter(a=>a.side==='ALLY'));
 const generated=await call('SilverCoreGenerate',{partyJson:rawParty,level:4,biome:'FOREST',difficulty:'NORMAL',seed:'test'});
 assert.equal(generated.ok,true);assert.equal(generated.preview.seed,'test');assert.equal((await call('SilverCoreState',{})).code,'NO_SANDBOX');
 assert.equal((await call('SilverCoreGenerate',{partyJson:'[]',level:4,biome:'FOREST',difficulty:'NORMAL'})).code,'INVALID_GENERATION_INPUT');
 assert.equal(tools.size,8);assert.equal((await call('SilverCoreStart',{confirmation:'bad'})).code,'CONFIRMATION_REQUIRED');
 assert.equal((await call('SilverCoreStart',{confirmation:'SILVERCORE_SANDBOX',scenario:'SMOKE'})).ok,true);
 assert.equal((await call('SilverCoreAct',{round:1,actor:'V',ability:'attack',target:'E1'})).code,'PLAYER_INPUT_REQUIRED');
 ctx.chat.push({is_user:true,mes:'Attack Raider',send_date:'2'});
 const result=await call('SilverCoreAct',{round:1,actor:'V',ability:'attack',target:'E1'});
 assert.equal(result.ok,true);assert.equal('actors' in result.state,false);assert.equal('lastAction' in result.state,false);
 assert.equal((await call('SilverCoreAct',{round:1,actor:'V',ability:'attack',target:'E2'})).code,'ALREADY_ACTED');
 assert.equal((await call('SilverCoreState',{})).state.actions,1);
 assert.equal((await call('SilverCoreAct',{round:1,actor:'E2',ability:'attack',target:'V'})).ok,true);
 assert.equal((await call('SilverCoreAct',{round:1,actor:'A1',ability:'firebolt',target:'E2'})).ok,true);
 assert.equal((await call('SilverCoreAct',{round:2,actor:'V',ability:'attack',target:'E2'})).code,'PLAYER_INPUT_REQUIRED');
 assert.equal((await call('SilverCoreState',{details:true})).state.actors.length,4);
 ctx.chatId='two';assert.equal(tools.get('SilverCoreAct').shouldRegister(),false);
 assert.equal((await call('SilverCoreState',{})).code,'NO_SANDBOX');
 assert.equal((await call('SilverCoreStart',{confirmation:'SILVERCORE_SANDBOX',scenario:'PARTY'})).ok,true);
 ctx.chat.push({is_user:true,mes:'Continue until my turn',send_date:'party-2'});
 assert.equal((await call('SilverCoreAct',{round:1,actor:'E2',ability:'attack',target:'V'})).ok,true);
 assert.equal((await call('SilverCoreAct',{round:1,actor:'E3',ability:'shadow_bolt',target:'V'})).ok,true);
 assert.equal((await call('SilverCoreAct',{round:1,actor:'V',ability:'defend',target:'V'})).code,'PLAYER_INPUT_REQUIRED');
 ctx.chat.push({is_user:true,mes:'Defend',send_date:'party-3'});
 assert.equal((await call('SilverCoreAct',{round:1,actor:'V',ability:'defend',target:'V'})).ok,true);
 ctx.chatId='one';assert.equal((await call('SilverCoreState',{})).state.next,'V');
 ctx.chat.push({is_user:true,mes:'Finish Beast',send_date:'3'});
 assert.equal((await call('SilverCoreAct',{round:2,actor:'V',ability:'attack',target:'E2'})).state.outcome,'VICTORY');
 ctx.chatId='full';ctx.chat=[{is_user:true,mes:'Start full party',send_date:'f1'}];
 assert.equal((await call('SilverCoreStart',{confirmation:'SILVERCORE_SANDBOX',scenario:'PARTY',controlMode:'HYBRID',companionIds:['E1']})).code,'INVALID_CONTROL');
 const full=await call('SilverCoreStart',{confirmation:'SILVERCORE_SANDBOX',scenario:'PARTY',controlMode:'FULL_PARTY'});
 assert.deepEqual(full.state.controlledIds,['V','A1','A2']);
 ctx.chat.push({is_user:true,mes:'Continue to my turn',send_date:'f2'});
 assert.equal((await call('SilverCoreAct',{round:1,actor:'E2',ability:'attack',target:'V'})).ok,true);
 assert.equal((await call('SilverCoreAct',{round:1,actor:'E3',ability:'shadow_bolt',target:'V'})).state.next,'V');
 assert.equal((await call('SilverCoreAct',{round:1,actor:'V',ability:'defend',target:'V'})).code,'PLAYER_INPUT_REQUIRED');
 ctx.chat.push({is_user:true,mes:'V defends',send_date:'f3'});
 const v=await call('SilverCoreAct',{round:1,actor:'V',ability:'defend',target:'V'});
 assert.equal(v.state.next,'A1');assert.equal(v.state.nextController,'PLAYER');
 assert.equal((await call('SilverCoreAct',{round:1,actor:'A1',ability:'firebolt',target:'E2'})).code,'PLAYER_INPUT_REQUIRED');
 assert.equal(tools.get('SilverCoreDelegate').shouldRegister(),true);
 assert.equal((await call('SilverCoreDelegate',{round:1,actor:'A1',confirmation:'DELEGATE_TURN'})).code,'PLAYER_INPUT_REQUIRED');
 ctx.chat.push({is_user:true,mes:'Let the mage decide this turn',send_date:'f4'});
 const d=await call('SilverCoreDelegate',{round:1,actor:'A1',confirmation:'DELEGATE_TURN'});assert.equal(d.ok,true);assert.equal(d.state.nextController,'GM');assert.equal(d.state.actions,3);
 assert.equal((await call('SilverCoreAct',{round:1,actor:'A1',ability:'firebolt',target:'E2'})).ok,true);
 const sentinel=await call('SilverCoreAct',{round:1,actor:'E1',ability:'attack',target:'V'});assert.equal(sentinel.state.next,'A2');assert.equal(sentinel.state.nextController,'PLAYER');
 assert.equal((await call('SilverCoreAct',{round:1,actor:'A2',ability:'mending_light',target:'V'})).code,'PLAYER_INPUT_REQUIRED');
 ctx.chat.push({is_user:true,mes:'Healer heals V',send_date:'f5'});
 assert.equal((await call('SilverCoreAct',{round:1,actor:'A2',ability:'mending_light',target:'V'})).state.round,2);
 assert.equal((await call('SilverCoreState',{details:true})).state.actors.find(x=>x.id==='A1').controller,'PLAYER');
 ctx.chatId='status';ctx.chat=[{is_user:true,mes:'Start STATUS',send_date:'s1'}];
 const start=await call('SilverCoreStart',{confirmation:'SILVERCORE_SANDBOX',scenario:'STATUS',controlMode:'FULL_PARTY'});
 assert.equal(start.state.version,'0.6.0-alpha.5');assert.ok(start.intel.some(x=>x.includes('STUN')));
 assert.equal(start.state.nextAbilities.find(x=>x.id==='venom_bite').effects[0].status,'POISON');
 ctx.chat.push({is_user:true,mes:'Continue',send_date:'s2'});
 const poison=await call('SilverCoreAct',{round:1,actor:'E2',ability:'venom_bite',target:'V'});
 assert.equal(poison.result.damage,5);assert.equal('hits' in poison.result,false);
 assert.ok(poison.result.events.some(x=>x.includes('POISON potency 4')));
 assert.equal('actors' in poison.state,false);
 const detail=await call('SilverCoreState',{report:'DETAILED'});
 assert.equal(detail.state.lastAction.hits[0].raw,22);
 assert.equal('actors' in detail.state,false);
 const debug=await call('SilverCoreState',{report:'DEBUG'});
 assert.equal(debug.state.actors.find(x=>x.id==='V').statuses[0].potency,4);
 assert.equal(debug.state.actions,1);
 assert.equal((await call('SilverCoreAct',{round:1,actor:'E3',ability:'shadow_bolt',target:'V',report:'DEBUG'})).result.hits[0].damage,21);
 assert.equal((await call('SilverCoreAct',{round:1,actor:'V',ability:'shield_bash',target:'E2'})).code,'PLAYER_INPUT_REQUIRED');
 ctx.chat.push({is_user:true,mes:'Shield bash Scout',send_date:'s3'});
 assert.equal((await call('SilverCoreAct',{round:1,actor:'V',ability:'shield_bash',target:'E2'})).state.next,'A1');
 ctx.chat.push({is_user:true,mes:'Firebolt Scout',send_date:'s4'});
 await call('SilverCoreAct',{round:1,actor:'A1',ability:'firebolt',target:'E2'});
 await call('SilverCoreAct',{round:1,actor:'E1',ability:'attack',target:'V'});
 ctx.chat.push({is_user:true,mes:'Renew V',send_date:'s5'});
 const renew=await call('SilverCoreAct',{round:1,actor:'A2',ability:'renew',target:'V'});
 assert.equal(renew.state.next,'E3');assert.ok(renew.result.events.some(x=>x.includes('R2 E2 SKIP STUN')));
 assert.equal(renew.state.actions,6);


});

test('legal menu includes only affordable abilities and valid targets',()=>{
 const b=fixture('PARTY',c=>{actor(c,'A2').spd=100;actor(c,'A2').mp=0});
 const s=b.state();assert.deepEqual(s.nextAbilities.map(a=>a.id),['defend','reposition']);assert.deepEqual(s.nextAbilities[0].targets,['A2']);assert.deepEqual(s.nextAbilities[1].targets,['FRONT']);
 assert.deepEqual(s.unavailableAbilities,[{id:'mending_light',reason:'INSUFFICIENT_MP'},{id:'radiant_bolt',reason:'INSUFFICIENT_MP'}]);
 locked(b,1,'A2','mending_light','V','INSUFFICIENT_MP');
 assert.equal(action(b,1,'A2','defend','A2').ok,true);
});
test('menu excludes protected targets and permits exposed back row',()=>{
 const b=fixture('PARTY',c=>actor(c,'V').spd=100);
 assert.deepEqual(b.state().nextAbilities.find(a=>a.id==='attack').targets,['E1','E2']);
 const e=fixture('PARTY',c=>{actor(c,'V').spd=100;actor(c,'E1').hp=0;actor(c,'E2').hp=0});
 assert.deepEqual(e.state().nextAbilities.find(a=>a.id==='attack').targets,['E3']);
});
test('cleanup clears defending on both sides at battle end',()=>{
 const b=fixture('SMOKE',c=>{actor(c,'E1').hp=0;actor(c,'E2').hp=1;actor(c,'E2').defending=true;actor(c,'A1').defending=true;});
 const s=action(b,1,'V','attack','E2').state;assert.equal(s.outcome,'VICTORY');assert.ok(s.actors.every(a=>!a.defending));assert.deepEqual(s.nextAbilities,[]);
});

test('three control modes preserve roster, initiative, enemy control and damage',()=>{
 const config=getScenario('PARTY');
 const examples=[['SOLO',[],['V']],['FULL_PARTY',[],['V','A1','A2']],['HYBRID',['A2'],['V','A2']]];
 for(const [mode,companionIds,expected] of examples){
  const b=createBattle(config,{mode,companionIds});
  const s=b.state(true);assert.deepEqual(s.controlledIds,expected);
  assert.deepEqual(s.order,['E2','E3','V','A1','E1','A2']);
  assert.ok(s.actors.filter(a=>a.side==='ENEMY').every(a=>a.controller==='GM'));
  assert.equal(action(b,1,'E2','attack','V').result.damage,5);
  assert.equal(action(b,1,'E3','shadow_bolt','V').result.damage,21);
  const x=action(b,1,'V','defend','V');
  assert.equal(x.state.nextController,mode==='FULL_PARTY'?'PLAYER':'GM');
  assert.equal(action(b,1,'A1','firebolt','E2').result.damage,40);
  assert.equal(action(b,1,'E1','attack','V').state.nextController,mode==='SOLO'?'GM':'PLAYER');
  assert.equal(action(b,1,'A2','mending_light','V').result.hpAfter,83);
 }
});
test('invalid control selections fail without changing fixture',()=>{
 const c=getScenario('PARTY'),before=structuredClone(c);
 for(const control of [{mode:'HYBRID',companionIds:['E1']},{mode:'HYBRID',companionIds:['V']},{mode:'HYBRID',companionIds:[]},{mode:'HYBRID',companionIds:['A1','A1']},{mode:'SOLO',companionIds:['A1']},{mode:'FULL_PARTY',companionIds:['A2']},{mode:'BAD'},{mode:null},{mode:'HYBRID',companionIds:null}]){
  assert.throws(()=>createBattle(c,control));
  assert.deepEqual(c,before);
 }
});
test('one-turn delegation is temporary and never advances the queue itself',()=>{
 const c=getScenario('PARTY'),b=createBattle(c,{mode:'FULL_PARTY'});
 assert.equal(b.delegate({round:1,actor:'E2'}).code,'NOT_PLAYER_CONTROLLED');
 action(b,1,'E2','attack','V');action(b,1,'E3','shadow_bolt','V');
 assert.equal(b.delegate({round:1,actor:'V'}).code,'PRIMARY_CONTROL_REQUIRED');
 assert.equal(b.delegate({round:1,actor:'A1'}).code,'OUT_OF_TURN');
 action(b,1,'V','defend','V');const before=b.state();
 const d=b.delegate({round:1,actor:'A1'});assert.equal(d.ok,true);assert.equal(d.state.next,'A1');assert.equal(d.state.nextController,'GM');assert.equal(d.state.actions,before.actions);assert.deepEqual(d.state.pending,before.pending);
 assert.equal(b.delegate({round:1,actor:'A1'}).code,'NOT_PLAYER_CONTROLLED');
 const x=action(b,1,'A1','firebolt','E2');assert.equal(x.state.delegatedActor,null);assert.equal(actor(x.state,'A1').controller,'PLAYER');
});
test('downed primary does not prevent other controlled companions from acting',()=>{
 const c=getScenario('PARTY');actor(c,'V').hp=1;
 const b=createBattle(c,{mode:'FULL_PARTY'});
 const x=action(b,1,'E2','attack','V');assert.equal(x.state.playerDown,true);assert.deepEqual(x.state.controlledAlive,['A1','A2']);
 const y=action(b,1,'E3','shadow_bolt','A1');assert.equal(y.state.next,'A1');assert.equal(y.state.nextController,'PLAYER');
});

const effect=(status,duration,extra={})=>({status,duration,condition:'ON_USE',...extra});
const statusSkill=(id,targetSide,effects,spell=false)=>({id,name:id,kind:'STATUS',power:0,mpCost:0,proficiency:0,range:'MAGIC',targetSide,effects,spell});
const active=(b,id,k)=>actor(b.state(),id).statuses.find(e=>e.status===k);
const defendRemaining=(b,r)=>{while(b.state().round===r&&b.state().next){const id=b.state().next;assert.equal(action(b,r,id,'defend',id).ok,true);}};
const simpleStatus=(edit)=>fixture('SMOKE',c=>{
 const v=actor(c,'V'),e=actor(c,'E2');Object.assign(v,{hp:80,maxHP:100,atk:80,matk:80,wis:40});
 Object.assign(e,{hp:200,maxHP:200,atk:0,def:0,mdef:0,grd:0});actor(c,'E1').hp=0;edit(c,v,e);
});

test('STATUS actual 3v3: poison, stun skip, regen and ordering',()=>{
 const b=fixture('STATUS');
 const bite=action(b,1,'E2','venom_bite','V');assert.equal(bite.result.damage,5);assert.equal(active(b,'V','POISON').potency,4);
 action(b,1,'E3','shadow_bolt','V');
 const bash=action(b,1,'V','shield_bash','E2');assert.equal(bash.result.damage,15);assert.equal(active(b,'E2','STUN').remaining,1);
 action(b,1,'A1','firebolt','E2');action(b,1,'E1','attack','V');
 const renew=action(b,1,'A2','renew','V');
 assert.equal(renew.state.round,2);assert.equal(renew.state.next,'E3');
 assert.equal(actor(renew.state,'V').hp,48); // 85 -5 -21 -13 -4 +6
 assert.equal(actor(renew.state,'E2').hp,10);
 assert.deepEqual(renew.result.events.filter(e=>e.type==='SKIP').map(e=>[e.round,e.actor]),[[2,'E2']]);
 assert.equal(active(b,'E2','STUN'),undefined);
 assert.equal(active(b,'V','POISON').remaining,1);
 assert.equal(active(b,'V','REGEN').remaining,2);
 assert.equal(renew.state.actions,6);
});
test('periodic potency snapshot, resistance, immunity and expiration',()=>{
 const b=simpleStatus((c,v,e)=>{
   v.abilities.push(statusSkill('poison','ENEMY',[effect('POISON',3,{stat:'MATK',coefficient:.3})]),statusSkill('empower','SELF',[effect('EMPOWER',2)]));
   e.susceptibilities={POISON:'RESISTANT'};actor(c,'A1').abilities.push(statusSkill('regen','ALLY',[effect('REGEN',3,{flat:10})]));
 });
 action(b,1,'V','poison','E2');assert.equal(active(b,'E2','POISON').potency,12);
 action(b,1,'E2','defend','E2');action(b,1,'A1','regen','V');
 assert.equal(actor(b.state(),'E2').hp,188);assert.equal(actor(b.state(),'V').hp,90);
 action(b,2,'V','empower','V');defendRemaining(b,2);
 assert.equal(actor(b.state(),'E2').hp,176);assert.equal(actor(b.state(),'V').hp,100);
 defendRemaining(b,3);assert.equal(actor(b.state(),'E2').hp,164);assert.equal(active(b,'E2','POISON'),undefined);
 defendRemaining(b,4);assert.equal(actor(b.state(),'E2').hp,164);
 const imm=simpleStatus((c,v,e)=>{v.abilities.push(statusSkill('poison','ENEMY',[effect('POISON',3,{flat:24})]));e.susceptibilities={POISON:'IMMUNE'};});
 const x=action(imm,1,'V','poison','E2');assert.equal(active(imm,'E2','POISON'),undefined);assert.equal(x.result.events[0].reason,'IMMUNE');
});
test('duplicate status keeps strongest snapshot and longest duration, never adds potency',()=>{
 const b=simpleStatus((c,v,e)=>v.abilities.push(statusSkill('strong','ENEMY',[effect('BURN',3,{flat:20})]),statusSkill('weak','ENEMY',[effect('BURN',4,{flat:10})])));
 action(b,1,'V','strong','E2');defendRemaining(b,1);
 action(b,2,'V','weak','E2');assert.equal(active(b,'E2','BURN').potency,20);assert.equal(active(b,'E2','BURN').remaining,4);
 assert.equal(actor(b.state(),'E2').statuses.length,1);defendRemaining(b,2);assert.equal(actor(b.state(),'E2').hp,160);
});
test('round effects last through first full subsequent round and alter next speed sort',()=>{
 const b=simpleStatus((c,v,e)=>{
   v.spd=20;e.spd=18;actor(c,'A1').spd=16;
   v.abilities.push(statusSkill('slow','ENEMY',[effect('SLOW',1)]));e.susceptibilities={SLOW:'RESISTANT'};
 });
 action(b,1,'V','slow','E2');assert.equal(actor(b.state(true),'E2').effectiveStats.spd,15);
 assert.deepEqual(b.state().order,['V','E2','A1']);
 defendRemaining(b,1);assert.deepEqual(b.state().order,['V','A1','E2']);assert.ok(active(b,'E2','SLOW'));
 defendRemaining(b,2);assert.deepEqual(b.state().order,['V','E2','A1']);assert.equal(active(b,'E2','SLOW'),undefined);
});
test('stun does not retroactively consume a completed slot; immune and unsupported resistance',()=>{
 const b=simpleStatus((c,v,e)=>{e.spd=99;v.abilities.push(statusSkill('stun','ENEMY',[effect('STUN',1)]));});
 action(b,1,'E2','defend','E2');action(b,1,'V','stun','E2');
 const x=action(b,1,'A1','defend','A1');
 assert.equal(x.state.next,'V');assert.equal(x.result.events.find(e=>e.type==='SKIP').round,2);assert.equal(x.state.actions,3);
 const immune=simpleStatus((c,v,e)=>{v.abilities.push(statusSkill('stun','ENEMY',[effect('STUN',1)]));e.susceptibilities={STUN:'IMMUNE'}});
 assert.equal(action(immune,1,'V','stun','E2').result.events[0].reason,'IMMUNE');assert.equal(immune.state().next,'E2');
 const resistant=simpleStatus((c,v,e)=>{v.abilities.push(statusSkill('stun','ENEMY',[effect('STUN',1)]));e.susceptibilities={STUN:'RESISTANT'}});
 locked(resistant,1,'V','stun','E2','UNDEFINED_RESISTANCE');
});
test('sleep wakes only on HP damage; freeze explicit thaw',()=>{
 for(const id of ['SLEEP','FREEZE']){
  const b=simpleStatus((c,v,e)=>{
   actor(c,'A1').spd=12;e.spd=10;v.abilities.push(statusSkill('disable','ENEMY',[effect(id,2)]));
   if(id==='FREEZE')actor(c,'A1').abilities[0].thaw=true;
  });
  action(b,1,'V','disable','E2');assert.ok(active(b,'E2',id));
  const x=action(b,1,'A1','firebolt','E2');assert.equal(active(b,'E2',id),undefined);assert.equal(x.state.next,'E2');
 }
});
test('silence filters spell menu and keeps no-cost defend',()=>{
 const b=simpleStatus((c,v,e)=>{v.abilities.push(statusSkill('silence','ENEMY',[effect('SILENCE',1)]));e.abilities[0].spell=true;});
 action(b,1,'V','silence','E2');assert.deepEqual(b.state().nextAbilities.map(x=>x.id),['defend']);
 locked(b,1,'E2','attack','V','SILENCED');assert.ok(action(b,1,'E2','defend','E2').ok);
});
test('ward blocks named poison, not other effects',()=>{
 const b=simpleStatus((c,v,e)=>{
   v.abilities.push(statusSkill('ward','SELF',[effect('WARD',2,{blocks:'POISON'})]));
   e.abilities.push(statusSkill('curse','ENEMY',[effect('POISON',2,{flat:12}),effect('BURN',2,{flat:5})]));
 });
 action(b,1,'V','ward','V');const x=action(b,1,'E2','curse','V');
 assert.equal(x.result.events[0].reason,'WARD');assert.equal(active(b,'V','POISON'),undefined);assert.ok(active(b,'V','BURN'));
});
test('barrier consumed individually after guard and defend; no negative damage',()=>{
 const b=simpleStatus((c,v,e)=>{
  v.def=6;v.grd=8;e.atk=20;e.abilities[0].hits=2;
  v.abilities.push(statusSkill('barrier','SELF',[effect('BARRIER',2,{flat:15})]));
 });
 action(b,1,'V','barrier','V');const x=action(b,1,'E2','attack','V');
 assert.deepEqual(x.result.hits.map(h=>[h.guard,h.barrier,h.damage]),[[4,10,0],[4,5,5]]);
 assert.equal(active(b,'V','BARRIER'),undefined);assert.equal(actor(b.state(),'V').hp,75);
});
test('buffs/debuffs preserve base stats and use proper order, physical and magical categories',()=>{
 const b=simpleStatus((c,v,e)=>{
   v.abilities.push(statusSkill('buff','SELF',[effect('MIGHT',2),effect('PROTECT',2),effect('SHELL',2)]));
   e.atk=40;e.matk=40;e.abilities.push(statusSkill('break','ENEMY',[effect('WEAKEN',2),effect('ARMOR_BREAK',2),effect('BLIND',2)]));
 });
 action(b,1,'V','buff','V');action(b,1,'E2','break','V');defendRemaining(b,1);
 const vs=actor(b.state(true),'V');assert.equal(vs.atk,80);assert.equal(vs.effectiveStats.atk,75);
 const x=action(b,2,'V','attack','E2');assert.equal(x.result.hits[0].attackStat,75);assert.equal(x.result.damage,56);
});
test('periodic defeat occurs before next round; clears combat statuses and rejects further calls',()=>{
 const b=simpleStatus((c,v,e)=>{e.hp=10;v.abilities.push(statusSkill('poison','ENEMY',[effect('POISON',2,{flat:20})]));});
 action(b,1,'V','poison','E2');defendRemaining(b,1);
 assert.equal(b.state().outcome,'VICTORY');assert.equal(b.state().round,1);assert.ok(b.state().actors.every(a=>a.statuses.length===0));
 locked(b,2,'V','attack','E2','BATTLE_OVER');
});
test('status data validation rejects missing duration, ambiguous potency and undocumented status',()=>{
 for(const e of [{status:'POISON',condition:'ON_USE',flat:1},{...effect('POISON',1,{flat:1,stat:'ATK',coefficient:.2})},effect('UNKNOWN',1),effect('WARD',1)]){
  assert.throws(()=>simpleStatus((c,v)=>v.abilities.push(statusSkill('bad','SELF',[e]))));
 }
});
test('PROTECT and SHELL category-specific mitigation, BARRIER after Defend and guard',()=>{
 for(const category of ['PHYSICAL','MAGICAL']){
  const b=simpleStatus((c,v,e)=>{
   v.def=6;v.mdef=6;v.grd=8;e.atk=30;e.matk=30;v.abilities.push(statusSkill('protection','SELF',[effect('PROTECT',2),effect('SHELL',2),effect('BARRIER',2,{flat:3})]));
   e.abilities[0].category=category;e.abilities[0].element=category==='MAGICAL'?'FIRE':null;
  });
  action(b,1,'V','protection','V');const x=action(b,1,'E2','attack','V');
  assert.equal(x.result.hits[0].modified,18);assert.equal(x.result.hits[0].guard,category==='PHYSICAL'?4:0);assert.equal(x.result.hits[0].barrier,3);
  assert.equal(x.result.damage,category==='PHYSICAL'?11:15);
 }
});
test('armor break and haste modify effective stats, not original stats',()=>{
 const b=simpleStatus((c,v,e)=>{e.def=12;v.abilities.push(statusSkill('break','ENEMY',[effect('ARMOR_BREAK',2)]),statusSkill('haste','SELF',[effect('HASTE',2)]));});
 action(b,1,'V','break','E2');assert.equal(actor(b.state(true),'E2').def,12);assert.equal(actor(b.state(true),'E2').effectiveStats.def,9);
 defendRemaining(b,1);action(b,2,'V','haste','V');assert.equal(actor(b.state(true),'V').effectiveStats.spd,17);
});
test('sleep persists through barrier/zero damage; poison bypasses barrier and wakes sleeping actor',()=>{
 const b=simpleStatus((c,v,e)=>{
  v.abilities.push(statusSkill('sleep','ENEMY',[effect('SLEEP',2),effect('POISON',2,{flat:3}),effect('BARRIER',2,{flat:100})]));
  actor(c,'A1').spd=12;e.spd=10;
 });
 action(b,1,'V','sleep','E2');const x=action(b,1,'A1','firebolt','E2');
 assert.equal(x.result.damage,0);assert.ok(x.result.events.some(e=>e.type==='SKIP'&&e.actor==='E2'));
 assert.ok(x.result.events.some(e=>e.type==='EXPIRE'&&e.status==='SLEEP'&&e.reason==='HP_DAMAGE'));
 assert.equal(actor(b.state(),'E2').hp,197);
});
test('no effect applied on zero HP damage when trigger explicitly requires it',()=>{
 const b=simpleStatus((c,v,e)=>{v.abilities[0].effects=[effect('POISON',2,{flat:5,condition:'ON_DAMAGE'})];e.affinities={SLASH:'IMMUNE'};});
 const x=action(b,1,'V','attack','E2');assert.equal(x.result.damage,0);assert.equal(active(b,'E2','POISON'),undefined);
});
