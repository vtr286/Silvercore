import {getScenario,SCENARIO_IDS} from './scenarios.js';
import {BIOMES,FAMILIES,DIFFICULTIES,TERRAIN,CONDITIONS,TIMES,BOSS_COMPOSITIONS,generateEncounter,makeSeed} from './generator.js';
import {blankActor,blankAbility,validateCustom,parseConfig,MAX_ACTORS_PER_SIDE} from './encounter.js';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
const btn=(text,fn,cls='sc-secondary')=>{const n=el('button',cls,text);n.type='button';n.addEventListener('click',fn);return n};
const copy=o=>structuredClone(o);
export function createEditor(host,origin,callbacks){
 let draft=getScenario('STATUS'),mode='FULL_PARTY',picked=new Set(),pending=new Map(),expanded=new Set(),notice='',jsonOpen=false;
 let generatorOpen=true,gen={biome:'FOREST',terrain:'AUTO',condition:'NATURAL',time:'DAY',bossComposition:'AUTO',family:'AUTO',difficulty:'NORMAL',level:1,count:0,seed:''},preview=null;
 const rerender=()=>render();
 const field=(title,value,set,options)=>{const label=el('label','sc-edit-field');label.append(el('span','',title));
  const n=el(options?'select':'input');if(options){for(const v of options){const o=el('option','',v===null?'None':String(v));o.value=v===null?'__NONE__':String(v);n.append(o)}n.value=value===null?'__NONE__':String(value)}
  else{n.type=typeof value==='number'?'number':'text';if(n.type==='number'){n.min='0';n.step='any'}n.value=String(value??'')}
  n.addEventListener(options?'change':'input',()=>{set(options?(n.value==='__NONE__'?null:n.value):typeof value==='number'?(n.value.trim()===''?NaN:Number(n.value)):n.value)});
  label.append(n);return label;
 };
 const checkbox=(title,value,set)=>{const l=el('label','sc-edit-check'),n=el('input');n.type='checkbox';n.checked=value;n.addEventListener('change',()=>set(n.checked));l.append(n,el('span','',title));return l};
 const advanced=(title,obj,k,initial,expected)=>{const l=el('label','sc-edit-field');l.append(el('span','',title));const n=el('textarea','sc-edit-json');n.rows=3;n.value=pending.get(obj)?.[k]??JSON.stringify(obj[k]??initial,null,2);n.addEventListener('input',()=>{
  try{const parsed=JSON.parse(n.value);if(expected==='array'?!Array.isArray(parsed):!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('Invalid shape');obj[k]=parsed;const m=pending.get(obj);if(m){delete m[k];if(!Object.keys(m).length)pending.delete(obj)}n.setAttribute('aria-invalid','false')}
  catch{pending.set(obj,{...pending.get(obj),[k]:n.value});n.setAttribute('aria-invalid','true')}
 });l.append(n);return l};
 const report=(msg)=>{notice=msg;message.textContent=msg;message.hidden=!msg};
 const control=()=>({mode,companionIds:mode==='HYBRID'?draft.actors.filter(a=>a.side==='ALLY'&&!a.player&&picked.has(a)).map(a=>a.id):[]});
 const verify=()=>{if(pending.size)throw new Error('Fix invalid JSON fields before continuing.');return validateCustom(draft,control())};
 const clearRoster=()=>{picked.clear();pending.clear();expanded.clear()};
 let message;
 function render(){
  host.replaceChildren();
  const top=el('div','sc-editor-toolbar');
  for(const id of SCENARIO_IDS)top.append(btn('Load '+id,()=>{if(!globalThis.window?.confirm('Replace the editor draft with '+id+'?'))return;draft=getScenario(id);preview=null;clearRoster();notice='Preset loaded into the draft.';render()}));
  host.append(top,el('p','sc-hint','Edit a preset or import encounter JSON. Changes remain a draft until Start encounter.'));
  const basics=el('div','sc-edit-grid');
  basics.append(field('Encounter name',draft.name,v=>draft.name=v),field('Opening',draft.opening,v=>draft.opening=v,['STANDARD','PREEMPTIVE','AMBUSHED','FLANKING','ENCIRCLED']),field('Control mode',mode,v=>{mode=v;render()},['SOLO','FULL_PARTY','HYBRID']),checkbox('Use front/back formation',draft.formation,v=>draft.formation=v));
  host.append(basics);
  const generate=el('details','sc-details sc-generator');generate.open=generatorOpen;generate.addEventListener('toggle',()=>generatorOpen=generate.open);
  generate.append(el('summary','','Generate encounter'),el('p','sc-hint','Uses the draft party exactly as entered. Edit its HP/MP, stats and abilities below first. Choose the environment and difficulty; the GM decides whether combat fits the story.'));
  const genFields=el('div','sc-edit-grid');
  genFields.append(field('Environment',gen.biome,v=>gen.biome=v,BIOMES),field('Local terrain',gen.terrain,v=>gen.terrain=v,TERRAIN),field('Condition',gen.condition,v=>gen.condition=v,CONDITIONS),field('Time',gen.time,v=>gen.time=v,TIMES),field('Boss composition (BOSS only)',gen.bossComposition,v=>gen.bossComposition=v,BOSS_COMPOSITIONS),field('Enemy family',gen.family,v=>gen.family=v,FAMILIES),field('Difficulty',gen.difficulty,v=>gen.difficulty=v,DIFFICULTIES),field('Party level (1–100)',gen.level,v=>gen.level=v),field('Enemy count (0 = Auto)',gen.count,v=>gen.count=v),field('Seed (blank = random)',gen.seed,v=>gen.seed=v));
  generate.append(genFields);
  const genButtons=el('div','sc-editor-toolbar');
  const generateDraft=(fresh)=>{try{
    if(pending.size)throw new Error('Fix invalid JSON fields before generating.');
    const chosenSeed=fresh?makeSeed():gen.seed;
    const result=generateEncounter(draft.actors.filter(a=>a.side==='ALLY'),{...gen,seed:chosenSeed,opening:draft.opening,formation:draft.formation});
    if(!globalThis.window?.confirm('Replace only the enemies in this editor draft? Your party and live encounter remain unchanged.'))return;
    gen.seed=result.preview.seed;preview=result.preview;
    for(const a of draft.actors.filter(a=>a.side==='ENEMY')){expanded.delete(a);for(const b of a.abilities)expanded.delete(b)}
    draft={...draft,name:result.config.name,actors:[...draft.actors.filter(a=>a.side==='ALLY'),...result.config.actors.filter(a=>a.side==='ENEMY')]};
    notice='Generated enemy draft. Review and edit below; Start encounter is still required.';render();
  }catch(e){report(e.message)}};
  genButtons.append(btn('Generate enemy draft',()=>generateDraft(false),'sc-primary'),btn('Randomize seed and generate',()=>generateDraft(true)));
  generate.append(genButtons);
  if(preview){
    const summary=el('div','sc-generator-preview');summary.append(el('strong','','Generation snapshot · '+preview.difficulty+' · '+preview.biome),el('p','sc-hint','Seed '+preview.seed+' · enemy level '+preview.enemyLevel+' · party readiness '+preview.readiness+'% (HP '+preview.partyHPPercent+'%, MP '+preview.partyMPPercent+'%). Snapshot reflects generation, not later edits.'));
    for(const unit of preview.enemies){const row=el('div','sc-generator-unit');row.append(el('strong','',unit.name+' · '+unit.family+' · '+unit.rank+' · Lv '+unit.level),el('div','sc-hint',unit.row+' · '+unit.roundActions+' slot(s)/round'+(unit.resolve?' · Resolve':'')+' · HP '+unit.hp+' · MP '+unit.mp+' · ATK '+unit.atk+' · MATK '+unit.matk+' · DEF '+unit.def+' · MDEF '+unit.mdef+' · SPD '+unit.spd),el('div','sc-hint',unit.abilities.join(' · ')));summary.append(row)}
    if(preview.probes.length){
      summary.append(el('strong','','Local balance probe · '+preview.enemySlots+' enemy slots/round'));
      for(const p of preview.probes)summary.append(el('p','sc-hint',p.policy+' · '+p.outcome+' · R'+p.round+' · '+p.actions+' actions · '+p.alliesDown+' down · '+p.partyHPPercent+'% starting HP · '+(p.partyMPPercent??'—')+'% starting MP · enemy damage '+p.enemyDamage));
      summary.append(el('p','sc-hint','Two bounded sample policies, not win probabilities. Adjustment: '+preview.adjustment));
    }
    for(const warning of preview.warnings)summary.append(el('p','sc-hint',warning));generate.append(summary);
  }
  host.append(generate);
  for(const side of ['ALLY','ENEMY']){
   const group=el('section','sc-editor-group'),head=el('div','sc-editor-toolbar');const units=draft.actors.filter(a=>a.side===side);
   head.append(el('strong','',side==='ALLY'?'Party ('+units.length+')':'Enemies ('+units.length+')'));
   const add=btn(side==='ALLY'?'Add ally':'Add enemy',()=>{const unit=blankActor(side,draft.actors);draft.actors.push(unit);expanded.add(unit);render()});add.disabled=units.length>=MAX_ACTORS_PER_SIDE;head.append(add);group.append(head);
   for(const a of units){
    const card=el('details','sc-editor-actor');card.open=expanded.has(a);card.addEventListener('toggle',()=>card.open?expanded.add(a):expanded.delete(a));
    const sum=el('summary','',a.name+' · '+a.id+(a.player?' · Primary':''));card.append(sum);
    const grid=el('div','sc-edit-grid');grid.append(field('ID',a.id,v=>a.id=v),field('Name',a.name,v=>a.name=v),field('Row',a.row,v=>a.row=v,['FRONT','BACK']));
    for(const [k,title] of [['hp','Current HP'],['maxHP','Max HP'],['mp','Current MP'],['maxMP','Max MP'],['atk','ATK'],['matk','MATK'],['def','DEF'],['mdef','MDEF'],['spd','SPD'],['per','PER'],['grd','GRD'],['guardProficiency','Guard proficiency'],['wis','WIS'],['healBonus','Healing bonus']])grid.append(field(title,a[k],v=>a[k]=v));
    if(side==='ENEMY')grid.append(field('Rank',a.rank??'NORMAL',v=>a.rank=v,['NORMAL','ELITE','BOSS']),field('Actions per round (1–3)',a.roundActions??1,v=>a.roundActions=v),checkbox('Resolve after disabled turn',a.resolve??false,v=>a.resolve=v));
    card.append(grid);
    if(side==='ALLY'){
      const primary=btn(a.player?'Primary player':'Set as primary',()=>{draft.actors.forEach(x=>x.player=x===a);picked.delete(a);render()});primary.disabled=a.player;card.append(primary);
      if(mode==='HYBRID'&&!a.player)card.append(checkbox('Player controls this companion',picked.has(a),v=>v?picked.add(a):picked.delete(a)));
    }
    card.append(advanced('Affinities (JSON object)',a,'affinities',{},'object'),advanced('Status susceptibilities (JSON object)',a,'susceptibilities',{},'object'));
    const abilityHead=el('div','sc-editor-toolbar');abilityHead.append(el('strong','','Abilities'));
    for(const kind of ['DAMAGE','HEAL','STATUS']){const addSkill=btn('+ '+kind,()=>{const skill=blankAbility(kind,a.abilities);a.abilities.push(skill);expanded.add(a);expanded.add(skill);render()});addSkill.disabled=a.abilities.length>=30;abilityHead.append(addSkill)}card.append(abilityHead);
    for(const b of a.abilities){
      const section=el('details','sc-editor-ability');section.open=expanded.has(b);section.addEventListener('toggle',()=>section.open?expanded.add(b):expanded.delete(b));section.append(el('summary','',b.name+' · '+b.kind));
      const fields=el('div','sc-edit-grid');fields.append(field('ID',b.id,v=>b.id=v),field('Name',b.name,v=>b.name=v),field('MP cost',b.mpCost,v=>b.mpCost=v),field('Power',b.power,v=>b.power=v),field('Proficiency',b.proficiency,v=>b.proficiency=v),checkbox('Spell (blocked by Silence)',b.spell??(b.kind==='HEAL'||b.category==='MAGICAL'),v=>b.spell=v));
      if(b.kind==='DAMAGE')fields.append(field('Category',b.category,v=>b.category=v,['PHYSICAL','MAGICAL']),field('Form',b.form,v=>b.form=v,[null,'SLASH','PIERCE','BLUNT']),field('Element',b.element,v=>b.element=v,[null,'FIRE','WATER','ICE','WIND','EARTH','LIGHTNING','LIGHT','DARK','ARCANE']),field('Range',b.range,v=>b.range=v,['MELEE','RANGED','MAGIC']),field('Hits',b.hits,v=>b.hits=v),checkbox('Explicit thaw on HP hit',b.thaw??false,v=>b.thaw=v));
      if(b.kind==='STATUS')fields.append(field('Target',b.targetSide,v=>b.targetSide=v,['ALLY','ENEMY','SELF']),field('Range',b.range,v=>b.range=v,['MELEE','RANGED','MAGIC']));
      section.append(fields,advanced('Effects (JSON array)',b,'effects',[],'array'),btn('Remove ability',()=>{a.abilities=a.abilities.filter(x=>x!==b);pending.delete(b);render()}));card.append(section);
    }
    card.append(btn('Remove character',()=>{draft.actors=draft.actors.filter(x=>x!==a);picked.delete(a);pending.delete(a);for(const b of a.abilities)pending.delete(b);render()}));group.append(card);
   }
   host.append(group);
  }
  const transfer=el('details','sc-details');transfer.open=jsonOpen;transfer.addEventListener('toggle',()=>jsonOpen=transfer.open);transfer.append(el('summary','','Import / export encounter JSON'));
  const box=el('textarea','sc-edit-json');box.rows=12;box.value='';box.setAttribute('aria-label','Encounter JSON');
  transfer.append(box,btn('Export draft',()=>{try{verify();box.value=JSON.stringify(draft,null,2);report('Copy the JSON to reuse this encounter.')}catch(e){report(e.message)}}),btn('Import JSON',()=>{try{const next=parseConfig(box.value);if(!globalThis.window?.confirm('Replace editor draft with this JSON?'))return;draft=next;preview=null;clearRoster();notice='JSON imported.';render()}catch(e){report(e.message)}}));host.append(transfer);
  message=el('p','sc-notice',notice);message.hidden=!notice;host.append(message);
  const footer=el('div','sc-editor-toolbar');
  footer.append(btn('Validate draft',()=>{try{const s=verify().state();report('Valid · '+s.actors.length+' actors · First turn: '+s.next+' ('+s.nextController+')')}catch(e){report(e.message)}}),btn('Start encounter',()=>{
   try{verify();const confirmed=!origin.existing||globalThis.window?.confirm('Replace the current encounter and discard its combat checkpoints? Chat messages will remain.');if(!confirmed)return;
    const result=callbacks.start({...origin,scenario:'CUSTOM',config:copy(draft),...control(),confirm:true});if(!result.ok)throw new Error(result.message);callbacks.done();
   }catch(e){report(e.message)}
  },'sc-primary'));host.append(footer);
 }
 render();
}
