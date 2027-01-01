import test from 'node:test';
import assert from 'node:assert/strict';
import {REGISTRY_KEY,emptyRegistry,readRegistry,writeRegistry,parseRegistry,newCharacter,newParty,putCharacter,putParty,deleteCharacter,deleteParty,registerDraftParty,snapshotParty,validateRegistry,setCharacterLock,duplicateCharacter,fieldCharacter,saveFieldedLineup} from './registry.js';
import {getScenario} from './scenarios.js';
import {validateCustom} from './encounter.js';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
const fixture=()=>getScenario('STATUS');
const ctrl={mode:'FULL_PARTY',companionIds:[]};
function registered(){return registerDraftParty(emptyRegistry(),fixture(),ctrl,'Test party')}
test('character registry is empty until explicitly saved; edits have stable ID and revisions',()=>{
 const s=store(),r=readRegistry(s);assert.deepEqual(r,emptyRegistry());assert.equal(s.getItem(REGISTRY_KEY),null);
 const c=newCharacter(r);c.actor.name='Aria';c.className='Knight';c.level=12;c.exp=340;
 const saved=writeRegistry(s,putCharacter(r,c),r.revision);assert.equal(saved.revision,1);assert.equal(saved.characters[0].revision,1);
 c.actor.hp=2;const edit=writeRegistry(s,putCharacter(saved,c),saved.revision);assert.equal(edit.characters[0].id,c.id);assert.equal(edit.characters[0].revision,2);assert.equal(readRegistry(s).characters[0].actor.hp,2);
 assert.throws(()=>writeRegistry(s,saved,saved.revision),/changed/);
 assert.throws(()=>putCharacter(edit,c),/revision conflict/);
});
test('downed characters are storable; invalid stats, identities and runtime fields are not',()=>{
 const r=emptyRegistry(),c=newCharacter(r);c.actor.hp=0;assert.equal(putCharacter(r,c).characters[0].actor.hp,0);
 for(const patch of [{hp:-1},{maxHP:0},{hp:99999},{atk:2.5},{player:true},{defending:true},{side:'ENEMY'},{id:'different'},{statuses:[]}]){
  assert.throws(()=>putCharacter(r,{...c,actor:{...c.actor,...patch}}));
 }
 assert.throws(()=>putCharacter(r,{...c,level:0}));assert.throws(()=>putCharacter(r,{...c,exp:-1}));
});
test('registered draft copies allies exactly except stable IDs and transient flags; hybrid control mapped',()=>{
 const cfg=fixture(),before=structuredClone(cfg);const hybrid={mode:'HYBRID',companionIds:['A1']};
 const {registry:r,party:p}=registerDraftParty(emptyRegistry(),cfg,hybrid,'Group');
 assert.equal(r.characters.length,3);assert.equal(p.active.length,3);assert.equal(p.companionIds[0],r.characters[1].id);
 assert.equal(p.primaryId,r.characters[0].id);assert.deepEqual(cfg,before);
 for(let i=0;i<3;i++){const a=cfg.actors.filter(a=>a.side==='ALLY')[i];assert.deepEqual(r.characters[i].actor,{...a,id:r.characters[i].id,player:false,defending:false});}
 const result=snapshotParty(r,p.id,cfg);assert.deepEqual(result.control,{mode:'HYBRID',companionIds:[r.characters[1].id]});assert.deepEqual(result.config.actors.filter(a=>a.side==='ENEMY'),cfg.actors.filter(a=>a.side==='ENEMY'));
 assert.equal(result.config.actors.find(a=>a.player).id,p.primaryId);
 assert.doesNotThrow(()=>validateCustom(result.config,result.control));
 result.config.actors[0].hp=1;assert.notEqual(r.characters[0].actor.hp,1);
});
test('parties reference latest saved data and exclude reserves; character deletion protects references',()=>{
 let {registry:r,party:p}=registered();const c=structuredClone(r.characters[0]);c.actor.hp=11;r=putCharacter(r,c);
 const moved={...p,active:p.active.slice(0,2),reserves:[p.active[2]]};r=putParty(r,moved);
 const s=snapshotParty(r,p.id,fixture());assert.equal(s.config.actors.filter(a=>a.side==='ALLY').length,2);assert.equal(s.config.actors.find(a=>a.id===c.id).hp,11);
 assert.throws(()=>deleteCharacter(r,p.active[2]),/all saved parties/);
 r=deleteParty(r,p.id);assert.equal(r.characters.length,3);r=deleteCharacter(r,p.active[2]);assert.equal(r.characters.length,2);
});
test('party validation rejects dangling IDs, duplicate membership, invalid controls and missing primary',()=>{
 const {registry:r,party:p}=registered();
 for(const patch of [{active:[]},{active:[p.active[0],p.active[0]]},{reserves:[p.active[0]]},{reserves:['C_missing']},{primaryId:'C_missing'},{mode:'HYBRID',companionIds:[]},{mode:'SOLO',companionIds:[p.active[1]]},{mode:'HYBRID',companionIds:[p.primaryId]}]){
  assert.throws(()=>putParty(r,{...p,...patch}));
 }
 const a=newParty(r);assert.throws(()=>putParty(r,a));
});
test('backup import is validated, revision advances, existing independent keys untouched',()=>{
 const s=store();s.setItem('silvercore.party-profiles.v1','original profiles');s.setItem('silvercore.encounter-setups.v1','original setups');
 const {registry:r}=registered(),saved=writeRegistry(s,r,0),raw=s.getItem(REGISTRY_KEY);assert.deepEqual(parseRegistry(raw),saved);
 for(const bad of [{...saved,version:2},{...saved,characters:[...saved.characters,saved.characters[0]]},{...saved,parties:[...saved.parties,saved.parties[0]]},{...saved,unexpected:true}]){
  assert.throws(()=>parseRegistry(JSON.stringify(bad)));assert.equal(s.getItem(REGISTRY_KEY),raw);
 }
 assert.throws(()=>writeRegistry(s,{...saved,characters:[]},1));assert.equal(s.getItem(REGISTRY_KEY),raw);
 assert.equal(writeRegistry(s,parseRegistry(raw),1).revision,2);
 assert.equal(s.getItem('silvercore.party-profiles.v1'),'original profiles');assert.equal(s.getItem('silvercore.encounter-setups.v1'),'original setups');
});
test('snapshots reject all-down party or actor ID conflicts without changing registry',()=>{
 let {registry:r,party:p}=registered();for(const c of r.characters)r=putCharacter(r,{...c,actor:{...c.actor,hp:0}});
 const before=structuredClone(r);assert.throws(()=>snapshotParty(r,p.id,fixture()),/living actor/);assert.deepEqual(r,before);
 const good=registered(),cfg=fixture();cfg.actors.find(x=>x.side==='ENEMY').id=good.party.active[0];assert.throws(()=>snapshotParty(good.registry,good.party.id,cfg),/duplicate actor ID/i);
});
test('combat actions using a persistent-party snapshot cannot mutate stored characters',()=>{
 const storage=store(),{registry:r,party:p}=registered(),saved=writeRegistry(storage,r,0);
 const before=storage.getItem(REGISTRY_KEY),snapshot=snapshotParty(saved,p.id,fixture());
 const battle=validateCustom(snapshot.config,snapshot.control);
 const initial=battle.state();
 const action=initial.nextAbilities.find(a=>a.targets.length>0);
 assert.ok(action);const result=battle.act({round:initial.round,actor:initial.next,ability:action.id,target:action.targets[0]});
 assert.equal(result.ok,true);assert.equal(storage.getItem(REGISTRY_KEY),before);assert.deepEqual(saved,readRegistry(storage));
});

