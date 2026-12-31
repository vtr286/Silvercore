import {BESTIARY} from './bestiary.js';
import {FAMILIES} from './ecology.js';
const ROLES=['guard','striker','swift','ranged','caster'];
const overrideKeys=['hp','maxHP','mp','maxMP','atk','matk','def','mdef','spd','per','grd','wis','healBonus','guardProficiency','affinities','susceptibilities','abilities','row','rank','roundActions','resolve'];
const str=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n;
export function validateIdentity(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Named enemy must be an object.');
 for(const k of Object.keys(input))if(!['name','species','template','family','role','level','lore','overrides'].includes(k))throw new Error('Unknown named enemy field: '+k);
 if(!str(input.name,80))throw new Error('Exact enemy name required (1–80 characters).');
 if(input.species!==undefined&&!str(input.species,80))throw new Error('Invalid species.');
 if(input.template!==undefined&&!BESTIARY.some(s=>s.id===input.template))throw new Error('Unknown bestiary template.');
 if(input.family!==undefined&&(!FAMILIES.includes(input.family)||input.family==='AUTO'))throw new Error('Unknown named enemy family.');
 if(input.role!==undefined&&!ROLES.includes(input.role))throw new Error('Unknown named enemy role.');
 if(input.level!==undefined&&(!Number.isInteger(input.level)||input.level<1||input.level>100))throw new Error('Named enemy level must be 1–100.');
 if(input.lore!==undefined&&!str(input.lore,1000))throw new Error('Lore must be 1–1000 characters.');
 if(input.overrides!==undefined){
  if(!input.overrides||typeof input.overrides!=='object'||Array.isArray(input.overrides))throw new Error('Overrides must be an object.');
  for(const k of Object.keys(input.overrides))if(!overrideKeys.includes(k))throw new Error('Cannot override '+k);
 }
 const t=BESTIARY.find(s=>s.id===input.template);
 if(!t&&!input.family)throw new Error('Choose a known template or explicit family for a named enemy.');
 if(t&&input.family&&t.family!==input.family)throw new Error('Template and explicit family conflict.');
 return structuredClone(input);
}
export function parseIdentities(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>120000)throw new Error('Named enemies JSON exceeds 120 KB.');
 const x=JSON.parse(raw);
 if(!Array.isArray(x)||x.length>6)throw new Error('Expected an array of up to six named enemies.');
 return x.map(validateIdentity);
}
const key=campaign=>{if(!str(campaign,80))throw new Error('Enter an explicit campaign bestiary name (1–80 characters).');return 'silvercore.bestiary.v1:'+encodeURIComponent(campaign.trim());};
export function readBestiary(storage,campaign){
 const raw=storage.getItem(key(campaign));return raw===null?[]:parseBestiary(raw);
}
export function parseBestiary(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>180000)throw new Error('Bestiary exceeds 180 KB.');
 const x=JSON.parse(raw);if(!Array.isArray(x)||x.length>100)throw new Error('Bestiary must be an array of up to 100 templates.');
 const result=x.map(validateIdentity);
 if(new Set(result.map(t=>t.name.toLowerCase())).size!==result.length)throw new Error('Template names must be unique.');
 return result;
}
export function writeBestiary(storage,campaign,entries){
 const serialized=JSON.stringify(entries);const valid=parseBestiary(serialized);
 storage.setItem(key(campaign),JSON.stringify(valid));return valid;
}

// Snapshot an edited generated/custom opponent as an exact reusable definition.
export function templateFromActor(a){
 if(a?.side!=='ENEMY'||!a.identity)throw new Error('Generate an identified enemy before saving a fixed definition.');
 const {family,species,role,level,lore}=a.identity;
 const overrides=Object.fromEntries(overrideKeys.filter(k=>Object.hasOwn(a,k)).map(k=>[k,structuredClone(a[k])]));
 return validateIdentity({name:a.name,family,species,role,level,...(lore?{lore}:{}),overrides});
}
