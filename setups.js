import {validateScene,validatePersonas} from './scene.js';
import {validateCustom} from './encounter.js';
const KEY='silvercore.encounter-setups.v1';
export function validateSetup(p){
 if(!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>80||!p.control||!p.config)throw new Error('Enter a setup name (1–80 characters), config and control settings.');
 validateCustom(p.config,p.control);
 return structuredClone({name:p.name.trim(),config:p.config,control:p.control,...(p.scene!==undefined?{scene:validateScene(p.scene)}:{}),...(p.personas!==undefined?{personas:validatePersonas(p.personas,p.config.actors)}:{})});
}
export function encounterSetups(storage){
 const raw=storage.getItem(KEY);if(raw===null)return [];
 if(new TextEncoder().encode(raw).length>1000000)throw new Error('Encounter setup library exceeds 1 MB.');
 const list=JSON.parse(raw);
 if(!Array.isArray(list)||list.length>30)throw new Error('Invalid encounter setup library.');
 const setups=list.map(validateSetup);
 if(new Set(setups.map(p=>p.name)).size!==setups.length)throw new Error('Duplicate encounter setup name.');
 return setups;
}
export function saveSetup(storage,p,{replace=false}={}){
 const next=validateSetup(p),list=encounterSetups(storage);
 if(list.some(x=>x.name===next.name)&&!replace)throw new Error('Setup already exists. Confirm replacement.');
 const all=[...list.filter(x=>x.name!==next.name),next],raw=JSON.stringify(all);
 if(all.length>30||new TextEncoder().encode(raw).length>1000000)throw new Error('Encounter setup library limit (30 setups or 1 MB).');
 storage.setItem(KEY,raw);return next;
}
export function deleteSetup(storage,name){storage.setItem(KEY,JSON.stringify(encounterSetups(storage).filter(x=>x.name!==name)));}
