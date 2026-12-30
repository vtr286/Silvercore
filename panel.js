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
function actorCard(a,s){
  const card=el('article','sc-unit'+(a.id===s.next?' sc-current':'')+(a.hp===0?' sc-down':''));
  const line=el('div','sc-unit-title');line.append(el('strong','',a.name),el('span','sc-id',a.id));card.append(line);
  const meta=el('div','sc-unit-meta');meta.append(el('span','',s.formation?a.row:'') ,el('span','',a.controller==='PLAYER'?'YOU':'GM'));card.append(meta);
  card.append(meter('HP',a.hp,a.maxHP,a.hp/a.maxHP<=.25?'sc-low':'sc-hp'));
  if(a.maxMP>0)card.append(meter('MP',a.mp,a.maxMP,'sc-mp'));
  const effects=el('div','sc-statuses');
  if(a.hp===0)effects.append(el('span','sc-status sc-bad','DOWN'));
  else{
    if(a.defending)effects.append(el('span','sc-status sc-good','DEFEND'));
    for(const e of a.statuses??[])effects.append(el('span','sc-status '+(['REGEN','BARRIER','WARD','PROTECT','SHELL','MIGHT','EMPOWER','HASTE'].includes(e.status)?'sc-good':'sc-bad'),statusLabel(e)));
  }
  if(effects.childElementCount)card.append(effects);
  return card;
}
function logText(entry,s){
  const r=entry.result;
  if(entry.kind==='DELEGATE')return 'R'+entry.round+' · '+nameOf(s,entry.actor)+' delegated to GM';
  const t=r.target===r.actor?'':r.rowAfter?' → '+r.rowAfter:' → '+nameOf(s,r.target);
  const impact=r.healing!==undefined?' · +'+r.effectiveHealing+' HP':r.damage!==undefined?' · '+r.damage+' dmg'+(r.effectiveDamage!==r.damage?' ('+r.effectiveDamage+' HP lost)':''):'';
  return 'R'+r.round+' · '+nameOf(s,r.actor)+' · '+entry.abilityName+t+impact+(r.mpAfter!==undefined?' · '+r.mpAfter+' MP':'');
}
export function installPanel(bridge){
  if(typeof document==='undefined'||!document.body)return null;
  if(document.getElementById('silvercore-panel-root'))return null;
  const root=el('div');root.id='silvercore-panel-root';root.hidden=true;
  const launcher=button('SilverCore','sc-launch',()=>{open=true;render(true);});launcher.setAttribute('aria-expanded','false');
  const panel=el('section','sc-panel');panel.setAttribute('aria-label','SilverCore combat');panel.hidden=true;
  root.append(launcher,panel);document.body.append(root);
  let open=false,lastKey=null,lastStamp='',selected=null,target=null,notice='',choicesToken='',logOpen=false,rosterOpen=true;
  function refresh(){render(false);}
  function render(force=false){
    const view=bridge.view();
    if(!view){root.hidden=true;open=false;lastKey=null;lastStamp='';selected=null;target=null;notice='';logOpen=false;rosterOpen=true;return;}
    const {key,state:s,busy,entries,panelOnly,syncRequired,ready}=view;
    if(lastKey!==key){lastKey=key;open=true;selected=null;target=null;notice='';logOpen=false;rosterOpen=true;lastStamp='';}
    const stamp=JSON.stringify([key,s.round,s.actions,s.next,s.nextController,s.delegatedActor,s.outcome,busy,panelOnly,syncRequired,ready,entries.length]);
    if(!force&&stamp===lastStamp)return;
    const token=JSON.stringify([key,s.round,s.actions,s.next,s.nextController,s.delegatedActor,s.outcome]);
    if(token!==choicesToken){choicesToken=token;selected=null;target=null;notice='';}
    lastStamp=stamp;
    root.hidden=false;
    launcher.textContent=s.outcome?'SilverCore · '+s.outcome:'SilverCore · R'+s.round+' · '+nameOf(s,s.next);
    launcher.hidden=open;launcher.setAttribute('aria-expanded',String(open));panel.hidden=!open;
    if(!open)return;
    const scroll=panel.scrollTop;panel.replaceChildren();
    const header=el('header','sc-header');
    const heading=el('div');heading.append(el('h2','sc-title','SilverCore'),el('p','sc-subtitle','Sandbox · '+s.encounter));
    const close=button('Minimize','sc-quiet',()=>{open=false;render(true);});close.setAttribute('aria-label','Minimize combat panel');
    header.append(heading,close);panel.append(header);
    const top=el('div','sc-turn');
    const turnText=el('div');turnText.append(el('div','sc-overline','ROUND '+s.round+' · '+s.actions+' ACTIONS'),el('h3','',s.outcome??nameOf(s,s.next)));
    top.append(turnText,el('span','sc-pill '+(s.nextController==='PLAYER'?'sc-you':''),s.outcome?'ENDED':s.nextController==='PLAYER'?'YOUR TURN':'GM TURN'));panel.append(top);
    const order=el('div','sc-order');order.setAttribute('aria-label','Turn order');
    for(const id of s.order){
      const step=el('span','sc-order-chip'+(s.next===id?' sc-now':'')+(s.done.includes(id)||s.skipped.includes(id)?' sc-spent':''),
        (s.skipped.includes(id)?'↷ ':s.done.includes(id)?'✓ ':'')+nameOf(s,id));order.append(step);
    }
    panel.append(order);
    const settings=el('div','sc-settings');
    const label=el('label','sc-lock-label');const cb=el('input');cb.type='checkbox';cb.checked=panelOnly;cb.disabled=busy||!ready||!!s.outcome;
    cb.addEventListener('change',()=>{const r=bridge.setPanelOnly({key,round:s.round,actions:s.actions,next:s.next,controller:s.nextController,value:cb.checked});notice=r.ok?'':r.message;render(true);});
    label.append(cb,el('span','','Panel-only player actions'));settings.append(label);
    const local=el('span','sc-local','Local · no API for taps');settings.append(local);panel.append(settings);
    const actions=el('section','sc-actions');actions.setAttribute('aria-label','Combat actions');
    if(notice){const n=el('p','sc-notice',notice);n.setAttribute('role','status');actions.append(n);}
    if(s.outcome){
      actions.append(el('p','sc-hint','Encounter complete. Open a new disposable chat to start another sandbox.'));
    }else if(!ready||busy){
      actions.append(el('p','sc-hint',!ready?'Generation safety hooks unavailable; use chat controls.':'GM response in progress. Wait for it to finish or stop it in SillyTavern.'));
    }else if(s.nextController==='PLAYER'){
      actions.append(el('h3','sc-section-title','Choose an ability'));
      const grid=el('div','sc-ability-grid');
      for(const b of s.nextAbilities){
        const item=button(b.name,'sc-ability'+(selected===b.id?' sc-selected':''),()=>{selected=b.id;target=b.targets.length===1?b.targets[0]:null;notice='';render(true);});
        item.append(el('small','',b.mpCost?b.mpCost+' MP':'Free'));
        item.setAttribute('aria-pressed',String(selected===b.id));grid.append(item);
      }
      actions.append(grid);
      const ability=s.nextAbilities.find(b=>b.id===selected);
      if(ability){
        actions.append(el('h3','sc-section-title','Choose a target'));
        const grid=el('div','sc-target-grid');
        for(const id of ability.targets){
          const item=button(nameOf(s,id),'sc-target'+(target===id?' sc-selected':''),()=>{target=id;notice='';render(true);});
          const notes=ability.targetNotes?.[id];if(notes?.length)item.append(el('small','',notes.join(' · ')));
          item.setAttribute('aria-pressed',String(target===id));grid.append(item);
        }
        actions.append(grid);
        const confirm=button('Execute '+ability.name,'sc-primary',()=>{
          const r=bridge.execute({key,round:s.round,actions:s.actions,actor:s.next,ability:ability.id,target});
          notice=r.ok?'':r.message;render(true);
        });confirm.disabled=!target||!ability.targets.includes(target);actions.append(confirm);
      }
      if(s.next!==s.playerId){
        const delegate=button('Let GM choose this turn','sc-secondary',()=>{
          const r=bridge.delegate({key,round:s.round,actions:s.actions,actor:s.next});notice=r.ok?'':r.message;render(true);
        });actions.append(delegate);
      }
      actions.append(el('p','sc-hint','Choose, then Execute. This commits the turn immediately without an AI request.'));
    }else{
      actions.append(el('p','sc-hint',s.controlledAlive.length?'GM controls this turn. Prepare a handoff, then send it in chat.':'All your controlled characters are down. NPC continuation requires your approval.'));
      const handoff=button('Prepare GM handoff','sc-primary',()=>{
        const r=bridge.handoff({key,round:s.round,actions:s.actions,next:s.next,controller:s.nextController});
        notice=r.ok?'Handoff ready in chat. Review and press Send.':r.message;
        if(r.ok){open=false;}
        render(true);
      });actions.append(handoff);
      if(syncRequired)actions.append(el('p','sc-hint','Local actions have committed. Handoff includes the authoritative update.'));
    }
    panel.append(actions);
    const roster=el('details','sc-details');roster.open=rosterOpen;roster.addEventListener('toggle',()=>{rosterOpen=roster.open;});
    roster.append(el('summary','','Battlefield'));
    const teams=el('div','sc-teams');
    for(const side of ['ALLY','ENEMY']){
      const team=el('section','sc-team');team.append(el('h3','sc-team-title',side==='ALLY'?'Party':'Enemies'));
      for(const a of s.actors.filter(a=>a.side===side))team.append(actorCard(a,s));
      teams.append(team);
    }
    roster.append(teams);panel.append(roster);
    const log=el('details','sc-details sc-log');log.open=logOpen;log.addEventListener('toggle',()=>{logOpen=log.open;});
    log.append(el('summary','','Combat log · '+entries.length));
    if(!entries.length)log.append(el('p','sc-hint','No actions committed yet.'));
    for(const entry of entries.slice(-30).reverse()){
      const item=el('div','sc-log-entry');item.append(el('div','sc-log-line',logText(entry,s)),el('small','sc-log-source',entry.source==='PANEL'?'Panel':'GM / Chat'));
      for(const event of entry.result?.events??[])item.append(el('div','sc-log-effect',event));
      log.append(item);
    }
    panel.append(log);
    panel.scrollTop=Math.min(scroll,panel.scrollHeight);
  }
  const onRefresh=()=>{try{refresh();}catch(e){console.warn('[SilverCore] Panel refresh failed',e);root.hidden=true;}};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open){open=false;render(true);}});
  const timer=setInterval(onRefresh,750);
  onRefresh();
  return {refresh:onRefresh,destroy(){clearInterval(timer);root.remove();}};
}
