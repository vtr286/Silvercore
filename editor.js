import {sceneFromPreview,validateScene,validatePersonas} from './scene.js';
import {fieldCharacter} from './registry.js';
import {renderRoster} from './registry-ui.js';
import {profiles,saveProfile,deleteProfile} from './profiles.js';
import {encounterSetups,saveSetup,deleteSetup} from './setups.js';
import {mountAbilityDesigner} from './designer.js';
import {getScenario,SCENARIO_IDS} from './scenarios.js';
import {BIOMES,FAMILIES,DIFFICULTIES,SCALING_MODES,DEFAULT_CURVE,TERRAIN,CONDITIONS,TIMES,BOSS_COMPOSITIONS,generateEncounter,makeSeed} from './generator.js';
import {builtInAbilities,describeAbility,instantiateAbility,parseAbilityLibrary,readAbilityLibrary,writeAbilityLibrary,verifyTemplate,listAbilityLibraries,mergeAbilityLibrary,mergeAbilityDefinitions} from './abilities.js';
import {BESTIARY} from './bestiary.js';
import {parseIdentities,parseBestiary,readBestiary,writeBestiary,templateFromActor} from './identity.js';
import {blankActor,blankAbility,validateCustom,parseConfig,copyPartyCondition,MAX_ACTORS_PER_SIDE} from './encounter.js';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
const btn=(text,fn,cls='sc-secondary')=>{const n=el('button',cls,text);n.type='button';n.addEventListener('click',fn);return n};
const copy=o=>structuredClone(o);
export function createEditor(host,origin,callbacks){
 let draft=getScenario('STATUS'),mode='FULL_PARTY',picked=new Set(),pending=new Map(),expanded=new Set(),notice='',jsonOpen=true;
 let campaign='',namedRaw='[]',bestiaryRaw='[]',selectedTemplate=BESTIARY[0].id,customName='',customSpecies='',customLore='',customLevel=0,customOpen=true,bestiaryOpen=true;
 let studioTab='Encounter',transferRaw='',setupsOpen=false;const rosterUI={};let legacyOpen=false,overridesOpen=false;
 let abilityLibraryOpen=true,abilityScope='',abilitySearch='',abilityRaw='[]',customAbilities=[],chosenAbilities=new Map(),profileName='',setupName='';
 try{abilityScope=window.localStorage.getItem('silvercore.last-library')??'';if(abilityScope){customAbilities=readAbilityLibrary(window.localStorage,abilityScope);abilityRaw=JSON.stringify(customAbilities,null,2);}}catch(e){notice='Library could not auto-load: '+e.message;}
 let freshCombatForGenerator=true,generatorOpen=true,gen={biome:'FOREST',terrain:'AUTO',condition:'NATURAL',time:'DAY',bossComposition:'AUTO',family:'AUTO',difficulty:'NORMAL',scaling:'ADAPTIVE',curve:{...DEFAULT_CURVE},level:1,count:0,seed:''},preview=null,scene={},personas={};
 const currentPersonas=()=>validatePersonas(Object.fromEntries(Object.entries(personas).filter(([id])=>draft.actors.some(a=>a.id===id&&a.side==='ALLY'))),draft.actors);
 const rerender=()=>render();
 const field=(title,value,set,options)=>{const label=el('label','sc-edit-field');label.append(el('span','',title));
  const n=el(options?'select':'input');if(options){for(const v of options){const o=el('option','',v===null?'None':String(v));o.value=v===null?'__NONE__':String(v);n.append(o)}n.value=value===null?'__NONE__':String(value)}
  else{n.type=typeof value==='number'?'number':'text';if(n.type==='number'){n.min='0';n.step='any'}n.value=String(value??'')}
  n.addEventListener(options?'change':'input',()=>{set(options?(n.value==='__NONE__'?null:n.value):typeof value==='number'?(n.value.trim()===''?NaN:Number(n.value)):n.value)});
  label.append(n);return label;
 };
 const checkbox=(title,value,set)=>{const l=el('label','sc-edit-check'),n=el('input');n.type='checkbox';n.checked=value;n.addEventListener('change',()=>set(n.checked));l.append(n,el('span','',title));return l};
 const advanced=(title,obj,k,initial,expected)=>{const l=el('label','sc-edit-field');l.append(el('span','',title));const n=el('textarea','sc-edit-json');n.rows=3;n.value=pending.get(obj)?.[k]??JSON.stringify(obj[k]??initial,null,2);n.addEventListener('input',()=>{
  try{const parsed=JSON.parse(n.value);if(expected==='optional'&&parsed===null){delete obj[k]}else if(expected==='array'?!Array.isArray(parsed):!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('Invalid shape');if(!(expected==='optional'&&parsed===null))obj[k]=parsed;const m=pending.get(obj);if(m){delete m[k];if(!Object.keys(m).length)pending.delete(obj)}n.setAttribute('aria-invalid','false')}
  catch{pending.set(obj,{...pending.get(obj),[k]:n.value});n.setAttribute('aria-invalid','true')}
 });l.append(n);return l};
 const report=(msg)=>{notice=msg;message.textContent=msg;message.hidden=!msg};
 const control=()=>({mode,companionIds:mode==='HYBRID'?draft.actors.filter(a=>a.side==='ALLY'&&!a.player&&picked.has(a)).map(a=>a.id):[]});
 const verify=()=>{if(pending.size)throw new Error('Fix invalid JSON fields before continuing.');return validateCustom(draft,control())};
 const loadLibrary=()=>{const next=readAbilityLibrary(window.localStorage,abilityScope);customAbilities=next;abilityRaw=JSON.stringify(customAbilities,null,2);window.localStorage.setItem('silvercore.last-library',abilityScope.trim());};
 const mergeLibrary=(items,replace=false)=>{customAbilities=mergeAbilityLibrary(window.localStorage,abilityScope,items,{replace});abilityRaw=JSON.stringify(customAbilities,null,2);window.localStorage.setItem('silvercore.last-library',abilityScope.trim());};
 const clearRoster=()=>{picked.clear();pending.clear();expanded.clear();chosenAbilities.clear()};
 const loadSetup=(config,c,metadata={},preserveScene=false)=>{validateCustom(config,c);draft=copy(config);mode=c.mode;clearRoster();for(const a of draft.actors)if((c.companionIds??[]).includes(a.id))picked.add(a);preview=null;if(!preserveScene){scene=validateScene(metadata.scene??{});personas=validatePersonas(metadata.personas??{},draft.actors);}};
 let message;
 function render(){
  host.replaceChildren();
  const panes={},nav=el('nav','sc-nav sc-studio-nav');nav.setAttribute('aria-label','Studio sections');
  for(const name of ['Encounter','Characters','Enemies','Abilities','Bestiary','JSON']){
    const b=btn(name,()=>{if(rosterUI.busy){report('Wait for the shared registry request to finish.');return;}studioTab=name;render()},'sc-tab');b.setAttribute('aria-pressed',String(studioTab===name));nav.append(b);
    const pane=el('section','sc-studio-pane');pane.hidden=studioTab!==name;panes[name]=pane;
  }
  const content=el('div','sc-editor-scroll');content.append(...Object.values(panes));host.append(nav,content);
  const top=el('div','sc-editor-toolbar');
  for(const id of SCENARIO_IDS)top.append(btn('Load '+id,()=>{if(!globalThis.window?.confirm('Replace the editor draft with '+id+'?'))return;draft=getScenario(id);preview=null;scene={};personas={};clearRoster();notice='Preset loaded into the draft.';render()}));
  panes.Encounter.append(top,el('p','sc-hint','Edit a preset or import encounter JSON. Changes remain a draft until Start encounter.'));
  const setups=el('details','sc-details');setups.open=setupsOpen;setups.addEventListener('toggle',()=>setupsOpen=setups.open);setups.append(el('summary','','Reusable encounter setups'),el('p','sc-hint','Save the entire starting encounter: both sides, HP/MP, abilities, formation, opening, seed and control. Loading edits the draft only.'),field('Encounter setup name',setupName,v=>setupName=v));
  let savedSetups=[];try{savedSetups=encounterSetups(window.localStorage)}catch(e){setups.append(el('p','sc-hint',e.message))}
  setups.append(btn('Save encounter setup',()=>{try{verify();const name=setupName.trim(),exists= savedSetups.some(x=>x.name===name);if(exists&&!window.confirm('Replace saved encounter setup '+name+'?'))return;saveSetup(window.localStorage,{name,config:copy(draft),control:control(),scene:validateScene(scene),personas:currentPersonas()},{replace:exists});notice='Encounter setup saved locally.';render()}catch(e){report(e.message)}}));
  for(const p of savedSetups){const r=el('div','sc-editor-toolbar');r.append(el('strong','',p.name),btn('Load setup '+p.name,()=>{try{if(!window.confirm('Replace the entire editor draft with '+p.name+'?'))return;loadSetup(p.config,p.control,p);setupName=p.name;notice='Encounter setup loaded. Live battle unchanged.';render()}catch(e){report(e.message)}}),btn('Delete setup '+p.name,()=>{try{if(!window.confirm('Delete saved encounter setup '+p.name+'?'))return;deleteSetup(window.localStorage,p.name);notice='Saved setup deleted.';render()}catch(e){report(e.message)}}));setups.append(r)}
  if(origin.setup)setups.append(btn('Copy current encounter setup',()=>{try{if(!window.confirm('Copy the original encounter including starting HP/MP and enemy loadouts?'))return;const cfg=origin.setup.scenario==='CUSTOM'?origin.setup.config:getScenario(origin.setup.scenario);loadSetup(cfg,{mode:origin.setup.mode,companionIds:origin.setup.companionIds??[]},origin.setup);notice='Original encounter copied. Save or modify it before starting.';render()}catch(e){report(e.message)}}));
  panes.Encounter.append(setups);
  const basics=el('div','sc-edit-grid');
  basics.append(field('Encounter name',draft.name,v=>draft.name=v),field('Opening',draft.opening,v=>draft.opening=v,['STANDARD','PREEMPTIVE','AMBUSHED','FLANKING','ENCIRCLED']),field('Control mode',mode,v=>{mode=v;render()},['SOLO','FULL_PARTY','HYBRID']),checkbox('Use front/back formation',draft.formation,v=>draft.formation=v),field('Combat seed (blank = fixed default)',draft.combatSeed??'',v=>{if(v)draft.combatSeed=v;else delete draft.combatSeed}));
  const seedButtons=el('div','sc-editor-toolbar');
  seedButtons.append(btn('Fresh combat seed',()=>{draft.combatSeed=makeSeed();notice='New combat seed selected; stored with the encounter.';render()}),btn('Use fixed default seed',()=>{delete draft.combatSeed;notice='Fixed default combat seed selected.';render()}));
  panes.Encounter.append(basics,field('Location / scene name (optional)',scene.location??'',v=>scene.location=v),el('p','sc-hint',Object.entries(scene).filter(([k,v])=>k!=='location'&&v).map(([k,v])=>k+': '+v).join(' · ')||'No generated environment selected.'),seedButtons);
  const generate=el('details','sc-details sc-generator');generate.open=generatorOpen;generate.addEventListener('toggle',()=>generatorOpen=generate.open);
  generate.append(el('summary','','Generate encounter'),el('p','sc-hint','Uses the draft party exactly as entered. Edit HP/MP, stats and abilities in Characters first. Choose the environment and difficulty; the GM decides whether combat fits the story.'));
  const genFields=el('div','sc-edit-grid');
  genFields.append(field('Environment',gen.biome,v=>gen.biome=v,BIOMES),field('Local terrain',gen.terrain,v=>gen.terrain=v,TERRAIN),field('Condition',gen.condition,v=>gen.condition=v,CONDITIONS),field('Time',gen.time,v=>gen.time=v,TIMES),field('Boss composition (BOSS only)',gen.bossComposition,v=>gen.bossComposition=v,BOSS_COMPOSITIONS),field('Enemy family',gen.family,v=>gen.family=v,FAMILIES),field('Difficulty',gen.difficulty,v=>gen.difficulty=v,DIFFICULTIES),field('Party level (1–100)',gen.level,v=>gen.level=v),field('Enemy count (0 = Auto)',gen.count,v=>gen.count=v),field('Seed (blank = random)',gen.seed,v=>gen.seed=v));
  genFields.append(field('Enemy scaling',gen.scaling,v=>{gen.scaling=v;render()},SCALING_MODES));
  if(gen.scaling!=='ADAPTIVE'){
   genFields.append(field('Base HP/MP/offense/defense scale %',gen.curve.baseScale,v=>gen.curve.baseScale=v));
   if(gen.scaling==='LEVEL')genFields.append(field('HP growth % per level',gen.curve.hpGrowth,v=>gen.curve.hpGrowth=v),field('ATK/DEF growth % per level',gen.curve.statGrowth,v=>gen.curve.statGrowth=v),field('MP growth % per level',gen.curve.mpGrowth,v=>gen.curve.mpGrowth=v));
  }
  generate.append(el('p','sc-hint',gen.scaling==='ADAPTIVE'?'Adaptive: enemy stats based on party stats/readiness. Level affects relative difficulty and ability availability.':gen.scaling==='LEVEL'?'Level: independent level-1 role/species stats with linear growth; enemy level determines stats.':'Fixed: independent template profile and rank; level does not change numeric stats. Exact named stat overrides take priority.'),genFields,checkbox('Fresh combat seed for generated draft',freshCombatForGenerator,v=>freshCombatForGenerator=v));
  const named=el('details','sc-details');named.open=customOpen;named.addEventListener('toggle',()=>customOpen=named.open);
  named.append(el('summary','','Named / lorebook enemies'),el('p','sc-hint','Choose a mechanical template and keep the exact lorebook name. Optional level 0 = encounter level. A draft can contain up to six named enemies; use JSON for explicit family, role, stats or ability overrides.'));
  const naming=el('div','sc-edit-grid');
  naming.append(field('Exact name',customName,v=>customName=v),field('Species (optional)',customSpecies,v=>customSpecies=v),field('Mechanical template',selectedTemplate,v=>selectedTemplate=v,BESTIARY.map(t=>t.id)),field('Enemy level (0 = auto)',customLevel,v=>customLevel=v),field('Lore notes (optional)',customLore,v=>customLore=v));
  named.append(naming,btn('Add named enemy',()=>{try{const arr=parseIdentities(namedRaw);const entry={name:customName,template:selectedTemplate,...(customSpecies?{species:customSpecies}:{}),...(customLore?{lore:customLore}:{}),...(customLevel?{level:customLevel}:{})};arr.push(entry);namedRaw=JSON.stringify(parseIdentities(JSON.stringify(arr)),null,2);customName='';customSpecies='';customLore='';notice='Named enemy added to draft inputs.';render()}catch(e){report(e.message)}}));
  const namedBox=el('textarea','sc-edit-json');namedBox.rows=6;namedBox.value=namedRaw;namedBox.setAttribute('aria-label','Named enemy JSON');namedBox.addEventListener('input',()=>namedRaw=namedBox.value);
  named.append(namedBox,btn('Clear named enemies',()=>{namedRaw='[]';render()}));
  panes.Bestiary.append(named);
  const book=el('details','sc-details');book.open=bestiaryOpen;book.addEventListener('toggle',()=>bestiaryOpen=book.open);
  book.append(el('summary','','Campaign bestiary (local)'),el('p','sc-hint','Use a distinct campaign name to isolate reusable templates on this browser. Export/import JSON to transfer to another device. No campaign trackers are accessed.'),field('Campaign bestiary name',campaign,v=>campaign=v));
  const bookBox=el('textarea','sc-edit-json');bookBox.rows=6;bookBox.value=bestiaryRaw;bookBox.setAttribute('aria-label','Campaign bestiary JSON');bookBox.addEventListener('input',()=>bestiaryRaw=bookBox.value);
  const bookActions=el('div','sc-editor-toolbar');
  bookActions.append(btn('Load bestiary',()=>{try{bestiaryRaw=JSON.stringify(readBestiary(window.localStorage,campaign),null,2);notice='Bestiary loaded.';render()}catch(e){report(e.message)}}),btn('Save bestiary JSON',()=>{try{const entries=parseBestiary(bestiaryRaw);if(!window.confirm('Replace this named campaign bestiary on this browser?'))return;writeBestiary(window.localStorage,campaign,entries);report('Bestiary saved on this browser.')}catch(e){report(e.message)}}),btn('Add named inputs to bestiary',()=>{try{const current=readBestiary(window.localStorage,campaign),newEntries=parseIdentities(namedRaw);const merged=[...current];for(const e of newEntries){if(merged.some(x=>x.name.toLowerCase()===e.name.toLowerCase()))throw new Error('Already exists: '+e.name+'; edit bestiary JSON to replace.');merged.push(e)}if(!window.confirm('Save these named templates in the selected campaign bestiary?'))return;writeBestiary(window.localStorage,campaign,merged);bestiaryRaw=JSON.stringify(merged,null,2);notice='Templates saved.';render()}catch(e){report(e.message)}}),btn('Use bestiary entries as named inputs',()=>{try{namedRaw=JSON.stringify(parseIdentities(JSON.stringify(parseBestiary(bestiaryRaw))),null,2);customOpen=true;notice='Template inputs copied; generate to review.';render()}catch(e){report(e.message)}}));
  book.append(bookBox,bookActions,el('p','sc-hint','Export: Load bestiary and copy JSON. Import: paste JSON here, then Save bestiary JSON. To reuse a subset, copy up to six entries to Named enemy JSON.'));
  panes.Bestiary.append(book);
  generate.append(btn('Named enemies / bestiary',()=>{studioTab='Bestiary';render()}),el('p','sc-hint','Named enemy inputs in Bestiary are included when generating.'));
  const genButtons=el('div','sc-editor-toolbar');
  const generateDraft=(fresh)=>{try{
    if(pending.size)throw new Error('Fix invalid JSON fields before generating.');
    const chosenSeed=fresh?makeSeed():gen.seed;
    const result=generateEncounter(draft.actors.filter(a=>a.side==='ALLY'),{...gen,namedEnemies:parseIdentities(namedRaw),seed:chosenSeed,opening:draft.opening,formation:draft.formation});
    if(!globalThis.window?.confirm('Replace only the enemies in this editor draft? Your party and live encounter remain unchanged.'))return;
    gen.seed=result.preview.seed;preview=result.preview;scene=sceneFromPreview(result.preview);
    for(const a of draft.actors.filter(a=>a.side==='ENEMY')){expanded.delete(a);for(const b of a.abilities)expanded.delete(b)}
    draft={...draft,name:result.config.name,actors:[...draft.actors.filter(a=>a.side==='ALLY'),...result.config.actors.filter(a=>a.side==='ENEMY')]};
    if(freshCombatForGenerator)draft.combatSeed=makeSeed();
    notice='Generated enemy draft. Review and edit in Enemies; Start encounter is still required.';render();
  }catch(e){report(e.message)}};
  genButtons.append(btn('Generate enemy draft',()=>generateDraft(false),'sc-primary'),btn('Randomize seed and generate',()=>generateDraft(true)));
  generate.append(genButtons);
  if(preview){
    const summary=el('div','sc-generator-preview');summary.append(el('strong','','Generation snapshot · '+preview.difficulty+' · '+preview.biome+' · '+preview.scaling),el('p','sc-hint','Seed '+preview.seed+' · enemy level '+preview.enemyLevel+' · party readiness '+preview.readiness+'% (HP '+preview.partyHPPercent+'%, MP '+preview.partyMPPercent+'%). Snapshot reflects generation, not later edits.'));
    for(const unit of preview.enemies){const row=el('div','sc-generator-unit');row.append(el('strong','',unit.name+' · '+unit.family+' · '+unit.rank+' · Lv '+unit.level),el('div','sc-hint',unit.species+' · '+unit.variant+' · '+unit.role+' · '+unit.origin),el('div','sc-hint',unit.row+' · '+unit.roundActions+' slot(s)/round'+(unit.resolve?' · Resolve':'')+' · HP '+unit.hp+' · MP '+unit.mp+' · ATK '+unit.atk+' · MATK '+unit.matk+' · DEF '+unit.def+' · MDEF '+unit.mdef+' · SPD '+unit.spd),el('div','sc-hint',unit.abilities.join(' · ')));summary.append(row)}
    if(preview.probes.length){
      summary.append(el('strong','','Estimated threat: '+preview.threat+' · '+preview.enemySlots+' enemy slots/round'));
      for(const p of preview.probes)summary.append(el('p','sc-hint',p.policy+' · '+p.outcome+' · R'+p.round+' · '+p.actions+' actions · '+p.alliesDown+' down · '+p.partyHPPercent+'% starting HP · '+(p.partyMPPercent??'—')+'% starting MP · enemy damage '+p.enemyDamage));
      summary.append(el('p','sc-hint','Two bounded sample policies, not win probabilities. Automatic adjustment: '+preview.adjustment));
    }
    for(const warning of preview.warnings)summary.append(el('p','sc-hint',warning));generate.append(summary);
  }
  panes.Encounter.append(generate);
  const library=el('details','sc-details');library.open=abilityLibraryOpen;library.addEventListener('toggle',()=>abilityLibraryOpen=library.open);
  library.append(el('summary','','Ability library'));
  const libraryFields=el('div','sc-library-fields'),libraryControls=el('div','sc-library-actions'),listTools=el('div','sc-library-list-tools');
  libraryFields.append(field('Ability library name',abilityScope,v=>abilityScope=v));
  library.append(libraryFields,libraryControls,listTools);
  listTools.append(btn('Design new ability',()=>{try{
    const current=parseAbilityLibrary(abilityRaw);
    mountAbilityDesigner(host,{initial:blankAbility('DAMAGE',[...builtInAbilities(),...current]),onCancel:render,onApply:b=>{
      if([...builtInAbilities(),...current].some(x=>x.id===b.id))throw new Error('Choose a unique ability ID.');
      customAbilities=parseAbilityLibrary(JSON.stringify([...current,b]));abilityRaw=JSON.stringify(customAbilities,null,2);notice='Ability available in Party and Enemies. Save the named library to reuse it.';render();
    }});
  }catch(e){report(e.message)}},'sc-primary'));
  const libraryList=el('div','sc-library-list');
  const search=el('input','sc-library-search');search.type='search';search.placeholder='Search abilities…';search.value=abilitySearch;search.setAttribute('aria-label','Search abilities');
  listTools.append(search);
  const count=el('div','sc-hint sc-library-count');count.setAttribute('aria-live','polite');
  const rowAction=(label,b,fn)=>{const a=btn(label,fn);a.setAttribute('aria-label',label+' '+b.name);a.title=label+' '+b.name;return a};
  function renderLibraryRows(){
    libraryList.replaceChildren();
    const q=abilitySearch.trim().toLowerCase(),matches=customAbilities.filter(b=>!q||[b.name,b.id].some(v=>v.toLowerCase().includes(q)));
    count.textContent=q?matches.length+' of '+customAbilities.length+' custom abilities':customAbilities.length+' custom '+(customAbilities.length===1?'ability':'abilities');
    if(!matches.length)libraryList.append(el('p','sc-hint',q?'No matching abilities.':'No custom abilities yet.'));
    for(const b of matches){
    const row=el('div','sc-library-row'),name=el('div','sc-library-name'),actions=el('div','sc-library-actions');
    const heading=el('strong','',b.name);heading.title=b.name;name.append(heading,el('div','sc-library-meta',b.kind+' · '+b.mpCost+' MP'));
    row.append(name,actions);
    actions.append(rowAction('Edit',b,()=>{try{
      const current=parseAbilityLibrary(abilityRaw),original=current.find(x=>x.id===b.id);if(!original)throw new Error('Validate the JSON first.');
      mountAbilityDesigner(host,{initial:original,onCancel:render,onApply:next=>{
        if(current.some(x=>x.id===next.id&&x.id!==original.id))throw new Error('Duplicate ability ID.');
        customAbilities=parseAbilityLibrary(JSON.stringify(current.map(x=>x.id===original.id?next:x)));abilityRaw=JSON.stringify(customAbilities,null,2);notice='Library draft updated. Existing actor copies are unchanged.';render();
      }});
    }catch(e){report(e.message)}}));actions.append(rowAction('Save',b,()=>{try{const existing=readAbilityLibrary(window.localStorage,abilityScope).find(x=>x.id===b.id);if(existing&&!window.confirm('Replace saved '+b.name+'?'))return;mergeAbilityLibrary(window.localStorage,abilityScope,[b],{replace:!!existing});window.localStorage.setItem('silvercore.last-library',abilityScope.trim());notice='Individual ability saved.';render()}catch(e){report(e.message)}}),rowAction('Delete',b,()=>{try{const remaining=parseAbilityLibrary(abilityRaw).filter(x=>x.id!==b.id);if(!window.confirm('Remove '+b.name+' from draft and named library, if saved? Actor copies remain unchanged.'))return;if(abilityScope.trim()){const saved=readAbilityLibrary(window.localStorage,abilityScope);if(saved.some(x=>x.id===b.id))writeAbilityLibrary(window.localStorage,abilityScope,saved.filter(x=>x.id!==b.id));}customAbilities=remaining;abilityRaw=JSON.stringify(customAbilities,null,2);notice='Ability removed.';render()}catch(e){report(e.message)}}));libraryList.append(row);
    }
  }
  search.addEventListener('input',()=>{abilitySearch=search.value;renderLibraryRows()});
  renderLibraryRows();
  library.append(count,libraryList,el('p','sc-hint','Actor copies are independent. Built-in abilities are available in actor editors.'));
  const libText=el('textarea','sc-edit-json');libText.rows=8;libText.value=abilityRaw;libText.setAttribute('aria-label','Ability library JSON');libText.addEventListener('input',()=>abilityRaw=libText.value);const libJSON=el('details','sc-details');libJSON.append(el('summary','','Advanced library JSON'),libText);
  const libActions=el('div','sc-editor-toolbar');
  libActions.append(btn('Load ability library',()=>{try{if(!window.confirm('Load named library? Unsaved library draft changes will be discarded.'))return;loadLibrary();notice='Ability library loaded.';render()}catch(e){report(e.message)}}),btn('Validate and use ability JSON',()=>{try{customAbilities=parseAbilityLibrary(abilityRaw);abilityRaw=JSON.stringify(customAbilities,null,2);notice=customAbilities.length+' custom abilities available in actor editors.';render()}catch(e){report(e.message)}}),btn('Save ability library JSON',()=>{try{const next=parseAbilityLibrary(abilityRaw);if(!window.confirm('Merge this draft into the named library? Existing different definitions are protected.'))return;mergeLibrary(next);notice='Ability library saved locally.';render()}catch(e){report(e.message)}}),btn('Copy built-in definitions into JSON',()=>{if(!window.confirm('Replace the current ability JSON text with the 20 built-in examples?'))return;abilityRaw=JSON.stringify(builtInAbilities(),null,2);render()}));
  libJSON.append(libActions,el('p','sc-hint','Export: copy JSON after loading. Import: paste JSON then validate or save. Each actor has its own ability proficiency. Existing ability IDs are never replaced automatically.'));
  libraryControls.append(btn('Load saved library',()=>{try{if(!window.confirm('Load named library? Unsaved library draft changes will be discarded.'))return;loadLibrary();notice='Ability library loaded.';render()}catch(e){report(e.message)}}),btn('Save current library',()=>{try{const next=parseAbilityLibrary(abilityRaw);if(!window.confirm('Merge this draft into the named library? Existing different definitions are protected.'))return;mergeLibrary(next);notice='Ability library saved locally.';render()}catch(e){report(e.message)}}));
  libraryControls.append(btn('Merge saved library into draft',()=>{try{const next=mergeAbilityDefinitions(parseAbilityLibrary(abilityRaw),readAbilityLibrary(window.localStorage,abilityScope));customAbilities=next;abilityRaw=JSON.stringify(next,null,2);notice='Saved abilities merged into draft. No saved definitions changed.';render()}catch(e){report(e.message)}}));
  library.append(libJSON);
  panes.Abilities.append(library);
  const names=listAbilityLibraries(window.localStorage);
  if(names.length)libraryFields.append(field('Choose saved library',names.includes(abilityScope)?abilityScope:'',v=>{if(!v)return;if(!window.confirm('Load this library? Unsaved library draft changes will be discarded.'))return;abilityScope=v;try{loadLibrary();notice='Ability library loaded.';render()}catch(e){report(e.message)}},['',...names]));
  const profile=el('details','sc-details');profile.open=legacyOpen;profile.addEventListener('toggle',()=>legacyOpen=profile.open);profile.append(el('summary','','Legacy profiles & previous encounter'),el('p','sc-hint','Save starting HP/MP, stats, abilities and control settings. Loading replaces allies only, not enemies or active combat.'),field('Party profile name',profileName,v=>profileName=v));
  let saved=[];try{saved=profiles(window.localStorage)}catch(e){profile.append(el('p','sc-hint',e.message))}
  profile.append(btn('Save party profile',()=>{try{if(pending.size)throw new Error('Fix invalid JSON fields first.');const name=profileName.trim();if(saved.some(x=>x.name===name)&&!window.confirm('Replace this party profile?'))return;
    saveProfile(window.localStorage,{name,actors:copy(draft.actors.filter(a=>a.side==='ALLY')),formation:draft.formation,control:control()});notice='Party profile saved.';render()}catch(e){report(e.message)}}));
  for(const p of saved){const r=el('div','sc-editor-toolbar');r.append(el('strong','',p.name),btn('Load '+p.name,()=>{try{if(!window.confirm('Replace draft allies with '+p.name+'?'))return;
    const updated={...draft,formation:p.formation,actors:[...copy(p.actors),...draft.actors.filter(a=>a.side==='ENEMY')]};validateCustom(updated,p.control);draft=updated;personas={};mode=p.control.mode;clearRoster();for(const a of draft.actors)if(p.control.companionIds.includes(a.id))picked.add(a);preview=null;notice='Party profile loaded.';render()}catch(e){report(e.message)}}),btn('Delete '+p.name,()=>{if(window.confirm('Delete this saved profile?')){try{deleteProfile(window.localStorage,p.name);render()}catch(e){report(e.message)}}}));profile.append(r);}
  if(origin.setup){profile.append(btn('Use current encounter starting party',()=>{try{if(!window.confirm('Copy the current encounter’s original starting allies (not current combat HP/MP)?'))return;
    const cfg=origin.setup.scenario==='CUSTOM'?origin.setup.config:getScenario(origin.setup.scenario);const next={...draft,formation:cfg.formation,actors:[...copy(cfg.actors.filter(a=>a.side==='ALLY')),...draft.actors.filter(a=>a.side==='ENEMY')]};const c={mode:origin.setup.mode,companionIds:origin.setup.companionIds??[]};validateCustom(next,c);draft=next;personas=copy(origin.setup.personas??{});mode=c.mode;clearRoster();for(const a of draft.actors)if(c.companionIds.includes(a.id))picked.add(a);notice='Original party loadout copied.';render()}catch(e){report(e.message)}}));}
  if(origin.setup&&origin.partyCondition){profile.append(btn('Carry current party HP/MP',()=>{try{
    if(!window.confirm('Copy the original party loadouts with current HP/MP? Temporary states and cooldowns are not carried.'))return;
    const cfg=origin.setup.scenario==='CUSTOM'?origin.setup.config:getScenario(origin.setup.scenario);
    const next={...draft,formation:cfg.formation,actors:[...copyPartyCondition(cfg,origin.partyCondition),...draft.actors.filter(a=>a.side==='ENEMY')]};const c={mode:origin.setup.mode,companionIds:origin.setup.companionIds??[]};
    validateCustom(next,c);draft=next;personas=copy(origin.setup.personas??{});mode=c.mode;clearRoster();for(const a of draft.actors)if(c.companionIds.includes(a.id))picked.add(a);preview=null;notice='Party copied with current HP/MP. Review before starting.';render()
  }catch(e){report(e.message)}}));}
  const templates=[...builtInAbilities().map(x=>({key:'Built-in · '+x.name+' ('+x.id+')',ability:x})),...customAbilities.map(x=>({key:'Custom · '+x.name+' ('+x.id+')',ability:x}))];
  const ensureClean=()=>{if(pending.size)throw new Error('Fix invalid JSON fields before replacing the draft.');};
  const getAlly=id=>{const a=draft.actors.find(x=>x.side==='ALLY'&&x.id===id);if(!a)throw new Error('Ally is no longer fielded.');return a};
  const withdrawMember=(id,rerender=true)=>{const a=getAlly(id);delete personas[id];draft.actors=draft.actors.filter(x=>x!==a);picked.delete(a);expanded.delete(a);chosenAbilities.delete(a);pending.delete(a);for(const b of a.abilities){pending.delete(b);expanded.delete(b)};const remaining=draft.actors.filter(x=>x.side==='ALLY');if(remaining.length&&!remaining.some(x=>x.player)){remaining[0].player=true;picked.delete(remaining[0])}preview=null;if(rerender)render()};
  if(studioTab==='Characters')renderRoster(panes.Characters,{state:rosterUI,storage:window.localStorage,field,checkbox,render,report,host,templates,draft,control,verify,ensureClean,
    loadParty:next=>{loadSetup(next.config,next.control,{},true);personas={};for(const a of draft.actors.filter(a=>a.side==='ALLY')){const c=rosterUI.doc?.characters.find(c=>c.id===a.id);if(c?.persona)personas[a.id]=copy(c.persona);}notice='Saved lineup copied into encounter draft. Registry unchanged.';render()},
    fieldMember:(registry,id)=>{const next=fieldCharacter(registry,id,draft);draft.actors.push(next.actors.at(-1));const c=registry.characters.find(c=>c.id===id);if(c?.persona)personas[id]=copy(c.persona);else delete personas[id];preview=null;notice='Character fielded as a separate combat snapshot.';render()},
    withdrawMember,
    clearMembers:()=>{for(const a of draft.actors.filter(a=>a.side==='ALLY'))withdrawMember(a.id,false);notice='Fielded party cleared. Saved characters unchanged.';render()},
    setPrimary:id=>{const a=getAlly(id);draft.actors.forEach(x=>x.player=x===a);picked.delete(a);preview=null;render()},
    setFormation:v=>{draft.formation=v;preview=null;render()},
    setMode:v=>{mode=v;preview=null;render()},
    setRow:(id,v)=>{getAlly(id).row=v;preview=null;render()},
    setCompanion:(id,v)=>{const a=getAlly(id);v?picked.add(a):picked.delete(a);render()}
  });
  const rosterEditing=!!(rosterUI.char||rosterUI.party||rosterUI.busy);
  if(!rosterEditing)panes.Characters.append(profile);
  for(const side of ['ALLY','ENEMY']){
   const group=el('section','sc-editor-group'),head=el('div','sc-editor-toolbar');const units=draft.actors.filter(a=>a.side===side);
   head.append(el('strong','',side==='ALLY'?'Temporary encounter snapshots ('+units.length+')':'Enemies ('+units.length+')'));
   const add=btn(side==='ALLY'?'Add ally':'Add enemy',()=>{const unit=blankActor(side,draft.actors);draft.actors.push(unit);expanded.add(unit);render()});add.disabled=units.length>=MAX_ACTORS_PER_SIDE;head.append(add);group.append(head);
   for(const a of units){
    const card=el('details','sc-editor-actor');card.open=expanded.has(a);card.addEventListener('toggle',()=>card.open?expanded.add(a):expanded.delete(a));
    const sum=el('summary','',a.name+' · '+a.id+(a.player?' · Primary':''));card.append(sum);
    const grid=el('div','sc-edit-grid');grid.append(field('ID',a.id,v=>a.id=v),field('Name',a.name,v=>a.name=v),field('Row',a.row,v=>a.row=v,['FRONT','BACK']));
    for(const [k,title] of [['hp','Current HP'],['maxHP','Max HP'],['mp','Current MP'],['maxMP','Max MP'],['atk','ATK'],['matk','MATK'],['def','DEF'],['mdef','MDEF'],['spd','SPD'],['per','PER'],['grd','GRD'],['guardProficiency','Guard proficiency'],['wis','WIS'],['healBonus','Healing bonus']])grid.append(field(title,a[k],v=>a[k]=v));
    if(side==='ENEMY')grid.append(field('Rank',a.rank??'NORMAL',v=>a.rank=v,['NORMAL','ELITE','BOSS']),field('Actions per round (1–3)',a.roundActions??1,v=>a.roundActions=v),checkbox('Resolve after disabled turn',a.resolve??false,v=>a.resolve=v));
    if(a.identity){const tag=el('p','sc-hint',a.identity.family+' · '+a.identity.species+' · '+a.identity.variant+' · '+a.identity.role+' · Lv '+a.identity.level+' · '+a.identity.origin);tag.title=a.identity.lore??'Species describes identity; role describes combat behavior. Level is the generation or explicitly supplied level.';card.append(tag);}
    card.append(grid);
    if(side==='ENEMY'&&a.identity)card.append(btn('Save exact enemy to campaign bestiary',()=>{try{verify();const template=templateFromActor(a),entries=readBestiary(window.localStorage,campaign);if(entries.some(x=>x.name.toLowerCase()===template.name.toLowerCase()))throw new Error('Template already exists; edit bestiary JSON to replace.');if(!window.confirm('Save this exact edited enemy definition to '+campaign+'?'))return;entries.push(template);writeBestiary(window.localStorage,campaign,entries);bestiaryRaw=JSON.stringify(entries,null,2);report('Exact enemy definition saved locally.');}catch(e){report(e.message)}}));
    if(side==='ALLY'){
      const primary=btn(a.player?'Primary player':'Set as primary',()=>{draft.actors.forEach(x=>x.player=x===a);picked.delete(a);render()});primary.disabled=a.player;card.append(primary);
      if(mode==='HYBRID'&&!a.player)card.append(checkbox('Player controls this companion',picked.has(a),v=>v?picked.add(a):picked.delete(a)));
    }
    card.append(advanced('Affinities (JSON object)',a,'affinities',{},'object'),advanced('Status susceptibilities (JSON object)',a,'susceptibilities',{},'object'));
    const abilityHead=el('div','sc-editor-toolbar');abilityHead.append(el('strong','','Abilities'));
    for(const kind of ['DAMAGE','HEAL','STATUS']){const addSkill=btn('+ '+kind,()=>{const skill=blankAbility(kind,a.abilities);a.abilities.push(skill);expanded.add(a);expanded.add(skill);render()});addSkill.disabled=a.abilities.length>=30;abilityHead.append(addSkill)}card.append(abilityHead);
    const templateList=el('div','sc-edit-grid');
    const chosen=templates.find(x=>x.key===chosenAbilities.get(a))??templates[0];
    templateList.append(field('Library ability',chosen.key,v=>{chosenAbilities.set(a,v);expanded.add(a);render()},templates.map(x=>x.key)));
    const desc=el('p','sc-hint',describeAbility(chosen.ability));desc.title=describeAbility(chosen.ability);
    const addTemplate=btn('Add library ability',()=>{try{if(a.abilities.length>=30)throw new Error('Actor ability limit reached.');if(a.abilities.some(x=>x.id===chosen.ability.id))throw new Error('This actor already has that ability ID.');const skill=instantiateAbility(chosen.ability);a.abilities.push(skill);expanded.add(a);expanded.add(skill);notice='Ability copied into '+a.name+' draft.';render()}catch(e){report(e.message)}});
    card.append(templateList,desc,addTemplate);
    for(const b of a.abilities){
      const section=el('details','sc-editor-ability');section.open=expanded.has(b);section.addEventListener('toggle',()=>section.open?expanded.add(b):expanded.delete(b));section.append(el('summary','',b.name+' · '+b.kind));
      section.append(btn('Edit ability visually',()=>{try{
        if(pending.has(b))throw new Error('Fix invalid JSON fields before opening designer.');
        mountAbilityDesigner(host,{initial:b,heading:'Design · '+b.name,onCancel:render,onApply:next=>{
          if(a.abilities.some(x=>x!==b&&x.id===next.id))throw new Error('Duplicate ability ID on this actor.');
          a.abilities[a.abilities.indexOf(b)]=next;expanded.delete(b);expanded.add(next);expanded.add(a);notice='Ability draft updated.';render();
        }});
      }catch(e){report(e.message)}},'sc-primary'));
      const raw=el('details','sc-details');raw.append(el('summary','','Advanced fields / JSON'));
      const fields=el('div','sc-edit-grid');fields.append(field('ID',b.id,v=>b.id=v),field('Name',b.name,v=>b.name=v),field('MP cost',b.mpCost,v=>b.mpCost=v),field('Power',b.power,v=>b.power=v),field('Proficiency',b.proficiency,v=>b.proficiency=v),field('Description',b.description??'',v=>b.description=v),field('Cooldown (full rounds)',b.cooldown??0,v=>b.cooldown=v),checkbox('Spell (blocked by Silence)',b.spell??(b.kind==='HEAL'||b.category==='MAGICAL'),v=>b.spell=v));
      if(b.kind==='DAMAGE')fields.append(field('Category',b.category,v=>b.category=v,['PHYSICAL','MAGICAL']),field('Form',b.form,v=>b.form=v,[null,'SLASH','PIERCE','BLUNT']),field('Element',b.element,v=>b.element=v,[null,'FIRE','WATER','ICE','WIND','EARTH','LIGHTNING','LIGHT','DARK','ARCANE']),field('Range',b.range,v=>b.range=v,['MELEE','RANGED','MAGIC']),field('Hits',b.hits,v=>b.hits=v),checkbox('Explicit thaw on HP hit',b.thaw??false,v=>b.thaw=v));
      if(b.kind==='STATUS')fields.append(field('Target',b.targetSide,v=>b.targetSide=v,['ALLY','ENEMY','SELF']),field('Range',b.range,v=>b.range=v,['MELEE','RANGED','MAGIC']));
      fields.append(field('Target mode',b.targetMode??'SINGLE',v=>{b.targetMode=v;if(v!=='SELECTED')delete b.maxTargets;render()},['SINGLE','SELECTED','ROW','ALL','SELF']));
      if(b.targetMode==='SELECTED')fields.append(field('Maximum selected targets',b.maxTargets??2,v=>b.maxTargets=v));
      raw.append(fields,advanced('Requirements (JSON condition or null)',b,'requirements',null,'optional'));if(b.kind!=='STATUS')raw.append(advanced('Conditional power modifiers (JSON array)',b,'powerModifiers',[],'array'));raw.append(advanced('Effects (JSON array; status, resource or removal)',b,'effects',[],'array'));section.append(raw,btn('Save ability to library',()=>{try{if(pending.has(b))throw new Error('Fix invalid effect JSON.');const template=verifyTemplate({...b,proficiency:0});const entries=readAbilityLibrary(window.localStorage,abilityScope);if(entries.some(x=>x.id===template.id))throw new Error('Ability ID already exists. Edit library JSON to replace.');if(!window.confirm('Save this definition to '+abilityScope+'?'))return;entries.push(template);const combined=mergeAbilityDefinitions(parseAbilityLibrary(abilityRaw),entries);writeAbilityLibrary(window.localStorage,abilityScope,entries);customAbilities=combined;try{window.localStorage.setItem('silvercore.last-library',abilityScope.trim());}catch{}abilityRaw=JSON.stringify(customAbilities,null,2);abilityLibraryOpen=true;notice='Ability saved to library without character proficiency.';render()}catch(e){report(e.message)}}),btn('Remove ability',()=>{a.abilities=a.abilities.filter(x=>x!==b);pending.delete(b);render()}));card.append(section);
    }
    card.append(btn('Remove character',()=>{if(side==='ALLY'){withdrawMember(a.id);return}draft.actors=draft.actors.filter(x=>x!==a);picked.delete(a);pending.delete(a);for(const b of a.abilities)pending.delete(b);render()}));group.append(card);
   }
   if(side==='ALLY'){if(!rosterEditing){const advanced=el('details','sc-details');advanced.open=overridesOpen;advanced.addEventListener('toggle',()=>overridesOpen=advanced.open);advanced.append(el('summary','','Advanced encounter-only overrides'),el('p','sc-hint','Edit a temporary combat snapshot or add a guest ally. These changes never edit saved characters, even if locked.'),group);panes.Characters.append(advanced)}}else panes.Enemies.append(group);
  }
  const transfer=el('details','sc-details');transfer.open=jsonOpen;transfer.addEventListener('toggle',()=>jsonOpen=transfer.open);transfer.append(el('summary','','Import / export encounter JSON'));
  const box=el('textarea','sc-edit-json');box.rows=12;box.value=transferRaw;box.addEventListener('input',()=>transferRaw=box.value);box.setAttribute('aria-label','Encounter JSON');
  transfer.append(box,btn('Export draft',()=>{try{verify();box.value=transferRaw=JSON.stringify(draft,null,2);report('Copy the JSON to reuse this encounter.')}catch(e){report(e.message)}}),btn('Import JSON',()=>{try{const next=parseConfig(box.value);if(!globalThis.window?.confirm('Replace editor draft with this JSON?'))return;draft=next;preview=null;scene={};personas={};clearRoster();notice='JSON imported.';render()}catch(e){report(e.message)}}));panes.JSON.append(transfer);
  message=el('p','sc-notice',notice);message.hidden=!notice;host.append(message);
  const footer=el('div','sc-editor-toolbar sc-studio-footer');footer.hidden=studioTab==='Characters'&&rosterEditing;
  footer.append(btn('Validate draft',()=>{try{const s=verify().state();report('Valid · '+s.actors.length+' actors · First turn: '+s.next+' ('+s.nextController+')')}catch(e){report(e.message)}}),btn('Start encounter',()=>{
   try{if(rosterEditing)throw new Error('Save or cancel the open roster edit before starting an encounter.');verify();const confirmed=!origin.existing||globalThis.window?.confirm('Replace the current encounter and discard its combat checkpoints? Chat messages will remain.');if(!confirmed)return;
    const result=callbacks.start({...origin,scenario:'CUSTOM',config:copy(draft),...control(),scene:validateScene(scene),personas:currentPersonas(),confirm:true});if(!result.ok)throw new Error(result.message);callbacks.done();
   }catch(e){report(e.message)}
  },'sc-primary'));host.append(footer);
 }
 render();
}
