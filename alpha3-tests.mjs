import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {registryOperation} from '../silvercore-registry/store.mjs';
import {newCharacter,putCharacter} from './registry.js';
import {sharedRegistry} from './shared-registry.js';
import {sceneLine,sceneFromPreview,personaLine,validatePersonas} from './scene.js';
import {newSave,replaySave} from './persistence.js';
import {getScenario} from './scenarios.js';
test('shared account store preserves roster, revision conflicts, lock and account isolation',()=>{
 const a=mkdtempSync(join(tmpdir(),'silvercore-a-')),b=mkdtempSync(join(tmpdir(),'silvercore-b-'));
 try{
 const start=registryOperation(a,'read');const c=newCharacter(start);c.persona={personality:'Quiet and observant'};
 const doc=registryOperation(a,'write',{registry:putCharacter(start,c),expectedRevision:0});
 assert.deepEqual(registryOperation(a,'read'),doc);assert.equal(registryOperation(b,'read').characters.length,0);
 assert.throws(()=>registryOperation(a,'write',{registry:start,expectedRevision:0}),/Registry changed/);
 const locked=registryOperation(a,'lock',{id:c.id,locked:true,expectedRevision:1});
 assert.throws(()=>registryOperation(a,'write',{registry:{...locked,characters:[]},expectedRevision:2}),/Locked character/);
 assert.equal(registryOperation(a,'lock',{id:c.id,locked:false,expectedRevision:2}).characters[0].locked,false);
 assert.throws(()=>registryOperation(null,'read'),/Authenticated/);
 }finally{rmSync(a,{recursive:true,force:true});rmSync(b,{recursive:true,force:true})}
});
test('shared client errors fail closed and writes carry expected revision',async()=>{
 const fake=async(url,options)=>{assert.equal(url,'/api/plugins/silvercore-registry/registry');assert.equal(JSON.parse(options.body).expectedRevision,7);return {ok:false,status:409,json:async()=>({error:'Registry changed since opening.'})}};
 await assert.rejects(sharedRegistry('write',{registry:{},expectedRevision:7},fake),/Registry changed/);
});
test('scene and profiles persist independently of combat, location never inherited',()=>{
 const config=getScenario('STATUS'),scene=sceneFromPreview({biome:'SNOWFIELDS',terrain:'ICE',condition:'NATURAL',time:'DAY'});
 const personas=validatePersonas({V:{personality:'Reserved',speechStyle:'Concise'}},config.actors);
 const setup={scenario:'CUSTOM',mode:'FULL_PARTY',companionIds:[],report:'COMPACT',config,scene,personas};
 const save=newSave('test',setup);const withScene=replaySave(save,'test').battle.state(true);
 const without=replaySave(newSave('test',{...setup,scene:undefined,personas:undefined}),'test').battle.state(true);
 assert.deepEqual(withScene,without);
 assert.match(sceneLine(setup,config.name),/SNOWFIELDS/);assert.doesNotMatch(sceneLine(setup,config.name),/Cinder Peak/);
 assert.match(personaLine(setup),/Reserved/);assert.throws(()=>validatePersonas({E1:{personality:'test'}},config.actors),/Unknown/);
});