test('alpha.1 records migrate without loss; group and lock are defaulted',()=>{
 const {registry:r}=registered(),legacy=structuredClone(r);
 for(const c of legacy.characters){delete c.group;delete c.locked}
 const next=parseRegistry(JSON.stringify(legacy));assert.deepEqual(next,r);
});
test('locked characters survive all normal mutation and restore paths; unlock must be explicit',()=>{
 const s=store(),{registry:r}=registered(),saved=writeRegistry(s,r,0),id=saved.characters[0].id;
 const locked=setCharacterLock(s,id,true,saved.revision),c=locked.characters[0],before=s.getItem(REGISTRY_KEY);
 assert.equal(c.locked,true);assert.equal(c.revision,2);
 assert.throws(()=>putCharacter(locked,{...c,actor:{...c.actor,hp:1}}),/Unlock/);
 assert.throws(()=>deleteCharacter(locked,id),/Unlock/);
 assert.throws(()=>writeRegistry(s,saved,locked.revision),/Locked character/);
 assert.throws(()=>writeRegistry(s,{...locked,characters:locked.characters.map(x=>x.id===id?{...x,locked:false}:x)},locked.revision),/Locked character/);
 assert.equal(s.getItem(REGISTRY_KEY),before);
 const copy=duplicateCharacter(locked,id);assert.notEqual(copy.id,id);assert.equal(copy.locked,false);assert.equal(copy.level,c.level);assert.deepEqual(copy.actor.abilities,c.actor.abilities);copy.actor.abilities[0].power=0.1;assert.notEqual(c.actor.abilities[0].power,0.1);
 const withCopy=writeRegistry(s,putCharacter(locked,copy),locked.revision);
 assert.equal(withCopy.characters[0].locked,true);
 const unlocked=setCharacterLock(s,id,false,withCopy.revision);assert.equal(unlocked.characters[0].locked,false);assert.equal(unlocked.characters[0].revision,3);
 assert.throws(()=>setCharacterLock(s,id,true,withCopy.revision),/changed/);
});
test('fielding locked and unlocked copies is independent and supports new saved lineups',()=>{
 const s=store(),{registry:r}=registered(),a=writeRegistry(s,r,0),id=a.characters[0].id;
 const locked=setCharacterLock(s,id,true,a.revision),copy=duplicateCharacter(locked,id);
 copy.actor.name='V';copy.group='Sandbox';
 const saved=writeRegistry(s,putCharacter(locked,copy),locked.revision),original=structuredClone(saved),cfg=fixture();cfg.actors=cfg.actors.filter(a=>a.side==='ENEMY');
 let next=fieldCharacter(saved,id,cfg);assert.equal(next.actors.find(x=>x.id===id).player,true);
 next=fieldCharacter(saved,copy.id,next);assert.equal(next.actors.find(x=>x.id===copy.id).player,false);
 assert.throws(()=>fieldCharacter(saved,id,next),/already fielded/);
 next.actors.find(x=>x.id===id).hp=1;assert.deepEqual(saved,original);
 const line=saveFieldedLineup(saved,next,ctrl,'Sandbox lineup'),party=line.parties.at(-1);
 assert.deepEqual(party.active,[id,copy.id]);assert.equal(snapshotParty(line,party.id,next).config.actors.find(x=>x.id===id).hp,saved.characters[0].actor.hp);
 assert.deepEqual(readRegistry(s),original);
 assert.throws(()=>saveFieldedLineup(saved,fixture(),ctrl,'Invalid'),/temporary allies/);
});
