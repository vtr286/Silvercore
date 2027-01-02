// Explanations reflect the current deterministic mechanics, not generated prose.
const text={
 POISON:'Loses the listed HP at round end, before regeneration.',BURN:'Loses the listed HP at round end, before regeneration.',BLEED:'Loses the listed HP at round end, before regeneration.',
 REGEN:'Restores the listed HP at round end, capped at maximum HP.',
 PROTECT:'Incoming physical damage ×0.75.',SHELL:'Incoming magical damage ×0.75.',BLIND:'Outgoing physical damage ×0.75 (×0.875 if resistant).',
 RESOLVE:'Blocks STUN, FREEZE and SLEEP until this actor completes an action.',
 SLOW:'Effective SPD ×0.75 (×0.875 if resistant); changes next-round order.',HASTE:'Effective SPD ×1.25; changes next-round order.',
 WEAKEN:'Effective ATK ×0.75 (×0.875 if resistant).',ARMOR_BREAK:'Effective DEF ×0.75 (×0.875 if resistant).',
 MIGHT:'Effective ATK ×1.25.',EMPOWER:'Effective MATK ×1.25.',
 STUN:'Skips the next eligible turn for each remaining activation.',FREEZE:'Skips eligible turns; an explicitly thawing hit that deals HP damage ends it.',SLEEP:'Skips eligible turns; actual HP damage wakes the target.',
 SILENCE:'Prevents spell abilities; nonspell actions remain available.',WARD:'Blocks application of the specified status; does not cleanse existing effects.',
 BARRIER:'Absorbs damage after Defend and guard until its pool is depleted or its duration expires.',
 DEFEND:'Halves incoming modified damage and uses full physical guard until this actor’s next turn.',
 DOWN:'At 0 HP; cannot act or be healed by ordinary healing.'
};
const affinities={VERY_WEAK:'Damage ×1.50',WEAK:'Damage ×1.25',NEUTRAL:'Damage ×1.00',RESIST:'Damage ×0.75',VERY_RESIST:'Damage ×0.50',IMMUNE:'Damage ×0',ABSORB:'Converts modified damage to healing'};
const statInfo={ATK:'Physical attack power',MATK:'Magical attack power',DEF:'Physical defense',MDEF:'Magical defense',SPD:'Turn order speed (higher first)',PER:'Perception, breaks speed ties',GRD:'Physical guard: half normally, full while Defending, modified by guard proficiency',WIS:'Healing power and WIS-based effects'};
export function statusHelp(e){
 const parts=[text[e.status]??e.status];
 if(e.potency!==undefined)parts.push((e.status==='BARRIER'?'Remaining absorption: ':'Potency: ')+e.potency);
 if(e.factor!==undefined)parts.push('Actual multiplier: ×'+e.factor);
 if(e.remaining!==undefined)parts.push('Remaining activations: '+e.remaining);
 if(e.expiresRound!==undefined)parts.push('Active through round '+e.expiresRound+'.');
 if(e.blocks)parts.push('Blocks '+e.blocks+'.');
 return parts.join('\n');
}
export function noteHelp(note){
 if(affinities[note])return note+': '+affinities[note]+'.';
 const [status,modifier]=note.split(':');
 if(modifier==='IMMUNE')return status+': immune; application blocked.';
 if(modifier==='RESOLVE')return status+': Resolve blocks application until next completed action.';
 if(modifier==='WARD')return status+': ward blocks application.';
 if(modifier==='RESISTANT')return status+': periodic potency is halved; listed stat penalties use ×0.875. Resistant turn denial requires a defined conversion.';
 return note;
}
function conditionHelp(c){
 if(c.all)return '('+c.all.map(conditionHelp).join(' AND ')+')';
 if(c.any)return '('+c.any.map(conditionHelp).join(' OR ')+')';
 if(c.not)return 'NOT '+conditionHelp(c.not);
 if(c.metric==='STATUS')return c.subject+' has '+c.status;
 return c.subject+' '+c.metric.replace('_',' ')+' '+({LT:'<',LTE:'≤',EQ:'=',GTE:'≥',GT:'>'}[c.op])+' '+c.value;
}
export function abilityHelp(b){
 if(b.id==='defend')return 'Free · self\n'+text.DEFEND;
 if(b.id==='reposition')return 'Free · changes front/back row.\nConsumes the current turn. Living front enemies protect their own rear from melee.';
 const lines=[...(b.description?[b.description]:[]),b.mpCost+' MP'];
 if(b.targetMode)lines.push('Target: '+b.targetMode+(b.targetMode==='SELECTED'?' (1–'+(b.maxTargets??2)+')':''));
 if(b.requirements)lines.push('Requires: '+conditionHelp(b.requirements));
 for(const m of b.powerModifiers??[])lines.push('Power ×'+m.factor+' when '+conditionHelp(m.when));
 if(b.cooldown)lines.push('Cooldown: '+b.cooldown+' full subsequent round(s); cannot repeat in the casting round.');
 if(b.kind==='DAMAGE'){
  lines.push(b.category+' · '+b.range+' · '+(b.element??b.form??'untyped')+' · '+b.hits+' hit(s)');
  lines.push('Raw per hit = floor('+ (b.category==='PHYSICAL'?'ATK':'MATK')+' × '+b.power+'). Subtract '+(b.category==='PHYSICAL'?'DEF':'MDEF')+', then apply affinity, proficiency and other modifiers; mitigation follows.');
 }else if(b.kind==='HEAL')lines.push('Heal = (WIS × '+b.power+' + healing bonus) × proficiency, rounded down. Capped at missing HP.');
 else if(b.kind==='STATUS')lines.push('Status · '+b.range+' · '+b.targetSide);
 if(b.proficiency!==undefined)lines.push('Proficiency '+b.proficiency+' · ×'+[1,1.05,1.1,1.15,1.2][Math.floor(b.proficiency/25)]);
 for(const e of b.effects??[]){
  const op=e.operation??'APPLY_STATUS',prefix=e.recipient==='SOURCE'?'Self: ':'';
  if(op==='APPLY_STATUS'){
   lines.push(prefix+e.status+' · '+e.duration+(['POISON','BURN','BLEED','REGEN','STUN','FREEZE','SLEEP'].includes(e.status)?' activation(s)':' full subsequent round(s)'));
   lines.push(text[e.status]??'');
  }else if(op==='REMOVE_STATUS')lines.push(prefix+'Remove '+(e.statuses?.join(', ')??e.category.toLowerCase()+' statuses')+' (Resolve excluded).');
  else lines.push(prefix+op.replaceAll('_',' ')+(op==='DRAIN_MP'?' · transfer actual MP drained to caster, capped at max MP.':''));
  lines.push(e.condition==='ON_DAMAGE'?'Requires actual HP damage.':'Applied on use.');
  if(e.chance!==undefined)lines.push('Chance: '+e.chance+'% (seeded).');
  if(e.when)lines.push('When: '+conditionHelp(e.when));
  if(e.flat!==undefined)lines.push('Base potency: '+e.flat);
  if(e.stat)lines.push('Base potency: floor('+e.stat+' × '+e.coefficient+')');
  if(e.cap!==undefined)lines.push('Potency cap: '+e.cap);
  if(e.blocks)lines.push('Blocks '+e.blocks+'.');
 }
 return lines.join('\n');
}
export function actorHelp(a){
 const lines=['ID: '+a.id];
 for(const [k,v] of Object.entries(statInfo)){
  const key=k.toLowerCase(),base=a[key];if(base===undefined)continue;
  const eff=a.effectiveStats?.[key];lines.push(k+' '+base+(eff!==undefined&&eff!==base?' (effective '+eff+')':'')+' — '+v);
 }
 for(const [k,v] of Object.entries(a.affinities??{}))lines.push(k+' · '+noteHelp(v));
 for(const [k,v] of Object.entries(a.susceptibilities??{}))lines.push(noteHelp(k+':'+v));
 return lines.join('\n');
}

// A read-only catalog derived from the full local actor snapshot. It is not a legal action menu.
export function inspectAbilities(actor,formation){
 const known=[...(actor.abilities??[]),{id:'defend',name:'Defend',mpCost:0},...(formation?[{id:'reposition',name:'Change row',mpCost:0}]:[])];
 const silenced=actor.statuses?.some(e=>e.status==='SILENCE');
 return known.map(b=>{
  const spell=b.spell??(b.kind==='HEAL'||b.category==='MAGICAL');
  const reasons=[];
  if(actor.hp===0)reasons.push('Down');
  if(b.mpCost>actor.mp)reasons.push('Insufficient MP');
  if(actor.cooldowns?.[b.id])reasons.push('Ready R'+actor.cooldowns[b.id]);
  if(silenced&&spell)reasons.push('Silenced');
  return {id:b.id,name:b.name,mpCost:b.mpCost,category:b.kind==='DAMAGE'?b.category:b.kind==='HEAL'?'Healing':b.kind==='STATUS'?'Status':'Basic action',description:abilityHelp(b),reasons};
 });
}
