// Graphical editor for the existing ability schema. Writes only a validated copy
// to the enclosing draft, never to a battle or named library directly.
import {STATUS_IDS} from './engine.js';
import {verifyTemplate,describeAbility} from './abilities.js';
import {blankAbility} from './encounter.js';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
const button=(text,fn,cls='sc-secondary')=>{const n=el('button',cls,text);n.type='button';n.addEventListener('click',fn);return n};
const own=(o,k)=>Object.hasOwn(o,k),copy=x=>structuredClone(x);
const defaultCondition=()=>({subject:'SOURCE',metric:'HP_PERCENT',op:'LTE',value:50});
const potencyStatuses=['POISON','BURN','BLEED','REGEN','BARRIER'];
const kinds=['DAMAGE','HEAL','STATUS'];
const effects=['APPLY_STATUS','REMOVE_STATUS','RESTORE_HP','RESTORE_MP','DRAIN_MP'];
const labels={DAMAGE:'Damage',HEAL:'Healing',STATUS:'Utility / status',SINGLE:'Single target',SELECTED:'Selected targets',ROW:'One row',ALL:'All legal targets',SELF:'Self',ON_USE:'On use',ON_DAMAGE:'On HP damage',TARGET:'Target',SOURCE:'Caster',APPLY_STATUS:'Apply status',REMOVE_STATUS:'Remove status',RESTORE_HP:'Restore HP',RESTORE_MP:'Restore MP',DRAIN_MP:'Drain MP',HP_PERCENT:'HP %',MP_PERCENT:'MP %',ROUND:'Round',STATUS_CHECK:'Has status',ALL_OF:'All conditions (AND)',ANY_OF:'Any condition (OR)',NOT:'Negate (NOT)',LT:'<',LTE:'≤',EQ:'=',GTE:'≥',GT:'>'};
export function changeAbilityKind(a,kind){
 if(!kinds.includes(kind))throw new Error('Unsupported ability kind');
 const b=blankAbility(kind,[]);
 for(const k of ['id','name','description','mpCost','proficiency','cooldown'])if(own(a,k))b[k]=copy(a[k]);
 // Kind changes intentionally reset the incompatible mechanical fields.
 return b;
}
export function newEffect(operation='APPLY_STATUS',kind='DAMAGE'){
 const base={operation,condition:'ON_USE'};
 if(operation==='APPLY_STATUS')return {...base,status:'SLOW',duration:1};
 if(operation==='REMOVE_STATUS')return {...base,category:'NEGATIVE'};
 if(effects.includes(operation))return {...base,flat:5};
 throw new Error('Unsupported effect');
}
export function mountAbilityDesigner(host,{initial,onApply,onCancel,heading='Ability designer'}){
 let draft=copy(initial),form,preview,apply,errorMessage='';
 const change=()=>update();
 function field(title,value,set,{options=null,number=false,nullable=false,placeholder='',multiline=false,structural=false}={}){
  const l=el('label','sc-edit-field');l.append(el('span','',title));
  const n=el(options?'select':multiline?'textarea':'input');
  if(options){
   for(const v of options){const o=el('option','',v===null?'None':(title==='Removal scope'&&v==='ALL'?'All removable statuses':labels[v]??String(v)));o.value=v===null?'__NONE__':String(v);n.append(o);}
   n.value=value===null?'__NONE__':String(value);
  }else{
   if(!multiline)n.type=number?'number':'text';
   if(number){n.min='0';n.step='any';}else if(multiline)n.rows=2;
   n.value=value===undefined||value===null?'':String(value);if(placeholder)n.placeholder=placeholder;
  }
  n.addEventListener(options?'change':'input',()=>{
   let v=n.value;if(options&&v==='__NONE__')v=null;
   if(number)v=v.trim()===''?(nullable?undefined:NaN):Number(v);
   set(v);if(structural)render();else change();
  });
  l.append(n);return l;
 }
 const opt=(title,value,set,options,structural=false)=>field(title,value,set,{options,structural});
 const num=(title,value,set,nullable=false)=>field(title,value,set,{number:true,nullable});
 const txt=(title,value,set,multiline=false)=>field(title,value,set,{multiline});
 function check(title,value,set,structural=false){
  const l=el('label','sc-edit-check'),n=el('input');n.type='checkbox';n.checked=!!value;
  n.addEventListener('change',()=>{set(n.checked);if(structural)render();else change()});l.append(n,el('span','',title));return l;
 }
 const grid=()=>el('div','sc-edit-grid');
 const block=(title,body)=>{const s=el('section','sc-design-block');s.append(el('h3','sc-design-title',title),body);return s;};
 function conditionEditor(c,set,depth=0){
  const node=el('div','sc-condition');const current=c.all?'ALL_OF':c.any?'ANY_OF':c.not?'NOT':c.metric==='STATUS'?'STATUS_CHECK':c.metric;
  const choices=depth>=4?['HP_PERCENT','MP_PERCENT','ROUND','STATUS_CHECK']:['HP_PERCENT','MP_PERCENT','ROUND','STATUS_CHECK','ALL_OF','ANY_OF','NOT'];
  node.append(opt('Condition',current,v=>{
   if(v==='ALL_OF')set({all:[defaultCondition()]});
   else if(v==='ANY_OF')set({any:[defaultCondition()]});
   else if(v==='NOT')set({not:defaultCondition()});
   else if(v==='STATUS_CHECK')set({subject:'TARGET',metric:'STATUS',status:'POISON'});
   else set({subject:'SOURCE',metric:v,op:v==='ROUND'?'GTE':'LTE',value:v==='ROUND'?2:50});
  },choices,true));
  if(c.all||c.any){
   const list=c.all??c.any;
   list.forEach((child,i)=>{
    const row=el('div','sc-condition-child');row.append(conditionEditor(child,x=>list[i]=x,depth+1));
    const remove=button('Remove condition',()=>{list.splice(i,1);render()});remove.disabled=list.length<=1;row.append(remove);node.append(row);
   });
   const add=button('Add condition',()=>{list.push(defaultCondition());render()});add.disabled=list.length>=8;node.append(add);
  }else if(c.not)node.append(conditionEditor(c.not,x=>c.not=x,depth+1));
  else{
   const g=grid();g.append(opt('Subject',c.subject,x=>c.subject=x,['SOURCE','TARGET']));
   if(c.metric==='STATUS')g.append(opt('Status present',c.status,x=>c.status=x,[...STATUS_IDS,'RESOLVE']));
   else g.append(opt('Comparison',c.op,x=>c.op=x,['LT','LTE','EQ','GTE','GT']),num('Threshold',c.value,x=>c.value=x));
   node.append(g);
  }
  return node;
 }
 function optionalCondition(parent,key,title){
  const wrap=el('div','sc-condition-root');wrap.append(check(title,!!parent[key],v=>{if(v)parent[key]=defaultCondition();else delete parent[key]},true));
  if(parent[key])wrap.append(conditionEditor(parent[key],x=>parent[key]=x));
  return wrap;
 }
 function amountEditor(e,allowMax){
  const g=grid(),mode=own(e,'flat')?'FLAT':'SCALED';
  g.append(opt('Amount type',mode,x=>{if(x==='FLAT'){delete e.stat;delete e.coefficient;e.flat=5;}else{delete e.flat;e.stat='WIS';e.coefficient=.25}},['FLAT','SCALED'],true));
  if(mode==='FLAT')g.append(num('Flat amount',e.flat,x=>e.flat=x));
  else g.append(opt('Caster stat',e.stat,x=>e.stat=x,['ATK','MATK','WIS',...(allowMax?['MAX_HP','MAX_MP']:[])]),num('Coefficient',e.coefficient,x=>e.coefficient=x));
  g.append(num('Cap (optional)',e.cap,x=>{if(x===undefined)delete e.cap;else e.cap=x},true));return g;
 }
 function effectEditor(e,i){
  const op=e.operation??'APPLY_STATUS',card=el('div','sc-effect-card'),top=el('div','sc-editor-toolbar');
  top.append(el('strong','','Effect '+(i+1)),button('Remove effect',()=>{draft.effects.splice(i,1);render()}));card.append(top);
  const g=grid();
  const possible=effects.filter(x=>x!=='DRAIN_MP'||draft.kind==='DAMAGE'||(draft.kind==='STATUS'&&draft.targetSide==='ENEMY'));
  if(!possible.includes(op))possible.push(op);
  g.append(opt('Operation',op,x=>{
    const next=newEffect(x,draft.kind);for(const k of ['condition','recipient','chance','when'])if(own(e,k))next[k]=copy(e[k]);
    if(x==='DRAIN_MP')delete next.recipient;draft.effects[i]=next;
  },possible,true),opt('Trigger',e.condition,x=>e.condition=x,draft.kind==='DAMAGE'?['ON_USE','ON_DAMAGE']:['ON_USE']),
    opt('Recipient',e.recipient??'TARGET',x=>e.recipient=x,op==='DRAIN_MP'?['TARGET']:['TARGET','SOURCE']));
  g.append(num('Chance % (blank = guaranteed)',e.chance,x=>{if(x===undefined)delete e.chance;else e.chance=x},true));
  if(op==='APPLY_STATUS'){
   g.append(opt('Status',e.status,x=>{
    e.status=x;for(const k of ['flat','stat','coefficient','cap','blocks'])delete e[k];
    if(potencyStatuses.includes(x))e.flat=5;if(x==='WARD')e.blocks='POISON';
   },STATUS_IDS,true),num('Duration',e.duration,x=>e.duration=x));
   if(e.status==='WARD')g.append(opt('Blocks',e.blocks,x=>e.blocks=x,STATUS_IDS.filter(x=>x!=='WARD')));
  }else if(op==='REMOVE_STATUS'){
   g.append(opt('Removal scope',e.statuses?'SPECIFIC':e.category,x=>{
    if(x==='SPECIFIC'){delete e.category;e.statuses=['POISON']}else{delete e.statuses;e.category=x}
   },['SPECIFIC','NEGATIVE','POSITIVE','ALL'],true));
  }
  card.append(g);
  if(op==='APPLY_STATUS'&&potencyStatuses.includes(e.status))card.append(amountEditor(e,false));
  if(['RESTORE_HP','RESTORE_MP','DRAIN_MP'].includes(op))card.append(amountEditor(e,true));
  if(op==='REMOVE_STATUS'&&e.statuses){
   const list=el('div','sc-status-picker');for(const status of STATUS_IDS)list.append(check(status,e.statuses.includes(status),v=>{
    if(v&&!e.statuses.includes(status))e.statuses.push(status);else if(!v)e.statuses=e.statuses.filter(x=>x!==status);
   }));card.append(list);
  }
  card.append(optionalCondition(e,'when','Conditional effect'));return card;
 }
 function update(){
  try{const b=verifyTemplate(draft);preview.textContent=describeAbility(b);apply.disabled=false;errorMessage='';}
  catch(e){preview.textContent='Cannot apply: '+e.message;apply.disabled=true;errorMessage=e.message;}
  preview.setAttribute('aria-invalid',String(!!errorMessage));
 }
 function render(){
  const scroll=form?.scrollTop??0;host.replaceChildren();const head=el('div','sc-editor-toolbar');head.append(el('h3','sc-studio-title',heading),button('Cancel design',onCancel));host.append(head);
  form=el('div','sc-designer sc-editor-scroll');const basic=grid();
  basic.append(txt('Ability ID',draft.id,x=>draft.id=x),txt('Ability name',draft.name,x=>draft.name=x),opt('Type',draft.kind,x=>{
   if(x===draft.kind)return;
   if(globalThis.window?.confirm?.('Change ability type? This resets targeting, power and effects. Name, cost and proficiency are kept.')===false)return;
   draft=changeAbilityKind(draft,x);
  },kinds,true),num('MP cost',draft.mpCost,x=>draft.mpCost=x),num('Cooldown (full rounds)',draft.cooldown??0,x=>draft.cooldown=x),num('Proficiency (0–100)',draft.proficiency,x=>draft.proficiency=x));
  if(draft.kind!=='STATUS')basic.append(num('Base power multiplier',draft.power,x=>draft.power=x));
  basic.append(check('Spell (blocked by Silence)',draft.spell??(draft.kind==='HEAL'||draft.category==='MAGICAL'),x=>draft.spell=x));
  form.append(block('Ability',basic),txt('Description',draft.description??'',x=>draft.description=x,true));
  const targeting=grid();
  if(draft.kind==='DAMAGE')targeting.append(opt('Damage category',draft.category,x=>draft.category=x,['PHYSICAL','MAGICAL']),opt('Weapon form',draft.form,x=>draft.form=x,[null,'SLASH','PIERCE','BLUNT']),opt('Element',draft.element,x=>draft.element=x,[null,'FIRE','WATER','ICE','WIND','EARTH','LIGHTNING','LIGHT','DARK','ARCANE']),num('Hits per target',draft.hits,x=>draft.hits=x),check('Thaw Freeze on HP damage',draft.thaw??false,x=>draft.thaw=x));
  if(draft.kind==='STATUS')targeting.append(opt('Target side',draft.targetSide,x=>{draft.targetSide=x;if(x==='SELF'){draft.targetMode='SELF';delete draft.maxTargets}else if(draft.targetMode==='SELF')draft.targetMode='SINGLE'},['ALLY','ENEMY','SELF'],true));
  if(draft.kind!=='HEAL')targeting.append(opt('Range',draft.range,x=>draft.range=x,['MELEE','RANGED','MAGIC']));
  const modes=draft.kind==='STATUS'&&draft.targetSide==='SELF'?['SINGLE','SELF']:['SINGLE','SELECTED','ROW','ALL',...(draft.kind==='HEAL'?['SELF']:[])];
  targeting.append(opt('Target mode',draft.targetMode??'SINGLE',x=>{draft.targetMode=x;if(x!=='SELECTED')delete draft.maxTargets;else draft.maxTargets??=2},modes,true));
  if(draft.targetMode==='SELECTED')targeting.append(num('Maximum selected targets',draft.maxTargets??2,x=>draft.maxTargets=x));
  form.append(block('Targeting & damage',targeting));
  const conditions=el('div','sc-design-stack');conditions.append(optionalCondition(draft,'requirements','Require conditions to cast'));
  if(draft.kind!=='STATUS'){
   (draft.powerModifiers??[]).forEach((m,i)=>{
    const box=el('div','sc-effect-card'),toolbar=el('div','sc-editor-toolbar');toolbar.append(el('strong','','Power modifier '+(i+1)),button('Remove modifier',()=>{draft.powerModifiers.splice(i,1);render()}));
    box.append(toolbar,num('Power factor (0–3)',m.factor,x=>m.factor=x),conditionEditor(m.when,x=>m.when=x));conditions.append(box);
   });
   const add=button('Add conditional power modifier',()=>{(draft.powerModifiers??=[]).push({factor:1.5,when:defaultCondition()});render()});add.disabled=(draft.powerModifiers?.length??0)>=4;conditions.append(add);
  }
  form.append(block('Conditions',conditions));
  const effectList=el('div','sc-design-stack');
  (draft.effects??[]).forEach((e,i)=>effectList.append(effectEditor(e,i)));
  const add=button('Add effect',()=>{(draft.effects??=[]).push(newEffect('APPLY_STATUS',draft.kind));render()});add.disabled=(draft.effects?.length??0)>=5;effectList.append(add);form.append(block('Effects',effectList));
  preview=el('div','sc-design-preview');preview.setAttribute('role','status');form.append(block('Validated mechanics',preview));
  const footer=el('div','sc-editor-toolbar sc-studio-footer');
  apply=button('Apply ability to draft',()=>{try{onApply(verifyTemplate(draft));}catch(e){preview.textContent=e.message;preview.setAttribute('aria-invalid','true');preview.scrollIntoView?.({block:'nearest'});}},'sc-primary');
  footer.append(button('Cancel design',onCancel),apply);host.append(form,footer);form.scrollTop=scroll;update();
 }
 render();
 return {snapshot:()=>copy(draft)};
}
