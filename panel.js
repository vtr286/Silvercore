import {createEditor} from './editor.js';
import {mountAbilityDesigner} from './designer.js';
import {listAbilityLibraries} from './abilities.js';
import {abilityHelp,statusHelp,noteHelp,actorHelp,inspectAbilities} from './help.js';
// SilverCore native sandbox panel. DOM only; no network, chat writes, or game math.
const el=(tag,cls='',text='')=>{
  const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;
};
const button=(text,cls,fn)=>{
  const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;
};
const nameOf=(s,id)=>s.actors.find(a=>a.id===id)?.name??id;
const statusLabel=(e)=>{
  const value=e.potency!==undefined?' '+e.potency:e.factor!==undefined?' ×'+e.factor:'';
  const duration=e.remaining!==undefined?' · '+e.remaining+' left':e.expiresRound!==undefined?' · thru R'+e.expiresRound:'';
  return e.status+(e.blocks?' '+e.blocks:'')+value+duration;
};
function meter(label,value,max,kind){
  const outer=el('div','sc-meter');
  const line=el('div','sc-meter-label');line.append(el('span','',label),el('span','',value+'/'+max));outer.append(line);
  const bar=el('div','sc-track');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',label);
  bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(max||1));bar.setAttribute('aria-valuenow',String(value));
  const fill=el('div','sc-fill '+kind);fill.style.width=(max?Math.min(100,Math.max(0,value/max*100)):0)+'%';bar.append(fill);outer.append(bar);return outer;
}
function actorCard(a,s,info,inspect,legal=false,chosen=false){
  const card=el('article','sc-unit'+(a.id===s.next?' sc-current':'')+(a.hp===0?' sc-down':'')+(legal?' sc-legal':'')+(chosen?' sc-chosen':''));
  const line=el('div','sc-unit-title');line.append(el('strong','',a.name),el('span','sc-id',a.id));line.append(info(a.name+' stats',actorHelp(a)));card.append(line);
  const meta=el('div','sc-unit-meta');meta.append(el('span','',(s.formation?a.row:'')+(a.rank&&a.rank!=='NORMAL'?' · '+a.rank:'')+((a.roundActions??1)>1?' · '+a.roundActions+' slots/R':'')) ,el('span','',a.controller==='PLAYER'?'YOU':'GM'));card.append(meta);if(a.identity)card.append(el('div','sc-hint',a.identity.species+' · '+a.identity.family+' · '+a.identity.role+' · Lv '+a.identity.level));
  card.append(meter('HP',a.hp,a.maxHP,a.hp/a.maxHP<=.25?'sc-low':'sc-hp'));
  if(a.maxMP>0)card.append(meter('MP',a.mp,a.maxMP,'sc-mp'));
  const effects=el('div','sc-statuses');
  if(a.hp===0)effects.append(info('DOWN',statusHelp({status:'DOWN'}),'sc-status sc-bad'));
  else{
    if(a.defending)effects.append(info('DEFEND',statusHelp({status:'DEFEND'}),'sc-status sc-good'));
    for(const e of a.statuses??[])effects.append(info(statusLabel(e),statusHelp(e),'sc-status '+(['REGEN','BARRIER','WARD','PROTECT','SHELL','MIGHT','EMPOWER','HASTE','RESOLVE'].includes(e.status)?'sc-good':'sc-bad')));
  }
  if(effects.childElementCount)card.append(effects);
  {
    const check=button('Abilities','sc-inspect-button',()=>inspect(a.id));check.setAttribute('aria-label','Inspect '+a.name+' abilities');check.title='View known abilities without taking a turn';card.append(check);
  }
  return card;
}
function logText(entry,s){
  const r=entry.result;
  if(entry.kind==='DELEGATE')return 'R'+entry.round+' · '+nameOf(s,entry.actor)+' delegated to GM';
  const t=r.targetResults?' → '+r.targetResults.map(t=>nameOf(s,t.target)).join(', '):r.target===r.actor?'':r.rowAfter?' → '+r.rowAfter:' → '+nameOf(s,r.target);
  const impact=r.healing!==undefined?' · +'+r.effectiveHealing+' HP':r.damage!==undefined?' · '+r.damage+' dmg'+(r.effectiveDamage!==r.damage?' ('+r.effectiveDamage+' HP lost)':''):'';
  return 'R'+r.round+' · '+nameOf(s,r.actor)+' · '+entry.abilityName+t+impact+(r.mpAfter!==undefined?' · '+r.mpAfter+' MP':'')+(r.cooldownReadyRound?' · Ready R'+r.cooldownReadyRound:'');
}
// Layout preferences contain only geometry, never combat or chat data.
const LAYOUT_KEY='silvercore.panel.layout.v1';
const MARGIN=7,MIN_WIDTH=300,MIN_HEIGHT=210;
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
const validLayout=g=>g&&['x','y','w','h'].every(k=>typeof g[k]==='number'&&Number.isFinite(g[k]))&&g.w>0&&g.h>0;
export function fitLayout(g,viewport){
  const maxW=Math.max(1,viewport.w-2*MARGIN),maxH=Math.max(1,viewport.h-2*MARGIN);
  const w=clamp(g.w,Math.min(MIN_WIDTH,maxW),maxW),h=clamp(g.h,Math.min(MIN_HEIGHT,maxH),maxH);
  return {x:clamp(g.x,MARGIN,Math.max(MARGIN,viewport.w-MARGIN-w)),y:clamp(g.y,MARGIN,Math.max(MARGIN,viewport.h-MARGIN-h)),w,h};
}
export function changeLayout(g,mode,dx,dy,viewport){
  const start=fitLayout(g,viewport);
  const minW=Math.min(MIN_WIDTH,Math.max(1,viewport.w-2*MARGIN));
  const minH=Math.min(MIN_HEIGHT,Math.max(1,viewport.h-2*MARGIN));
  if(mode==='move')return fitLayout({...start,x:start.x+dx,y:start.y+dy},viewport);
  const right=start.x+start.w;
  const x=mode==='sw'?clamp(start.x+dx,MARGIN,right-minW):start.x;
  const w=mode==='sw'?right-x:clamp(start.w+dx,minW,viewport.w-MARGIN-start.x);
  const h=clamp(start.h+dy,minH,viewport.h-MARGIN-start.y);
  return fitLayout({x,y:start.y,w,h},viewport);
}
function attachLayout(root,panel){
  const host=globalThis.window;
  let preferred=null,gesture=null,shown=false;
  try{const saved=JSON.parse(host?.localStorage.getItem(LAYOUT_KEY)??'null');if(validLayout(saved))preferred=saved;}catch{}
  const viewport=()=>({w:host?.innerWidth??0,h:host?.innerHeight??0});
  const save=()=>{try{if(preferred)host?.localStorage.setItem(LAYOUT_KEY,JSON.stringify(preferred));else host?.localStorage.removeItem(LAYOUT_KEY);}catch{}};
  const apply=()=>{
    if(!shown||!preferred){root.className='';root.style.left='';root.style.top='';panel.style.width='';panel.style.height='';return;}
    const g=fitLayout(preferred,viewport());
    root.className='sc-custom-layout';root.style.left=g.x+'px';root.style.top=g.y+'px';
    panel.style.width=g.w+'px';panel.style.height=g.h+'px';
  };
  const rect=()=>{const r=panel.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};};
  const finish=()=>{
    if(!gesture)return;
    const g=gesture;gesture=null;
    if(g.changed)save();
    try{if(root.hasPointerCapture?.(g.id))root.releasePointerCapture(g.id);}catch{}
  };
  const begin=(e,mode)=>{
    if(!shown||!host||gesture||e.isPrimary===false||e.button!==0)return;
    // Do not steal Reset or Minimize button presses from the header.
    if(mode==='move'&&e.target?.closest?.('button'))return;
    const g=rect();if(!validLayout(g))return;
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,start:g,mode,changed:false};
    e.preventDefault();
    try{root.setPointerCapture(e.pointerId);}catch{gesture=null;}
  };
  const move=e=>{
    if(!gesture||gesture.id!==e.pointerId)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(!gesture.changed&&Math.abs(dx)+Math.abs(dy)<3)return;
    gesture.changed=true;preferred=changeLayout(gesture.start,gesture.mode,dx,dy,viewport());apply();
    e.preventDefault();
  };
  const end=e=>{if(gesture?.id===e.pointerId)finish();};
  const keys=(e,mode)=>{
    if(!shown||!host)return;
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d)return;
    e.preventDefault();e.stopPropagation();
    const step=e.shiftKey?40:10;
    preferred=changeLayout(rect(),mode,d[0]*step,d[1]*step,viewport());apply();save();
  };
  const resize=()=>{finish();apply();};
  root.addEventListener('pointermove',move);root.addEventListener('pointerup',end);
  root.addEventListener('pointercancel',end);root.addEventListener('lostpointercapture',end);
  host?.addEventListener('resize',resize);
  function grip(mode,label){
    const b=el('button','sc-resize-grip sc-resize-'+mode);
    b.type='button';b.hidden=true;b.setAttribute('aria-label',label);b.title=label+' (or arrow keys)';
    b.addEventListener('pointerdown',e=>begin(e,mode));
    b.addEventListener('keydown',e=>keys(e,mode));return b;
  }
  const left=grip('sw','Resize from bottom left'),right=grip('se','Resize from bottom right');
  root.append(left,right);
  return {
    show(value){if(!value)finish();shown=value;left.hidden=!value;right.hidden=!value;apply();},
    header(node,handle){node.addEventListener('pointerdown',e=>begin(e,'move'));handle.addEventListener('keydown',e=>keys(e,'move'));},
    reset(){finish();preferred=null;save();apply();},
    destroy(){finish();host?.removeEventListener('resize',resize);}
  };
}
export function installPanel(bridge){
  if(typeof document==='undefined'||!document.body)return null;
  if(document.getElementById('silvercore-panel-root'))return null;
  const root=el('div');root.id='silvercore-panel-root';root.hidden=true;
  const launcher=button('SilverCore','sc-launch',()=>{if(!bridge.view()){edit(bridge.setupView?.());return;}open=true;render(true);});launcher.setAttribute('aria-expanded','false');
  const panel=el('section','sc-panel');panel.setAttribute('aria-label','SilverCore combat');panel.hidden=true;
  root.append(launcher,panel);document.body.append(root);
  const layout=attachLayout(root,panel);
  let editing=null,viewTab='Battle',lastProposalId=null,libraryScope='',lastFeedback='';
  const traceOpen=new Set();
  let open=false,lastKey=null,lastStamp='',selected=null,target=null,notice='',choicesToken='',logOpen=false,rosterOpen=true,saveOpen=false;
  const help=el('section','sc-help-popup');help.hidden=true;help.setAttribute('role','dialog');help.setAttribute('aria-label','SilverCore information');root.append(help);
  const inspector=el('section','sc-inspector');inspector.hidden=true;inspector.setAttribute('role','dialog');inspector.setAttribute('aria-label','Combatant ability inspection');root.append(inspector);
  let inspected=null,inspectionKey=null,expandedAbilities=new Set();
  function closeInspector(){inspector.hidden=true;inspector.replaceChildren();inspected=null;inspectionKey=null;expandedAbilities.clear();}
  function closeHelp(){help.hidden=true;}
  function showInspector(id){
    const view=bridge.view();if(!view||!view.state.actors.some(a=>a.id===id))return;
    if(inspected!==id||inspectionKey!==view.key)expandedAbilities.clear();
    inspected=id;inspectionKey=view.key;closeHelp();updateInspector(view,true);
  }
  function updateInspector(view,focus=false){
    if(!inspected)return;
    const a=view?.state.actors.find(x=>x.id===inspected);
    if(!a||inspectionKey!==view.key){closeInspector();return;}
    const scroll=focus?0:inspector.scrollTop;
    inspector.replaceChildren();
    const head=el('div','sc-inspect-head'),label=el('div');
    label.append(el('strong','',a.name+' · Abilities'),el('small','',a.mp+'/'+a.maxMP+' MP · '+(a.hp===0?'Down':a.controller==='PLAYER'?'Player-controlled':'GM-controlled')));
    const close=button('Close abilities','sc-quiet',closeInspector);head.append(label,close);inspector.append(head);
    const tabs=el('div','sc-inspect-tabs');
    for(const ally of view.state.actors){
      const tab=button(ally.name,'sc-quiet'+(ally.id===a.id?' sc-selected':''),()=>showInspector(ally.id));tab.setAttribute('aria-pressed',String(ally.id===a.id));tabs.append(tab);
    }
    inspector.append(tabs,el('p','sc-hint','Read only · MP and Silence shown now; legal targets are checked on that character’s turn.'));
    for(const skill of inspectAbilities(a,view.state.formation)){
      const detail=el('details','sc-inspect-skill');detail.open=expandedAbilities.has(skill.id);detail.addEventListener('toggle',()=>detail.open?expandedAbilities.add(skill.id):expandedAbilities.delete(skill.id));
      const summary=el('summary','sc-inspect-summary');summary.title=skill.description;
      const name=el('span','',skill.name),cost=el('small','',skill.mpCost?skill.mpCost+' MP':'Free');if(skill.reasons.length)name.append(el('small','sc-inspect-blocked',skill.reasons.join(' · ')));summary.append(name,cost);detail.append(summary);
      const meta=el('div','sc-inspect-meta',skill.category);detail.append(meta,el('div','sc-help-body',skill.description));inspector.append(detail);
    }
    inspector.hidden=false;inspector.scrollTop=scroll;if(focus)close.focus();
  }
  function info(title,body,cls='sc-info'){
    const b=button(cls==='sc-info'?'ⓘ':title,cls,()=>{
      closeInspector();help.replaceChildren();const head=el('div','sc-help-head');head.append(el('strong','',title),button('Close','sc-quiet',closeHelp));help.append(head,el('div','sc-help-body',body));help.hidden=false;
      const r=b.getBoundingClientRect?.(),h=globalThis.window?.innerHeight??700,w=globalThis.window?.innerWidth??400;
      help.style.left=Math.max(7,Math.min(r?.left??15,w-Math.min(340,w-14)-7))+'px';
      help.style.top=Math.max(7,Math.min(r?.bottom??15,h-Math.min(300,h-14)-7))+'px';
    });b.title=body;b.setAttribute('aria-label','Details: '+title);return b;
  }
  function edit(origin){
    if(!origin||origin.busy||!origin.ready||origin.error)return;
    editing=origin;open=true;closeHelp();closeInspector();root.hidden=false;launcher.hidden=true;panel.hidden=false;layout.show(true);
    panel.className='sc-panel sc-studio-window';panel.replaceChildren();
    const h=el('header','sc-header'),heading=el('div','sc-drag-heading');heading.append(el('h2','sc-title','SilverCore Studio'),el('p','sc-subtitle','New encounter · Draft'));heading.tabIndex=0;
    h.append(heading,button('Cancel','sc-quiet',()=>{editing=null;lastStamp='';render(true)}));layout.header(h,heading);panel.append(h);
    const body=el('div','sc-editor');panel.append(body);
    createEditor(body,origin,{start:bridge.start,done:()=>{editing=null;lastStamp='';open=true;render(true)}});
    panel.scrollTop=0;
  }
  function refresh(){render(false);}
  function render(force=false){
    const view=bridge.view(), origin=bridge.setupView?.();
    if(editing){if(origin&&origin.key===editing.key&&origin.revision===editing.revision)return;editing=null;lastStamp='';}
    if(!view){
      closeHelp();closeInspector();layout.show(false);root.hidden=!origin;panel.hidden=true;launcher.hidden=!origin;launcher.textContent='SilverCore · New encounter';open=false;lastKey=null;lastStamp='';selected=null;target=null;notice='';logOpen=false;rosterOpen=true;
      launcher.disabled=!!(origin?.error||origin?.busy||!origin?.ready);launcher.title=origin?.error??'Create a standalone encounter';return;
    }
    const {key,state:s,busy,entries,panelOnly,syncRequired,ready,revision,saveStatus,checkpoints=[],timelineNote,proposal,proposalFeedback}=view;
    const cursor={key,revision,round:s.round,actions:s.actions,next:s.next,controller:s.nextController};
    if(lastKey!==key){lastProposalId=null;lastFeedback='';traceOpen.clear();libraryScope='';viewTab='Battle';closeInspector();lastKey=key;open=true;selected=null;target=null;notice='';logOpen=false;rosterOpen=true;lastStamp='';}
    if(proposal?.id&&lastProposalId!==proposal.id){open=true;viewTab='GM';panel.scrollTop=0;try{libraryScope=window.localStorage.getItem('silvercore.last-library')??'';}catch{libraryScope='';}notice='Proposal ready for review.';}
    const feedbackStamp=JSON.stringify(proposalFeedback??null);
    if(proposalFeedback&&proposalFeedback.attemptsRemaining===0&&lastFeedback!==feedbackStamp){open=true;viewTab='GM';panel.scrollTop=0;notice='No proposal created. Review the validation error below.';}
    lastFeedback=feedbackStamp;
    lastProposalId=proposal?.id??null;
    const stamp=JSON.stringify([key,s.round,s.actions,s.next,s.nextController,s.delegatedActor,s.outcome,busy,panelOnly,syncRequired,ready,entries.length,revision,saveStatus,proposal?.id,proposal?.editVersion,proposalFeedback]);
    if(!force&&stamp===lastStamp)return;
    const token=JSON.stringify([key,s.round,s.actions,s.next,s.nextController,s.delegatedActor,s.outcome,revision]);
    if(token!==choicesToken){choicesToken=token;selected=null;target=null;notice='';}
    lastStamp=stamp;
    root.hidden=false;
    launcher.disabled=false;launcher.title='Open SilverCore';
    launcher.textContent=s.outcome?'SilverCore · '+s.outcome:'SilverCore · R'+s.round+' · '+nameOf(s,s.next);
    launcher.hidden=open;launcher.setAttribute('aria-expanded',String(open));panel.hidden=!open;layout.show(open);
    if(!open){closeHelp();closeInspector();return;}
    closeHelp();
    const scroll=panel.scrollTop;panel.className='sc-panel';panel.replaceChildren();
    const header=el('header','sc-header');
    const heading=el('div','sc-drag-heading');heading.tabIndex=0;heading.setAttribute('aria-label','Move combat panel with arrow keys');heading.title='Drag to move, or use arrow keys';heading.append(el('h2','sc-title','SilverCore'),el('p','sc-subtitle','Sandbox · '+s.encounter));
    const close=button('Minimize','sc-quiet',()=>{open=false;render(true);});close.setAttribute('aria-label','Minimize combat panel');
    const controls=el('div','sc-window-controls');
    const reset=button('Reset','sc-quiet',()=>layout.reset());reset.title='Reset panel size and position';reset.setAttribute('aria-label','Reset panel size and position');
    const newButton=button('New encounter','sc-quiet',()=>edit(bridge.setupView?.()));newButton.disabled=busy||!ready||!origin;controls.append(newButton,reset,close);header.append(heading,controls);layout.header(header,heading);panel.append(header);
    const top=el('div','sc-turn');
    const turnText=el('div');turnText.append(el('div','sc-overline','ROUND '+s.round+' · '+s.actions+' ACTIONS'),el('h3','',s.outcome??nameOf(s,s.next)));
    top.append(turnText,el('span','sc-pill '+(s.nextController==='PLAYER'?'sc-you':''),s.outcome?'ENDED':s.nextController==='PLAYER'?'YOUR TURN':'GM TURN'));panel.append(top);
    const order=el('div','sc-order');order.setAttribute('aria-label','Turn order');
    for(const slot of s.turnSlots??s.order.map(id=>({id,state:s.next===id?'NEXT':s.skipped.includes(id)?'SKIPPED':s.done.includes(id)?'DONE':'PENDING'}))){
      const {id,state}=slot;
      const cls='sc-order-chip'+(state==='NEXT'?' sc-now':'')+(['DONE','SKIPPED','CANCELLED'].includes(state)?' sc-spent':'');
      const name=(state==='SKIPPED'?'↷ ':state==='DONE'?'✓ ':'')+nameOf(s,id);
      const ally=s.actors.find(a=>a.id===id&&a.side==='ALLY');
      const step=ally?button(name,cls+' sc-inspect-chip',()=>showInspector(id)):el('span',cls,name);
      if(ally){step.title='Inspect '+ally.name+' abilities';step.setAttribute('aria-label','Inspect '+ally.name+' abilities from turn order');}
      order.append(step);
    }
    panel.append(order);
    const settings=el('div','sc-settings');
    const label=el('label','sc-lock-label');const cb=el('input');cb.type='checkbox';cb.checked=panelOnly;cb.disabled=busy||!ready||!!s.outcome;
    cb.addEventListener('change',()=>{const r=bridge.setPanelOnly({...cursor,value:cb.checked});notice=r.ok?'':r.message;render(true);});
    label.append(cb,el('span','','Panel-only player actions'));settings.append(label,info('Panel-only player actions','When enabled, controlled characters must act through this panel. The GM still controls enemies and explicitly delegated companions.'));
    const local=el('span','sc-local','Local · no model calls');settings.append(local);panel.append(settings);
    if(saveStatus)panel.append(el('p','sc-save-state',saveStatus));
    if(timelineNote)panel.append(el('p','sc-notice',timelineNote));
    const nav=el('nav','sc-nav');nav.setAttribute('aria-label','Combat sections');
    for(const [tab,label] of [['Battle','Battle'],['GM',proposal?'GM · Review':'GM'],['Log','Log · '+entries.length],['Saves','Saves · '+checkpoints.length]]){
      const b=button(label,'sc-tab',()=>{viewTab=tab;panel.scrollTop=0;render(true)});b.setAttribute('aria-pressed',String(viewTab===tab));nav.append(b);
    }
    panel.append(nav);
    if(notice){const n=el('p','sc-notice',notice);n.setAttribute('role','status');panel.append(n);}
    const gm=el('section','sc-gm-pane');gm.hidden=viewTab!=='GM';
    const prep=(name,mode)=>{const b=button(name,'sc-secondary',()=>{
      const r=bridge.prepareRequest({...cursor,mode});notice=r.ok?'Request prepared. Review the chat input and send.':r.message;
      if(r.ok)open=false;render(true);
    });b.disabled=busy||!ready||!!proposal;return b;};
    if(proposal){
      const p=proposal.data,review=el('div','sc-proposal-card');
      review.append(el('div','sc-overline','PENDING HUMAN REVIEW'),el('h3','',p.title),el('p','sc-hint',p.rationale),el('div','sc-help-body',proposal.description));
      if(p.actor)review.append(el('p','sc-hint','Actor: '+nameOf(s,p.actor)+' · Round '+p.round+' · Action '+p.actionIndex));
      const decision=(label,choice,cls)=>{const b=button(label,cls,()=>{
        if(choice==='APPROVE'&&!globalThis.window?.confirm('Commit this proposal? It consumes the current turn.'))return;
        if(choice==='SAVE'&&!globalThis.window?.confirm('Save this definition to the named local library?'))return;
        const r=bridge.reviewProposal({...cursor,id:proposal.id,editVersion:proposal.editVersion,decision:choice,scope:libraryScope});notice=r.ok?(choice==='APPROVE'?'Proposal committed.':choice==='SAVE'?'Ability saved to library.':choice==='REVISE'?'Proposal rejected. Edit the chat draft, then Prepare proposal and Send.':'Proposal rejected.'):r.message;
        if(r.ok&&choice==='APPROVE')viewTab='Battle';render(true);
      });b.disabled=busy||!ready;return b;};
      const editRequest=data=>bridge.reviewProposal({...cursor,id:proposal.id,editVersion:proposal.editVersion,decision:'EDIT',data});
      const applyEdit=data=>{const r=editRequest(data);if(!r.ok)throw new Error(r.message);notice='Proposal updated. Review the revised mechanics before approval.';render(true);};
      if(p.definition){
        const openDesign=button('Edit proposed ability','sc-secondary',()=>{
          closeHelp();closeInspector();panel.className='sc-panel sc-studio-window sc-proposal-editor';panel.replaceChildren();
          const head=el('header','sc-header'),title=el('div','sc-drag-heading');title.tabIndex=0;title.append(el('h2','sc-title','SilverCore Studio'),el('p','sc-subtitle','GM proposal · draft'));
          head.append(title,button('Cancel','sc-quiet',()=>render(true)));layout.header(head,title);panel.append(head);
          const outer=el('div','sc-editor');panel.append(outer);
          const targetField=el('label','sc-edit-field'),targetInput=el('input');targetInput.value=p.target??'';targetInput.type='text';
          if(p.type==='IMPROVISE'){targetField.append(el('span','','Target token'),targetInput);outer.append(targetField);}
          const host=el('div','sc-editor');outer.append(host);
          mountAbilityDesigner(host,{initial:p.definition,heading:'Edit GM ability proposal',onCancel:()=>render(true),onApply:definition=>applyEdit({...p,title:definition.name,definition,...(p.type==='IMPROVISE'?{target:targetInput.value.trim()}:{})})});
        });openDesign.disabled=busy||!ready;review.append(openDesign);
      }
      const advanced=el('details','sc-details');advanced.append(el('summary','','Edit proposal JSON (advanced)'));
      const json=el('textarea','sc-edit-json');json.rows=10;json.value=JSON.stringify(p,null,2);json.setAttribute('aria-label','Proposal JSON');
      const issue=el('p','sc-hint');issue.setAttribute('role','status');
      const update=button('Validate proposal edit','sc-secondary',()=>{try{applyEdit(JSON.parse(json.value));}catch(e){issue.textContent=e.message;}});update.disabled=busy||!ready;
      advanced.append(el('p','sc-hint','Edits remain uncommitted. Type, actor and combat cursor cannot change.'),json,update,issue);review.append(advanced);
      if(p.definition){const label=el('label','sc-edit-field');label.append(el('span','','Ability library name (optional for single use)'));const input=el('input');input.type='text';input.value=libraryScope;input.addEventListener('input',()=>libraryScope=input.value);label.append(input);review.append(label);
      let names=[];try{names=listAbilityLibraries(window.localStorage)}catch{}
      if(names.length){const picker=el('label','sc-edit-field'),select=el('select');picker.append(el('span','','Choose saved library'));for(const name of ['',...names]){const opt=el('option','',name||'Choose library');opt.value=name;select.append(opt)}select.value=names.includes(libraryScope)?libraryScope:'';select.addEventListener('change',()=>{libraryScope=select.value;input.value=libraryScope});picker.append(select);review.append(picker);}
      review.append(decision('Save ability to library','SAVE','sc-secondary'));}
      const buttons=el('div','sc-editor-toolbar');
      if(p.type!=='ABILITY_DRAFT')buttons.append(decision('Approve & execute','APPROVE','sc-primary'));
      buttons.append(decision('Reject proposal','REJECT','sc-secondary'),decision('Reject & revise','REVISE','sc-secondary'));review.append(buttons);gm.append(review);
    }else{
      if(proposalFeedback)gm.append(el('div','sc-notice','GM proposal rejected: '+proposalFeedback.message+' · '+(proposalFeedback.attemptsRemaining?'One correction allowed.':'Retry limit reached. Prepare a fresh request.')));
      gm.append(el('h3','sc-section-title','Interact with the GM'),el('p','sc-hint','Type your request in chat first if desired, then prepare the request and Send. These modes never advance combat automatically.'));
      if(!s.outcome)gm.append(prep('Prepare dialogue','DIALOGUE'),prep('Prepare proposal','PROPOSAL'));
      gm.append(prep(s.outcome?'Prepare final narration':'Prepare narration','NARRATION'),el('p','sc-hint','Dialogue is free. Consequential actions require a proposal and explicit approval. Unsaved proposals are discarded on refresh or combat changes.'));
    }
    panel.append(gm);
    const combat=el('div','sc-combat-grid');combat.hidden=viewTab!=='Battle';
    const actions=el('section','sc-actions');actions.setAttribute('aria-label','Combat actions');
    if(s.outcome){
      actions.append(el('p','sc-hint','Encounter complete. Request final narration in the GM tab or start a new sandbox.'),prep('Prepare final narration','NARRATION'));
    }else if(proposal){
      actions.append(el('p','sc-notice','Review or reject the pending GM proposal before continuing.'),button('Review GM proposal','sc-primary',()=>{viewTab='GM';panel.scrollTop=0;render(true)}));
    }else if(!ready||busy){
      actions.append(el('p','sc-hint',!ready?'Generation safety hooks unavailable; use chat controls.':'GM response in progress. Wait for it to finish or stop it in SillyTavern.'));
    }else if(s.nextController==='PLAYER'){
      actions.append(el('h3','sc-section-title','Choose an ability'));
      const grid=el('div','sc-ability-grid');
      for(const b of s.nextAbilities){
        const item=button(b.name,'sc-ability'+(selected===b.id?' sc-selected':''),()=>{selected=b.id;target=b.targets.length===1?b.targets[0]:null;notice='';render(true);});
        item.append(el('small','',b.mpCost?b.mpCost+' MP':'Free'));
        item.setAttribute('aria-pressed',String(selected===b.id));item.title=abilityHelp(b);const wrap=el('div','sc-choice');wrap.append(item,info(b.name,abilityHelp(b)));grid.append(wrap);
      }
      actions.append(grid);
      const cooling=s.unavailableAbilities.filter(x=>x.reason==='COOLDOWN');
      const unmet=s.unavailableAbilities.filter(x=>x.reason==='REQUIREMENT');if(unmet.length){const actor=s.actors.find(a=>a.id===s.next);actions.append(el('p','sc-hint','Requirements not met: '+unmet.map(x=>actor.abilities?.find(b=>b.id===x.id)?.name??x.id).join(' · ')));}
      if(cooling.length){const actor=s.actors.find(a=>a.id===s.next);actions.append(el('p','sc-hint','Cooling down: '+cooling.map(x=>(actor.abilities?.find(b=>b.id===x.id)?.name??x.id)+' (ready R'+x.readyRound+')').join(' · ')));}
      const ability=s.nextAbilities.find(b=>b.id===selected);
      if(ability){
        actions.append(el('h3','sc-section-title',ability.targetMode==='SELECTED'?'Choose up to '+(ability.maxTargets??2)+' targets':ability.targetMode==='ROW'?'Choose a row':ability.targetMode==='ALL'?'Confirm all targets':'Choose a target'));
        const grid=el('div','sc-target-grid');
        const selectedMode=ability.targetMode==='SELECTED';
        const chosen=ability.targetGroups?.[target]??[];
        const ids=selectedMode?[...new Set(Object.values(ability.targetGroups).flat())]:ability.targets;
        for(const id of ids){
          const group=selectedMode?[id]:ability.targetGroups?.[id]??[id];
          const isSelected=selectedMode?chosen.includes(id):target===id;
          const label=selectedMode?nameOf(s,id):ability.targetGroups?(ability.targetMode==='ROW'?id+' · ':ability.targetMode==='ALL'?'All · ':'')+group.map(x=>nameOf(s,x)).join(', '):nameOf(s,id);
          const item=button(label,'sc-target'+(isSelected?' sc-selected':''),()=>{
            if(selectedMode){
              const set=new Set(chosen);if(set.has(id))set.delete(id);else set.add(id);
              if(!set.size)target=null;
              else {const token=ability.targets.find(k=>ability.targetGroups[k].length===set.size&&ability.targetGroups[k].every(x=>set.has(x)));if(!token){notice='Select up to '+(ability.maxTargets??2)+' targets.';render(true);return;}target=token;}
            }else target=id;
            notice='';render(true);
          });
          const notes=group.flatMap(x=>(ability.targetNotes?.[x]??[]).map(n=>group.length>1?nameOf(s,x)+': '+n:n));
          if(notes.length)item.append(el('small','',notes.join(' · ')));
          item.setAttribute('aria-pressed',String(isSelected));if(notes.length){const explanation=notes.map(noteHelp).join('\n');item.title=explanation;const wrap=el('div','sc-choice');wrap.append(item,info(label,explanation));grid.append(wrap);}else grid.append(item);
        }
        actions.append(grid);
        const confirm=button('Execute '+ability.name,'sc-primary',()=>{
          const r=bridge.execute({...cursor,actor:s.next,ability:ability.id,target});
          notice=r.ok?'':r.message;render(true);
        });confirm.disabled=!target||!ability.targets.includes(target);actions.append(confirm);
      }
      if(s.next!==s.playerId){
        const delegate=button('Let GM choose this turn','sc-secondary',()=>{
          const r=bridge.delegate({...cursor,actor:s.next});notice=r.ok?'':r.message;render(true);
        });actions.append(delegate);
      }
      actions.append(el('p','sc-hint','Choose, then Execute. This commits the turn immediately without an AI request.'));
    }else{
      actions.append(el('p','sc-hint',s.controlledAlive.length?'GM controls this turn. Prepare a handoff, then send it in chat.':'All your controlled characters are down. NPC continuation requires your approval.'));
      const handoff=button('Prepare GM handoff','sc-primary',()=>{
        const r=bridge.handoff(cursor);
        notice=r.ok?'Handoff ready in chat. Review and press Send.':r.message;
        if(r.ok){open=false;}
        render(true);
      });actions.append(handoff);
      if(syncRequired)actions.append(el('p','sc-hint','Local actions have committed. Handoff includes the authoritative update.'));
    }
    const roster=el('details','sc-details sc-battlefield');roster.open=rosterOpen;roster.addEventListener('toggle',()=>{rosterOpen=roster.open;});
    roster.append(el('summary','','Battlefield'));
    const teams=el('div','sc-teams');
    const ability=s.nextAbilities.find(b=>b.id===selected);
    const legal=new Set(ability?ability.targetGroups?Object.values(ability.targetGroups).flat():ability.targets:[]);
    const chosen=new Set(ability&&target?ability.targetGroups?.[target]??[target]:[]);
    for(const side of ['ALLY','ENEMY']){
      const team=el('section','sc-team');team.append(el('h3','sc-team-title',side==='ALLY'?'Party':'Enemies'));
      for(const a of s.actors.filter(a=>a.side===side))team.append(actorCard(a,s,info,showInspector,legal.has(a.id),chosen.has(a.id)));
      teams.append(team);
    }
    roster.append(teams);combat.append(roster,actions);panel.append(combat);
    if(entries.length){const latest=el('div','sc-latest',logText(entries.at(-1),s));latest.hidden=viewTab!=='Battle';panel.append(latest);}
    const log=el('details','sc-details sc-log');log.open=true;log.hidden=viewTab!=='Log';log.addEventListener('toggle',()=>{logOpen=log.open;});
    log.append(el('summary','','Combat log · '+entries.length));
    if(!entries.length)log.append(el('p','sc-hint','No actions committed yet.'));
    for(const entry of entries.slice(-30).reverse()){
      const item=el('div','sc-log-entry');item.append(el('div','sc-log-line',logText(entry,s)),el('small','sc-log-source',entry.source==='PANEL'?'Panel':'GM / Chat'));
      for(const result of entry.result?.targetResults??[]){
        item.append(el('div','sc-log-effect',nameOf(s,result.target)+' · '+(result.effectiveHealing!==undefined?'+'+result.effectiveHealing+' HP':result.effectiveDamage!==undefined?result.effectiveDamage+' HP lost':'Effect')+(result.hpAfter!==undefined?' · '+result.hpAfter+' HP left':'')));
      }
      for(const event of entry.result?.events??[])item.append(el('div','sc-log-effect',event));
      if(entry.trace){
        const d=el('details','sc-math');const traceKey=key+':'+entry.index+':'+entry.action;d.open=traceOpen.has(traceKey);d.addEventListener('toggle',()=>d.open?traceOpen.add(traceKey):traceOpen.delete(traceKey));
        d.append(el('summary','','Calculation details'));
        const r=entry.trace;d.append(el('div','sc-log-effect','MP: '+r.mpBefore+' → '+r.mpAfter));
        for(const hit of r.hits??[]){
          const lines=[(hit.target?nameOf(s,hit.target)+' · ':'')+'Hit '+hit.hit+' · '+hit.category,'Attack '+hit.attackStat+' · raw '+hit.raw+' − defense '+hit.defenseStat+' = '+hit.net,'Affinity '+hit.affinity+' · proficiency ×'+hit.proficiency+' · opening ×'+hit.opening+' · modified '+hit.modified];
          if(hit.absorbed)lines.push('Absorbed as healing: '+hit.effectiveHealing);
          else lines.push('Outgoing ×'+hit.outgoing+' · incoming ×'+hit.incoming+' · after Defend '+hit.afterDefend+' − guard '+hit.guard+' − barrier '+hit.barrier+' = '+hit.damage+' ('+hit.effectiveDamage+' HP lost)');
          lines.push('HP '+hit.hpBefore+' → '+hit.hpAfter);d.append(el('div','sc-math-hit',lines.join('\n')));
        }
        for(const t of r.targetResults??[r])if(t.healing!==undefined)d.append(el('div','sc-log-effect',nameOf(s,t.target??r.target)+' · computed heal '+t.healing+' · effective '+t.effectiveHealing+' · HP '+t.hpBefore+' → '+t.hpAfter));
        if(r.powerFactors)d.append(el('div','sc-log-effect','Conditional power factors: '+r.powerFactors.join(' × ')));
        for(const t of r.targetResults??[])if(t.powerFactors)d.append(el('div','sc-log-effect',nameOf(s,t.target)+' power factors: '+t.powerFactors.join(' × ')));
        item.append(d);
      }
      log.append(item);
    }
    panel.append(log);
    const saves=el('details','sc-details');saves.open=true;saves.hidden=viewTab!=='Saves';saves.addEventListener('toggle',()=>{saveOpen=saves.open;});saves.append(el('summary','','Combat saves · '+checkpoints.length));
    const saveButton=button('Create checkpoint','sc-secondary',()=>{const r=bridge.checkpoint(cursor);notice=r.ok?'Checkpoint created.':r.message;render(true);});saveButton.disabled=busy||!ready||checkpoints.length>=12;
    const retry=button('Save again','sc-secondary',()=>{const r=bridge.retrySave(cursor);notice=r.ok?'Save requested.':r.message;render(true);});retry.disabled=busy||!ready;
    const saveControls=el('div','sc-save-controls');saveControls.append(saveButton,retry);saves.append(saveControls);
    for(const c of checkpoints){
      const row=el('div','sc-checkpoint');row.append(el('span','',c.label));
      const restore=button('Restore','sc-quiet',()=>{
        if(!globalThis.window?.confirm('Restore '+c.label+'? Later battle actions and checkpoints will be discarded. Chat messages will NOT be undone.'))return;
        const r=bridge.restore({...cursor,id:c.id,confirm:true});notice=r.ok?'Checkpoint restored.':r.message;render(true);
      });restore.disabled=busy||!ready;row.append(restore);saves.append(row);
    }
    saves.append(el('p','sc-hint','Only sandbox combat is restored, not chat history. Use one device at a time; confirm server saves by reopening the chat before switching devices.'));panel.append(saves);
    panel.scrollTop=Math.min(scroll,panel.scrollHeight);
    updateInspector(view);
  }
  const onRefresh=()=>{try{refresh();}catch(e){console.warn('[SilverCore] Panel refresh failed',e);root.hidden=true;}};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!inspector.hidden){closeInspector();return;}if(e.key==='Escape'&&!help.hidden){closeHelp();return;}if(e.key==='Escape'&&editing){editing=null;lastStamp='';render(true);return;}if(e.key==='Escape'&&open){open=false;render(true);}});
  const timer=setInterval(onRefresh,750);
  onRefresh();
  return {refresh:onRefresh,destroy(){clearInterval(timer);layout.destroy();root.remove();}};
}
