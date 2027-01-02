import {validateScene,validatePersonas} from './scene.js';
// Standalone sandbox journal. Replay validates every saved turn against the engine.
import {createBattle,CONTROL_MODES} from './engine.js';
import {SCENARIO_IDS} from './scenarios.js';
import {commitProposal} from './proposals.js';
import {setupBattle} from './encounter.js';
export const META_KEY='silvercore_sandbox_v1';
export const MAX_JOURNAL=1000,MAX_CHECKPOINTS=12;
export const storageKey=key=>'silvercore.sandbox.v1:'+encodeURIComponent(key);
const clone=x=>JSON.parse(JSON.stringify(x));
const id=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const requireThat=(x,m)=>{if(!x)throw new Error(m)};
export function newSave(key,setup){
 return {schema:1,rules:'sandbox-0.2',key,id:id(),revision:0,stamp:id(),ancestors:[],setup:clone(setup),journal:[],checkpoints:[{id:id(),index:0,label:'Encounter start',panelOnly:false}],panelOnly:false,pending:[]};
}
export function reviseSave(r,patch={}){
 return {...r,...clone(patch),revision:r.revision+1,stamp:id(),ancestors:[r.stamp,...r.ancestors].slice(0,128)};
}
export function checkpoint(r,state){
 requireThat(r.checkpoints.length<MAX_CHECKPOINTS,'Checkpoint limit reached (12 including start).');
 return {id:id(),index:r.journal.length,label:'R'+state.round+' · '+state.actions+' actions',panelOnly:r.panelOnly};
}
export function restorePatch(r,checkpointId){
 const c=r.checkpoints.find(x=>x.id===checkpointId);requireThat(c,'Unknown checkpoint.');
 return {journal:r.journal.slice(0,c.index),checkpoints:r.checkpoints.filter(x=>x.index<=c.index),panelOnly:r.panelOnly,pending:[]};
}
export function validateSave(r,key){
 requireThat(r&&r.schema===1&&r.rules==='sandbox-0.2'&&r.key===key,'Unsupported save or different chat.');
 requireThat(typeof r.id==='string'&&typeof r.stamp==='string'&&Number.isSafeInteger(r.revision)&&r.revision>=0,'Invalid save revision.');
 requireThat(Array.isArray(r.ancestors)&&r.ancestors.length<=128&&r.ancestors.every(x=>typeof x==='string'),'Invalid save history.');
 requireThat(r.setup&&[...SCENARIO_IDS,'CUSTOM'].includes(r.setup.scenario)&&CONTROL_MODES.includes(r.setup.mode)&&['COMPACT','DETAILED','DEBUG'].includes(r.setup.report),'Invalid scenario or control mode.');
 requireThat(Array.isArray(r.journal)&&r.journal.length<=MAX_JOURNAL&&Array.isArray(r.checkpoints)&&r.checkpoints.length<=MAX_CHECKPOINTS&&r.checkpoints.length>0&&typeof r.panelOnly==='boolean','Invalid journal or checkpoints.');
 requireThat(new Set(r.checkpoints.map(c=>c.id)).size===r.checkpoints.length&&r.checkpoints.every(c=>typeof c.id==='string'&&Number.isInteger(c.index)&&c.index>=0&&c.index<=r.journal.length&&typeof c.label==='string'&&c.label.length<=80&&typeof c.panelOnly==='boolean'),'Invalid checkpoint.');
 requireThat(Array.isArray(r.pending)&&r.pending.length<=30&&new Set(r.pending).size===r.pending.length&&r.pending.every(i=>Number.isInteger(i)&&i>=0&&i<r.journal.length&&r.journal[i]?.source==='PANEL'),'Invalid pending local actions.');
 return r;
}
export function replaySave(r,key){
 validateSave(r,key);
 const battle=setupBattle(r.setup);
 if(r.setup.scene!==undefined)validateScene(r.setup.scene);
 if(r.setup.personas!==undefined)validatePersonas(r.setup.personas,battle.state().actors);
 const entries=[];
 for(const [index,op] of r.journal.entries()){
  requireThat(op&&['ACTION','DELEGATE','PROPOSAL'].includes(op.kind)&&['PANEL','CHAT'].includes(op.source)&&Number.isInteger(op.round)&&typeof op.actor==='string','Invalid journal entry '+index);
  const before=battle.state();
  if(op.kind==='PROPOSAL')requireThat(op.source==='PANEL'&&op.proposal?.actor===op.actor&&op.proposal?.round===op.round,'Invalid approved proposal journal entry '+index);
  const result=op.kind==='PROPOSAL'?commitProposal(op.proposal,battle):op.kind==='ACTION'?battle.act({round:op.round,actor:op.actor,ability:op.ability,target:op.target}):battle.delegate({round:op.round,actor:op.actor});
  requireThat(result.ok,'Illegal journal entry '+index+': '+result.code);
  entries.push({index,op,result,abilityName:op.proposal?.definition?.name??op.proposal?.title??before.nextAbilities.find(a=>a.id===op.ability)?.name??op.ability});
 }
 return {battle,entries};
}
// Prefer a demonstrably descendant record only; never silently merge competing branches.
export function chooseSave(server,local,key){
 if(server==null&&local==null)return null;
 if(server!=null)validateSave(server,key);
 if(local!=null)validateSave(local,key);
 if(!server)return {record:local,source:'LOCAL'};
 if(!local)return {record:server,source:'SERVER'};
 if(server.id!==local.id)throw new Error('Different encounter saves exist on this browser and server.');
 if(server.stamp===local.stamp){requireThat(JSON.stringify(server)===JSON.stringify(local),'Save copies disagree.');return {record:server,source:'SERVER'};}
 if(server.revision>local.revision&&server.ancestors.includes(local.stamp))return {record:server,source:'SERVER'};
 if(local.revision>server.revision&&local.ancestors.includes(server.stamp))return {record:local,source:'LOCAL'};
 throw new Error('Competing save branches; no automatic overwrite. Use one device and recover the original chat.');
}
