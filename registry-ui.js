import {readRegistry,writeRegistry,parseRegistry,newCharacter,newParty,putCharacter,putParty,deleteCharacter,deleteParty,registerDraftParty,snapshotParty} from './registry.js';
import {blankAbility} from './encounter.js';
import {instantiateAbility,describeAbility} from './abilities.js';
import {mountAbilityDesigner} from './designer.js';

const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
const btn=(text,fn,cls='sc-secondary')=>{const n=el('button',cls,text);n.type='button';n.addEventListener('click',fn);return n};
const copy=structuredClone;
const stats=[['hp','Current HP'],['maxHP','Max HP'],['mp','Current MP'],['maxMP','Max MP'],['atk','ATK'],['matk','MATK'],['def','DEF'],['mdef','MDEF'],['spd','SPD'],['per','PER'],['grd','GRD'],['guardProficiency','Guard proficiency'],['wis','WIS'],['healBonus','Healing bonus']];

// The UI retains a local editing document and commits only through explicit buttons.
export function renderRoster(pane,{state,storage,field,checkbox,render,report,host,templates,draft,control,verify,loadParty}){
 const safe=fn=>()=>{try{fn()}catch(e){report(e.message)}};
 const reload=()=>{state.doc=readRegistry(storage);state.char=null;state.party=null;state.raw='';render()};
 try{state.doc??=readRegistry(storage)}catch(e){
  pane.append(el('p','sc-notice','Cannot read the character registry: '+e.message),btn('Retry registry load',safe(reload)));return;
 }
 const doc=state.doc;
 const save=(next,msg,clearImport=false)=>{state.doc=writeRegistry(storage,next,doc.revision);if(clearImport)state.importName='';state.char=null;state.party=null;state.raw='';report(msg);render()};
 const ask=message=>window.confirm(message);
 const beginChar=c=>{state.char=copy(c);state.party=null;state.aff=JSON.stringify(c.actor.affinities,null,2);state.sus=JSON.stringify(c.actor.susceptibilities??{},null,2);state.chosen='';render()};
 const beginParty=p=>{state.party=copy(p);state.char=null;render()};
 const cancel=()=>{if(!ask('Discard unsaved roster edits?'))return;state.char=null;state.party=null;render()};
 if(state.char){
  const c=state.char,a=c.actor;
  pane.append(el('strong','','Character · '+a.name),el('p','sc-hint','Stable ID: '+c.id+' · Changes are local until Save character.'));
  const grid=el('div','sc-edit-grid');
  grid.append(field('Character name',a.name,v=>a.name=v),field('Class / role',c.className,v=>c.className=v),field('Character level',c.level,v=>c.level=v),field('Total EXP',c.exp,v=>c.exp=v),field('Default row',a.row,v=>a.row=v,['FRONT','BACK']));
  for(const [k,t] of stats)grid.append(field(t,a[k],v=>a[k]=v));
  pane.append(grid,el('p','sc-hint','Level and EXP are manual values in this release; editing them does not recalculate stats.'));
  const mechanics=el('details','sc-details');mechanics.append(el('summary','','Affinities & susceptibilities'));
  for(const [label,key] of [['Affinities JSON','aff'],['Status susceptibilities JSON','sus']]){
   const l=el('label','sc-edit-field'),input=el('textarea','sc-edit-json');l.append(el('span','',label),input);input.rows=4;input.value=state[key];input.addEventListener('input',()=>state[key]=input.value);mechanics.append(l);
  }
  pane.append(mechanics);
  const skills=el('section','sc-editor-group');skills.append(el('strong','','Abilities ('+a.abilities.length+')'));
  const design=(initial,index)=>mountAbilityDesigner(host,{initial,heading:'Character ability',onCancel:render,onApply:next=>{
    if(a.abilities.some((x,i)=>i!==index&&x.id===next.id))throw new Error('Duplicate ability ID.');
    if(index===-1)a.abilities.push(next);else a.abilities[index]=next;render();
  }});
  const tools=el('div','sc-editor-toolbar');
  for(const kind of ['DAMAGE','HEAL','STATUS']){
   const b=btn('+ '+kind,safe(()=>design(blankAbility(kind,a.abilities),-1)));b.disabled=a.abilities.length>=30;tools.append(b);
  }
  skills.append(tools);
  if(templates.length){
   const chosen=templates.find(x=>x.key===state.chosen)??templates[0];
   skills.append(field('Roster ability template',chosen.key,v=>{state.chosen=v;render()},templates.map(x=>x.key)),el('p','sc-hint',describeAbility(chosen.ability)));
   const add=btn('Copy ability to character',safe(()=>{if(a.abilities.length>=30||a.abilities.some(x=>x.id===chosen.ability.id))throw new Error('Ability limit or duplicate ID.');a.abilities.push(instantiateAbility(chosen.ability));render()}));add.disabled=a.abilities.length>=30;skills.append(add);
  }
  for(const [i,b] of a.abilities.entries()){
   const row=el('div','sc-library-row'),name=el('div','sc-library-name'),acts=el('div','sc-library-actions');
   name.append(el('strong','',b.name),el('div','sc-library-meta',b.kind+' · '+b.mpCost+' MP · Prof '+b.proficiency));
   for(const [label,fn] of [['Edit',()=>design(b,i)],['Remove',()=>{a.abilities.splice(i,1);render()}]]){
    const button=btn(label,safe(fn));button.setAttribute('aria-label',label+' character ability '+b.name);acts.append(button);
   }
   row.append(name,acts);skills.append(row);
  }
  pane.append(skills);
  const actions=el('div','sc-editor-toolbar');
  actions.append(btn('Save character',safe(()=>{const next=copy(c);next.actor.affinities=JSON.parse(state.aff);next.actor.susceptibilities=JSON.parse(state.sus);save(putCharacter(doc,next),'Character saved to registry. Existing encounters unchanged.')}),'sc-primary'),btn('Cancel character edit',cancel));
  pane.append(actions);return;
 }
 if(state.party){
  const p=state.party;
  pane.append(el('strong','','Edit saved party'),field('Persistent party name',p.name,v=>p.name=v),el('p','sc-hint','Active members enter encounters; reserves remain in the registry. Party membership references the latest saved character data.'));
  const controls=el('div','sc-edit-grid');controls.append(field('Party control mode',p.mode,v=>{p.mode=v;if(v!=='HYBRID')p.companionIds=[];render()},['FULL_PARTY','SOLO','HYBRID']),checkbox('Party uses formation',p.formation,v=>p.formation=v));pane.append(controls);
  const active=()=>doc.characters.filter(c=>p.active.includes(c.id));
  const options=active().map(c=>c.actor.name+' ('+c.id+')');
  const current=active().find(c=>c.id===p.primaryId);
  if(options.length)pane.append(field('Primary member',current?current.actor.name+' ('+current.id+')':'',v=>{const chosen=active().find(c=>c.actor.name+' ('+c.id+')'===v);if(chosen){p.primaryId=chosen.id;p.companionIds=p.companionIds.filter(id=>id!==chosen.id);render()}},['',...options]));
  pane.append(el('strong','','Active '+p.active.length+'/6 · Reserves '+p.reserves.length));
  const members=el('div','sc-library-list');
  for(const c of doc.characters){
   const row=el('div','sc-library-row sc-roster-membership'),name=el('div','sc-library-name');name.append(el('strong','',c.actor.name),el('div','sc-library-meta','Lv '+c.level+(c.className?' · '+c.className:'')+' · '+c.actor.hp+'/'+c.actor.maxHP+' HP'));
   const placement=p.active.includes(c.id)?'Active':p.reserves.includes(c.id)?'Reserve':'Not in party';
   const f=field('Membership · '+c.actor.name,placement,v=>{
    if(v==='Active'&&!p.active.includes(c.id)&&p.active.length>=6){report('Six active members maximum.');render();return}
    p.active=p.active.filter(id=>id!==c.id);p.reserves=p.reserves.filter(id=>id!==c.id);
    if(v==='Active')p.active.push(c.id);else if(v==='Reserve')p.reserves.push(c.id);
    if(!p.active.includes(p.primaryId))p.primaryId=p.active[0]??'';
    p.companionIds=p.companionIds.filter(id=>p.active.includes(id)&&id!==p.primaryId);render();
   },['Not in party','Active','Reserve']);
   row.append(name,f);members.append(row);
   if(p.mode==='HYBRID'&&p.active.includes(c.id)&&p.primaryId!==c.id)members.append(checkbox('Player controls '+c.actor.name,p.companionIds.includes(c.id),v=>{p.companionIds=p.companionIds.filter(id=>id!==c.id);if(v)p.companionIds.push(c.id)}));
  }
  pane.append(members);
  const actions=el('div','sc-editor-toolbar');actions.append(btn('Save persistent party',safe(()=>save(putParty(doc,p),'Party saved. Combat unchanged.')),'sc-primary'),btn('Cancel party edit',cancel));pane.append(actions);return;
 }
 const top=el('div','sc-editor-toolbar');
 top.append(btn('New character',safe(()=>beginChar(newCharacter(doc))),'sc-primary'),btn('New persistent party',safe(()=>beginParty(newParty(doc)))),btn('Reload registry',safe(()=>{if(ask('Reload the registry from this browser?'))reload()})));
 pane.append(top,el('p','sc-hint','Persistent local roster · '+doc.characters.length+' characters · '+doc.parties.length+' parties. No automatic campaign or combat updates.'));
 const importDraft=el('details','sc-details');importDraft.append(el('summary','','Register current draft party'),el('p','sc-hint','Copies all current draft allies into new character records, with new stable IDs, level 1 and EXP 0. No existing records are changed.'),field('New persistent party name',state.importName??'',v=>state.importName=v),btn('Register draft party',safe(()=>{
  verify();if(!ask('Create new persistent records from this draft party?'))return;
  const next=registerDraftParty(doc,draft,control(),state.importName??'');save(next.registry,'Registered '+next.party.active.length+' new characters and a saved party.',true);
 })));pane.append(importDraft);
 const charList=el('div','sc-library-list'),search=el('input','sc-library-search');search.type='search';search.placeholder='Search characters…';search.value=state.search??'';search.setAttribute('aria-label','Search characters');
 const rowButton=(label,name,fn)=>{const a=btn(label,safe(fn));a.setAttribute('aria-label',label+' '+name);a.title=label+' '+name;return a};
 const renderChars=()=>{
  charList.replaceChildren();const q=(state.search??'').trim().toLowerCase(),items=doc.characters.filter(c=>[c.actor.name,c.id,c.className].some(x=>x.toLowerCase().includes(q)));
  if(!items.length)charList.append(el('p','sc-hint',q?'No matching characters.':'No characters registered.'));
  for(const c of items){
   const a=c.actor,row=el('div','sc-library-row'),name=el('div','sc-library-name'),acts=el('div','sc-library-actions');
   name.append(el('strong','',a.name),el('div','sc-library-meta','Lv '+c.level+(c.className?' · '+c.className:'')+' · HP '+a.hp+'/'+a.maxHP+' · MP '+a.mp+'/'+a.maxMP));
   if(doc.characters.filter(x=>x.actor.name===a.name).length>1)name.append(el('div','sc-library-meta',c.id));
   const display=doc.characters.filter(x=>x.actor.name===a.name).length>1?a.name+' ('+c.id+')':a.name;
   acts.append(rowButton('Edit',display,()=>beginChar(c)),rowButton('Delete',display,()=>{if(ask('Delete '+a.name+'? Saved parties must not reference this character.'))save(deleteCharacter(doc,c.id),'Character deleted.')}));row.append(name,acts);charList.append(row);
  }
 };
 search.addEventListener('input',()=>{state.search=search.value;renderChars()});renderChars();pane.append(el('strong','','Characters'),search,charList,el('strong','','Saved parties'));
 if(!doc.parties.length)pane.append(el('p','sc-hint','No persistent parties yet.'));
 for(const p of doc.parties){
  const row=el('div','sc-library-row'),name=el('div','sc-library-name'),acts=el('div','sc-library-actions');
  name.append(el('strong','',p.name),el('div','sc-library-meta',p.active.map(id=>doc.characters.find(c=>c.id===id).actor.name).join(', ')+' · '+p.reserves.length+' reserve'));
  if(doc.parties.filter(x=>x.name===p.name).length>1)name.append(el('div','sc-library-meta',p.id));
  const display=doc.parties.filter(x=>x.name===p.name).length>1?p.name+' ('+p.id+')':p.name;
  acts.append(rowButton('Load',display,()=>{verify();const latest=readRegistry(storage);if(latest.revision!==doc.revision)throw new Error('Registry changed. Reload before loading a party.');const next=snapshotParty(doc,p.id,draft);if(!ask('Replace draft allies and party control with '+p.name+'? The registry and live battle remain unchanged.'))return;loadParty(next);}),rowButton('Edit',display,()=>beginParty(p)),rowButton('Delete',display,()=>{if(ask('Delete saved party '+p.name+'? Characters are retained.'))save(deleteParty(doc,p.id),'Saved party deleted.')}));row.append(name,acts);pane.append(row);
 }
 const transfer=el('details','sc-details');transfer.append(el('summary','','Registry backup / import'));
 const raw=el('textarea','sc-edit-json');raw.rows=8;raw.value=state.raw??'';raw.setAttribute('aria-label','Roster JSON');raw.addEventListener('input',()=>state.raw=raw.value);
 transfer.append(el('p','sc-hint','Export the entire local registry and keep a copy. Import replaces only the roster after validation and confirmation.'),raw,btn('Export roster JSON',safe(()=>{const current=readRegistry(storage);raw.value=state.raw=JSON.stringify(current,null,2);report('Copy registry JSON to a safe place.')})),btn('Restore roster JSON',safe(()=>{const next=parseRegistry(raw.value);if(ask('Replace all saved roster characters and parties with this backup? Export your current roster first.'))save(next,'Registry restored. Existing battles and profiles unchanged.');})));
 pane.append(transfer);
}
