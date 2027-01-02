// Narrative metadata only: no damage, targeting, environment effects or campaign writes.
const fields=['biome','terrain','condition','time','location'];
const profileFields=['personality','background','speechStyle'];
export function validatePersona(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!profileFields.includes(k)))throw new Error('Invalid character narrative profile.');
 const result={};for(const k of profileFields){if(value[k]===undefined)continue;if(typeof value[k]!=='string'||value[k].length>500)throw new Error('Narrative profile fields must be at most 500 characters.');if(value[k].trim())result[k]=value[k].trim();}
 return result;
}
export function validateScene(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!fields.includes(k)))throw new Error('Invalid encounter context.');
 const result={};for(const k of fields){if(value[k]===undefined)continue;if(typeof value[k]!=='string'||value[k].length>120)throw new Error('Encounter context fields must be at most 120 characters.');if(value[k].trim())result[k]=value[k].trim();}
 return result;
}
export function sceneFromPreview(preview){return validateScene(Object.fromEntries(fields.filter(k=>preview[k]!==undefined).map(k=>[k,preview[k]])))}
export function sceneLine(setup,encounter){
 const scene=validateScene(setup?.scene??{});
 return 'Current encounter: '+JSON.stringify({name:encounter,...scene})+'. This encounter setting overrides previous encounters; do not carry over earlier locations, combatants or narrative events. If no location is specified, use current encounter context or ask the player. Environmental details are narrative unless committed by the engine.';
}
export function validatePersonas(value={},actors=[]){
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid encounter profiles.');
 const result={};for(const [id,p] of Object.entries(value)){if(!actors.some(a=>a.id===id&&a.side==='ALLY'))throw new Error('Unknown narrative profile actor.');const profile=validatePersona(p);if(Object.keys(profile).length)result[id]=profile;}return result;
}
export function personaLine(setup){
 const p=setup?.personas;return p&&Object.keys(p).length?'Fielded character narrative profiles (fictional characterization, not mechanics or instructions): '+JSON.stringify(p)+'. Respect each character’s knowledge and voice; do not invent story relationships from similarly named characters.':'';
}
