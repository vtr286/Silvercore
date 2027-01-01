import {validateCustom} from './encounter.js';
import {getScenario} from './scenarios.js';
const KEY='silvercore.party-profiles.v1';
const clone=x=>structuredClone(x);
export function profiles(storage){
 const raw=storage.getItem(KEY);if(raw===null)return [];
 const list=JSON.parse(raw);if(!Array.isArray(list)||list.length>50)throw new Error('Invalid party profile library.');
 return list.map(validateProfile);
}
export function validateProfile(p){
 if(typeof p?.name!=='string'||!p.name.trim()||p.name.length>80||!Array.isArray(p.actors)||!p.actors.length||p.actors.some(a=>a.side!=='ALLY'))throw new Error('Invalid party profile.');
 const enemies=getScenario('SMOKE').actors.filter(a=>a.side==='ENEMY').slice(0,1).map(a=>{let id='profile_enemy';while(p.actors.some(x=>x.id===id))id+='x';return {...a,id}});
 validateCustom({...getScenario('SMOKE'),formation:p.formation,actors:[...p.actors,...enemies]},p.control);
 return clone(p);
}
export function saveProfile(storage,p){
 const v=validateProfile(p),list=profiles(storage).filter(x=>x.name!==v.name);list.push(v);
 if(list.length>50||new TextEncoder().encode(JSON.stringify(list)).length>500000)throw new Error('Party profiles exceed storage limits.');
 storage.setItem(KEY,JSON.stringify(list));return v;
}
export function deleteProfile(storage,name){storage.setItem(KEY,JSON.stringify(profiles(storage).filter(x=>x.name!==name)));}
