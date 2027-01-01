import test from 'node:test';
import assert from 'node:assert/strict';
import {fitLayout,changeLayout} from './panel.js';
// Minimal DOM harness: tests event wiring and tool/panel integration, not visual layout.
class Node {
 constructor(tag){this.tagName=tag;this.children=[];this.handlers={};this.style={};this.attrs={};this.hidden=false;this.checked=false;this.disabled=false;this.value='';this._text='';this.scrollTop=0;this.scrollHeight=0;}
 set textContent(x){this._text=String(x);this.children=[]} get textContent(){return [this._text,...this.children.map(c=>c.textContent)].filter(Boolean).join(' ')}
 get childElementCount(){return this.children.length} append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes;this._text=''}
 setAttribute(k,v){this.attrs[k]=v} addEventListener(k,f){(this.handlers[k]??=[]).push(f)}
 dispatchEvent(e){for(const f of this.handlers[e.type]??[])f(e)}
 click(){if(!this.disabled)this.dispatchEvent({type:'click'})} focus(){} getClientRects(){return []}
 setPointerCapture(id){this.pointer=id} hasPointerCapture(id){return this.pointer===id} releasePointerCapture(id){if(this.pointer===id)this.pointer=null}
}
const descendants=n=>[n,...n.children.flatMap(descendants)];
test('panel integration: direct actions, locks, sync, handoff, delegation and chat isolation',async()=>{
 const body=new Node('body');const input=new Node('textarea');input.id='send_textarea';body.append(input);
 const send=new Node('button'),stop=new Node('button');send.id='send_but';stop.id='mes_stop';
 send.nodeType=stop.nodeType=1;send.getClientRects=()=>send.hidden?[]:[{}];stop.getClientRects=()=>stop.hidden?[]:[{}];stop.hidden=true;body.append(send,stop);
 globalThis.getComputedStyle=()=>({display:'block',visibility:'visible',opacity:'1'});
 globalThis.document={body,createElement:t=>new Node(t),getElementById:id=>descendants(body).find(n=>n.id===id),addEventListener(){}};
 const storage=new Map(),windowEvents={};
 globalThis.window={innerWidth:1000,innerHeight:800,confirm:()=>true,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},addEventListener:(k,f)=>windowEvents[k]=f,removeEventListener:k=>delete windowEvents[k]};
 const listeners={},tools={};const emit=n=>{for(const f of listeners[n]??[])f()};
 const metadata=new Map();const ctx={get chatMetadata(){if(!metadata.has(this.chatId))metadata.set(this.chatId,{});return metadata.get(this.chatId)},async saveMetadata(){return true},chatId:'one',characterId:0,characters:[{avatar:'test.png'}],chat:[],event_types:{APP_READY:'ready',GENERATION_STARTED:'start',GENERATION_ENDED:'end',GENERATION_STOPPED:'stop',CHAT_CHANGED:'chat'},eventSource:{on(n,f){(listeners[n]??=[]).push(f)}},registerFunctionTool(t){tools[t.name]=t}};
 globalThis.SillyTavern={getContext:()=>ctx};
 const originalInterval=globalThis.setInterval,originalNow=Date.now;let time=1000,poll;Date.now=()=>time;globalThis.setInterval=(fn,...a)=>{poll=fn;return originalInterval(fn,...a).unref();};
 try{
 await import('./index.js');emit('ready');
 const call=async(n,a)=>JSON.parse(await tools[n].action(a)), push=m=>ctx.chat.push({is_user:true,mes:m,send_date:String(ctx.chat.length)});
 const act=(round,actor,ability,target)=>call('SilverCoreAct',{round,actor,ability,target});
 const state=()=>call('SilverCoreState',{report:'DEBUG'});
 const root=document.getElementById('silvercore-panel-root');assert.ok(root);
 const all=()=>descendants(root), find=(tag,txt)=>all().find(n=>n.tagName===tag&&n.textContent.trim()===txt);
 const click=txt=>{const b=find('button',txt);assert.ok(b,'missing button '+txt);b.click();return b};
 push('START');assert.equal((await call('SilverCoreStart',{confirmation:'SILVERCORE_SANDBOX',scenario:'STATUS',controlMode:'FULL_PARTY'})).ok,true);
 assert.equal(root.hidden,false);assert.ok(root.textContent.includes('GM TURN'));
 // Inspect an allied member on an enemy turn, switch tabs, and never commit an action.
 const inspect=()=>all().find(n=>n.className==='sc-inspector');
 const mageCard=all().find(n=>n.attrs['aria-label']==='Inspect Mage abilities');assert.ok(mageCard);
 const beforeInspect=JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1);
 mageCard.click();assert.equal(inspect().hidden,false);assert.match(inspect().textContent,/Mage · Abilities/);assert.match(inspect().textContent,/Frost Lance/);
 assert.equal(descendants(inspect()).some(n=>n.tagName==='button'&&n.textContent.includes('Execute')),false);
 descendants(inspect()).find(n=>n.tagName==='button'&&n.textContent==='Healer').click();assert.match(inspect().textContent,/Mending Light/);
 assert.equal(JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1),beforeInspect);
 assert.equal(input.value,'');click('Close abilities');assert.equal(inspect().hidden,true);
 assert.equal((await state()).state.actions,0);

 // Mock rendered rect changes as styles are applied; test real pointer handlers.
 const panel=all().find(n=>n.className==='sc-panel');
 panel.getBoundingClientRect=()=>({left:parseFloat(root.style.left)||508,top:parseFloat(root.style.top)||180,width:parseFloat(panel.style.width)||480,height:parseFloat(panel.style.height)||550});
 const evt=(type,x,y,target)=>({type,pointerId:1,button:0,isPrimary:true,clientX:x,clientY:y,target,preventDefault(){},stopPropagation(){}});
 const header=all().find(n=>n.className==='sc-header');
 header.dispatchEvent(evt('pointerdown',600,200,header));
 root.dispatchEvent(evt('pointermove',300,160,root));root.dispatchEvent(evt('pointerup',300,160,root));
 assert.equal(root.style.left,'208px');assert.equal(root.style.top,'140px');
 const saved=JSON.parse(storage.get("silvercore.panel.layout.v1"));assert.deepEqual(saved,{x:208,y:140,w:480,h:550});
 const grip=all().find(n=>n.className==='sc-resize-grip sc-resize-se');
 grip.dispatchEvent(evt('pointerdown',688,690,grip));
 root.dispatchEvent(evt('pointermove',788,590,root));root.dispatchEvent(evt('pointerup',788,590,root));
 assert.equal(panel.style.width,'580px');assert.equal(panel.style.height,'450px');
 // Clamp into a narrow viewport without destroying preferred desktop geometry.
 window.innerWidth=360;window.innerHeight=640;windowEvents.resize();
 assert.equal(panel.style.width,'346px');assert.equal(root.style.left,'7px');
 window.innerWidth=1000;window.innerHeight=800;windowEvents.resize();
 assert.equal(panel.style.width,'580px');assert.equal(root.style.left,'208px');
 click('Minimize');assert.equal(root.style.left,'');click('SilverCore · R1 · Scout');assert.equal(root.style.left,'208px');
 // Reset restores actual responsive CSS defaults; no action consumed.
 click('Reset');assert.equal(storage.has("silvercore.panel.layout.v1"),false);assert.equal(root.style.left,'');assert.equal(panel.style.height,'');
 assert.equal((await state()).state.actions,0);
 stop.hidden=false;send.hidden=true;emit('start');assert.ok(root.textContent.includes('GM response in progress.'));
 all().find(n=>n.attrs['aria-label']==='Inspect Mage abilities from turn order').click();assert.equal(inspect().hidden,false);

 push('Continue until V');assert.equal((await act(1,'E2','venom_bite','V')).ok,true);assert.equal((await act(1,'E3','shadow_bolt','V')).ok,true);
 assert.ok(!find('button','Shield Bash 4 MP'));assert.equal(inspect().hidden,false);assert.match(inspect().textContent,/Frost Lance/);click('Close abilities');
 // Replicate live bug: no GENERATION_ENDED event after the two tool calls.
 time+=5000;poll();assert.ok(!find('button','Shield Bash 4 MP'));
 stop.hidden=true;send.hidden=false;poll();assert.ok(!find('button','Shield Bash 4 MP'));
 time+=1600;poll();assert.ok(find('button','Shield Bash 4 MP'));assert.ok(root.textContent.includes('YOUR TURN'));
 // A new generation immediately hides player actions again.
 emit('start');stop.hidden=false;send.hidden=true;poll();assert.ok(!find('button','Shield Bash 4 MP'));
 stop.hidden=true;send.hidden=false;emit('end');assert.ok(find('button','Shield Bash 4 MP'));
 const cb=all().find(n=>n.type==='checkbox');cb.checked=true;cb.dispatchEvent({type:'change'});
 push('I attack Scout');assert.equal((await act(1,'V','attack','E2')).code,'PANEL_ONLY');
 click('Shield Bash 4 MP');click('Scout');
 all().find(n=>n.attrs['aria-label']==='Inspect Healer abilities').click();assert.match(inspect().textContent,/Barrier/);click('Close abilities');assert.ok(find('button','Execute Shield Bash'));
 const old=click('Execute Shield Bash');old.click();
 let x=await state();assert.equal(x.state.actions,3);assert.equal(x.state.next,'A1');assert.equal(x.state.actors.find(a=>a.id==='E2').hp,50);assert.equal(x.localCommitted.length,1);assert.equal(x.localCommitted[0].source,'PANEL');
 click('Firebolt 4 MP');click('Scout WEAK');click('Execute Firebolt');
 assert.equal((await act(1,'E1','attack','V')).code,'SYNC_REQUIRED');
 input.value='keep this';click('Prepare GM handoff');assert.equal(input.value,'keep this');
 input.value='';click('Prepare GM handoff');const draft=input.value;assert.ok(draft.includes('A1 firebolt -> E2'));assert.ok(draft.includes('next E1 (GM)'));
 push(draft);input.value='';const e=await act(1,'E1','attack','V');assert.equal(e.ok,true);assert.equal(e.state.next,'A2');
 assert.equal((await act(1,'A2','renew','V')).code,'PANEL_ONLY');
 click('SilverCore · R1 · Healer');click('Let GM choose this turn');
 let d=await state();assert.equal(d.state.nextController,'GM');assert.equal(d.state.actions,5);assert.equal(d.state.delegatedActor,'A2');
 assert.equal((await act(1,'A2','renew','V')).ok,true);
 let y=await state();assert.equal(y.state.actions,6);assert.equal(y.state.next,'E3');assert.equal(y.state.delegatedActor,null);assert.equal(y.state.actors.find(a=>a.id==='V').hp,48);
 if(!find('button','Create checkpoint'))click('SilverCore · R2 · Hexcaster');
 click('Create checkpoint');
 assert.equal((await act(2,'E3','shadow_bolt','V')).ok,true);
 assert.equal((await state()).state.actions,7);
 all().filter(n=>n.tagName==='button'&&n.textContent==='Restore').at(-1).click();
 const restored=await state();assert.equal(restored.state.actions,6);assert.equal(restored.state.next,'E3');assert.equal(restored.state.actors.find(a=>a.id==='V').hp,48);assert.match(restored.timelineNote,/Checkpoint restored/);
 assert.equal(ctx.chatMetadata.silvercore_sandbox_v1.panelOnly,true);
 ctx.chatId='two';emit('chat');assert.equal(root.hidden,false);assert.equal(find('button','SilverCore · New encounter').hidden,false);
 click('SilverCore · New encounter');click('Add ally');click('Add enemy');
 const libraryName=all().find(n=>n.tagName==='label'&&n.children[0]?.textContent==='Ability library name').children[1];
 libraryName.value='Prototype campaign';libraryName.dispatchEvent({type:'input'});
 click('Save ability to library');assert.match(storage.get('silvercore.abilities.v1:Prototype%20campaign'),/attack/);
 click('Add library ability');assert.match(root.textContent,/Bracing Cut/);
 click('Validate draft');assert.match(root.textContent,/Valid · 8 actors/);
 click('Start encounter');let custom=await state();assert.equal(custom.state.actors.length,8);assert.equal(custom.state.actions,0);assert.equal(custom.state.controlMode,'FULL_PARTY');
 assert.equal(ctx.chatMetadata.silvercore_sandbox_v1.setup.scenario,'CUSTOM');assert.equal(ctx.chatMetadata.silvercore_sandbox_v1.setup.config.actors.length,8);assert.ok(ctx.chatMetadata.silvercore_sandbox_v1.setup.config.actors.find(a=>a.id==='V').abilities.some(a=>a.id==='bracing_cut'));
 // Contextual generation preview is local, with no writes until explicit Start.
 const beforeGen=JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1);
 click('New encounter');click('Generate enemy draft');
 assert.match(root.textContent,/Estimated threat:/);
 assert.match(root.textContent,/Generation snapshot/);assert.match(root.textContent,/Seed/);
 assert.equal(JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1),beforeGen);
 assert.equal((await state()).state.actors.length,8);
 click('Cancel');
 // Explicit cancellation does not replace state.
 click('New encounter');click('Cancel');assert.equal((await state()).state.actors.length,8);
 // Explicit replacement starts fresh, same save lineage.
 let previous=ctx.chatMetadata.silvercore_sandbox_v1;
 click('New encounter');click('Load SMOKE');click('Start encounter');
 custom=await state();assert.equal(custom.state.actors.length,4);assert.equal(custom.state.actions,0);
 assert.equal(ctx.chatMetadata.silvercore_sandbox_v1.id,previous.id);assert.equal(ctx.chatMetadata.silvercore_sandbox_v1.checkpoints.length,1);
 // Start a generated encounter and check its saved configuration.
 click('New encounter');click('Load SMOKE');click('Generate enemy draft');
 assert.match(root.textContent,/Generation snapshot/);
 click('Start encounter');
 const generated=await state();
 assert.equal(generated.state.encounter,'Forest · Normal encounter');assert.equal(generated.state.actions,0);
 assert.equal(generated.state.actors.filter(a=>a.side==='ALLY').length,2);
 assert.equal(ctx.chatMetadata.silvercore_sandbox_v1.setup.config.name,'Forest · Normal encounter');


 // Multi-slot tool handoff requires current action count and rejects omitted/replayed cursors.
 ctx.chatId='three';emit('chat');click('SilverCore · New encounter');
 const changeField=(label,value,type)=>{const f=all().find(n=>n.tagName==='label'&&n.children[0]?.textContent===label);assert.ok(f,label);const node=f.children[1];node.value=value;node.dispatchEvent({type});};
 changeField('Difficulty','HARD','change');changeField('Enemy count (0 = Auto)','1','input');changeField('Opening','AMBUSHED','change');
 changeField('Exact name','Varkesh','input');changeField('Species (optional)','Root horror','input');changeField('Mechanical template','treant','change');changeField('Campaign bestiary name','Test campaign','input');
 click('Add named enemy');click('Add named inputs to bestiary');
 assert.match(storage.get('silvercore.bestiary.v1:Test%20campaign'),/Varkesh/);
 const draftTool=await call('SilverCoreGenerate',{partyJson:JSON.stringify(ctx.chatMetadata?.silvercore_sandbox_v1?.setup?.config?.actors??(await import('./scenarios.js')).getScenario('STATUS').actors.filter(a=>a.side==='ALLY')),level:4,biome:'FOREST',difficulty:'NORMAL',namedEnemiesJson:'[{"name":"Lore adversary","family":"PLANT","level":7}]'});
 assert.equal(draftTool.ok,true);assert.equal(draftTool.config.actors.find(a=>a.side==='ENEMY').name,'Lore adversary');
 assert.equal(ctx.chatMetadata.silvercore_sandbox_v1,undefined);
 
 click('Generate enemy draft');assert.match(root.textContent,/3 slot\(s\)\/round/);click('Start encounter');
 const multi=await state();assert.equal(multi.state.nextController,'GM');assert.equal(multi.state.actors.find(a=>a.side==='ENEMY').roundActions,3);assert.equal(multi.state.actors.find(a=>a.side==='ENEMY').name,'Varkesh');assert.equal(multi.state.actors.find(a=>a.side==='ENEMY').identity.species,'Root horror');
 click('Prepare GM handoff');assert.match(input.value,/actionIndex 0/);push(input.value);input.value='';
 const a=multi.state.nextAbilities.find(a=>a.kind==='DAMAGE');const req={round:multi.state.round,actor:multi.state.next,ability:a.id,target:a.targets[0]};
 assert.equal((await call('SilverCoreAct',req)).code,'ACTION_INDEX_REQUIRED');
 const committed=await call('SilverCoreAct',{...req,actionIndex:0});assert.ok(committed.ok);assert.equal(committed.state.actions,1);
 assert.equal((await state()).state.turnSlots.filter(s=>s.id===req.actor).length,3);
 // Alpha.2: local selected targets and compact GM ALL results with a saved seed.
 ctx.chatId='four';emit('chat');click('SilverCore · New encounter');
 const cfg=(await import('./scenarios.js')).getScenario('STATUS');
 const catalogue=(await import('./abilities.js')).builtInAbilities();
 cfg.combatSeed='panel-alpha2';cfg.actors.find(x=>x.id==='V').spd=40;cfg.actors.find(x=>x.id==='V').matk=30;
 cfg.actors.find(x=>x.id==='V').abilities=[catalogue.find(x=>x.id==='chain_lightning')];
 const caster=cfg.actors.find(x=>x.id==='E3');caster.spd=35;caster.abilities=[catalogue.find(x=>x.id==='frost_nova')];caster.mp=20;
 const textbox=all().find(n=>n.attrs['aria-label']==='Encounter JSON');textbox.value=JSON.stringify(cfg);click('Import JSON');click('Start encounter');
 click('Chain Lightning 8 MP');click('Sentinel');click('Scout');click('Execute Chain Lightning');
 click('Prepare GM handoff');assert.match(input.value,/E1,E2/);push(input.value);input.value='';
 let grouped=await state();assert.equal(grouped.state.actions,1);assert.deepEqual(grouped.localCommitted[0].result.targetResults.map(t=>t.target),['E1','E2']);assert.equal(grouped.state.actors.find(x=>x.id==='V').mp,17);
 const menu=(await call('SilverCoreState',{report:'COMPACT'})).state.nextAbilities.find(a=>a.id==='frost_nova');assert.deepEqual(menu.targetGroups.ALL,['V','A1','A2']);
 const groupResult=await act(1,'E3','frost_nova','ALL');assert.ok(groupResult.ok);assert.equal(groupResult.result.targetResults.length,3);assert.ok(groupResult.result.events.some(e=>e.includes('chance')));
 assert.equal(groupResult.result.mpAfter,11);assert.equal(groupResult.state.actions,2);
 assert.equal(ctx.chatMetadata.silvercore_sandbox_v1.setup.config.combatSeed,'panel-alpha2');
 // Alpha.3: tabs are presentation-only. Graphical designer commits only to draft.
 const visible=n=>n.hidden?[]:[n,...n.children.flatMap(visible)];
 const vclick=txt=>{const b=visible(root).find(n=>n.tagName==='button'&&(n.textContent.trim()===txt||n.attrs['aria-label']===txt));assert.ok(b,'missing visible button '+txt);b.click();return b};
 const fieldVisible=(label,value,type='input')=>{const f=visible(root).find(n=>n.tagName==='label'&&n.children[0]?.textContent===label);assert.ok(f,label);const node=f.children[1];node.value=value;node.dispatchEvent({type});};
 if(visible(root).some(n=>n.className==='sc-launch'))visible(root).find(n=>n.className==='sc-launch').click();
 vclick('Log · 2');assert.ok(visible(root).some(n=>n.className==='sc-log-entry'));assert.equal(visible(root).some(n=>n.className==='sc-actions'),false);
 visible(root).find(n=>n.className==='sc-tab'&&n.textContent.startsWith('Saves · ')).click();assert.ok(visible(root).some(n=>n.textContent==='Create checkpoint'));vclick('Battle');assert.ok(visible(root).some(n=>n.className==='sc-actions'));
 const beforeDesign=JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1);
 vclick('New encounter');
 vclick('Fresh combat seed');let seedField=visible(root).find(n=>n.tagName==='label'&&n.children[0]?.textContent==='Combat seed (blank = fixed default)');assert.ok(seedField.children[1].value);
 vclick('Use fixed default seed');seedField=visible(root).find(n=>n.tagName==='label'&&n.children[0]?.textContent==='Combat seed (blank = fixed default)');assert.equal(seedField.children[1].value,'');
 vclick('Characters');vclick('Carry current party HP/MP');vclick('JSON');vclick('Export draft');
 const carry=JSON.parse(visible(root).find(n=>n.attrs['aria-label']==='Encounter JSON').value);
 const live=(await state()).state.actors.filter(a=>a.side==='ALLY');assert.deepEqual(carry.actors.filter(a=>a.side==='ALLY').map(({id,hp,mp})=>({id,hp,mp})),live.map(({id,hp,mp})=>({id,hp,mp})));
 vclick('Encounter');vclick('Load STATUS');vclick('Abilities');vclick('Design new ability');
 const designScroll=visible(root).find(n=>n.className==='sc-designer sc-editor-scroll');
 assert.ok(designScroll);assert.equal(descendants(designScroll).some(n=>n.className?.includes('sc-studio-footer')),false);
 fieldVisible('Ability name','Winter Verdict');fieldVisible('MP cost','7');
 fieldVisible('Target mode','ALL','change');vclick('Add effect');fieldVisible('Chance % (blank = guaranteed)','150');
 const applyButton=()=>visible(root).find(n=>n.tagName==='button'&&n.textContent==='Apply ability to draft');
 assert.equal(applyButton().disabled,true);fieldVisible('Chance % (blank = guaranteed)','50');
 assert.equal(applyButton().disabled,false);vclick('Apply ability to draft');
 assert.ok(visible(root).some(n=>n.attrs['aria-label']==='Edit Winter Verdict'));
 assert.equal(JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1),beforeDesign);
 const abilityRow=visible(root).find(n=>n.className==='sc-library-row'&&n.textContent.includes('Winter Verdict'));
 assert.deepEqual(descendants(abilityRow).filter(n=>n.tagName==='button').map(n=>n.textContent),['Edit','Save','Delete']);
 assert.match(abilityRow.textContent,/DAMAGE · 7 MP/);
 const abilitySearch=visible(root).find(n=>n.attrs['aria-label']==='Search abilities');
 abilitySearch.value='no such ability';abilitySearch.dispatchEvent({type:'input'});
 assert.equal(visible(root).some(n=>n.className==='sc-library-row'),false);
 assert.match(root.textContent,/No matching abilities/);
 abilitySearch.value='WINTER';abilitySearch.dispatchEvent({type:'input'});
 assert.equal(visible(root).find(n=>n.attrs['aria-label']==='Search abilities'),abilitySearch);
 assert.ok(visible(root).some(n=>n.attrs['aria-label']==='Edit Winter Verdict'));
 abilitySearch.value='skill_1';abilitySearch.dispatchEvent({type:'input'});
 assert.ok(visible(root).some(n=>n.attrs['aria-label']==='Edit Winter Verdict'));
 abilitySearch.value='';abilitySearch.dispatchEvent({type:'input'});
 vclick('Edit Winter Verdict');fieldVisible('Ability name','Discarded');vclick('Cancel design');assert.ok(visible(root).some(n=>n.attrs['aria-label']==='Edit Winter Verdict'));
 vclick('Characters');
 const mage=visible(root).find(n=>n.tagName==='details'&&n.children[0]?.textContent==='Mage · A1');assert.ok(mage);mage.open=true;mage.dispatchEvent({type:'toggle'});
 const libfield=descendants(mage).find(n=>n.tagName==='label'&&n.children[0]?.textContent==='Library ability');
 libfield.children[1].value='Custom · Winter Verdict (skill_1)';libfield.children[1].dispatchEvent({type:'change'});
 const mage2=visible(root).find(n=>n.tagName==='details'&&n.children[0]?.textContent==='Mage · A1');
 descendants(mage2).find(n=>n.tagName==='button'&&n.textContent==='Add library ability').click();
 assert.ok(visible(root).some(n=>n.textContent==='Winter Verdict · DAMAGE'));
 vclick('Validate draft');assert.match(root.textContent,/Valid · 6 actors/);
 vclick('Encounter');fieldVisible('Encounter setup name','Reusable test');vclick('Save encounter setup');
 assert.match(storage.get('silvercore.encounter-setups.v1'),/Winter Verdict/);
 vclick('Load SMOKE');vclick('Load setup Reusable test');vclick('Validate draft');assert.match(root.textContent,/Valid · 6 actors/);
 // 0.7 alpha.1: local registry creates records, references and draft copies without campaign writes.
 vclick('Characters');assert.equal(visible(root).some(n=>n.tagName==='button'&&n.textContent==='Start encounter'),true);fieldVisible('New persistent party name','Registry test');vclick('Register draft party');
 const reg=()=>JSON.parse(storage.get('silvercore.character-registry.v1'));
 assert.equal(reg().characters.length,3);assert.equal(reg().parties[0].name,'Registry test');
 assert.equal(JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1),beforeDesign);
 vclick('New character');fieldVisible('Character name','Reserve Knight');fieldVisible('Character level','7');fieldVisible('Total EXP','123');vclick('Edit character ability New ability');fieldVisible('Ability name','Reserve Slash');vclick('Apply ability to draft');vclick('Save character');
 assert.equal(reg().characters.length,4);assert.equal(reg().characters[3].level,7);assert.equal(reg().characters[3].actor.abilities[0].name,'Reserve Slash');
 vclick('Edit Registry test');fieldVisible('Membership · Reserve Knight','Reserve','change');vclick('Save persistent party');
 assert.deepEqual(reg().parties[0].reserves,[reg().characters[3].id]);
 vclick('Edit Mage');fieldVisible('Current HP','12');vclick('Save character');assert.equal(reg().characters.find(c=>c.actor.name==='Mage').actor.hp,12);
 const registryBeforeLoad=storage.get('silvercore.character-registry.v1');
 vclick('Load Registry test');vclick('JSON');vclick('Export draft');
 const snapshot=JSON.parse(visible(root).find(n=>n.attrs['aria-label']==='Encounter JSON').value);
 assert.equal(snapshot.actors.find(a=>a.name==='Mage').hp,12);
 assert.equal(snapshot.actors.filter(a=>a.side==='ALLY').length,3);
 assert.equal(snapshot.actors.some(a=>a.name==='Reserve Knight'),false);
 assert.equal(storage.get('silvercore.character-registry.v1'),registryBeforeLoad);
 vclick('Validate draft');assert.match(root.textContent,/Valid · 6 actors/);
 vclick('Characters');vclick('Export roster JSON');assert.equal(JSON.parse(visible(root).find(n=>n.attrs['aria-label']==='Roster JSON').value).characters.length,4);
 // Alpha.2 unified characters: group, lock, duplicate and direct fielding.
 assert.equal(visible(root).some(n=>n.className==='sc-tab'&&['Party','Roster'].includes(n.textContent)),false);
 vclick('Edit V');fieldVisible('Character group','Main Story');vclick('Save character');
 vclick('Lock V (Main Story)');assert.equal(reg().characters.find(c=>c.group==='Main Story').locked,true);
 assert.equal(visible(root).find(n=>n.attrs['aria-label']==='Edit V (Main Story)').disabled,true);
 assert.equal(visible(root).find(n=>n.attrs['aria-label']==='Delete V (Main Story)').disabled,true);
 vclick('Duplicate V (Main Story)');fieldVisible('Character name','V');fieldVisible('Character group','Sandbox');vclick('Save character');
 assert.equal(reg().characters.filter(c=>c.actor.name==='V').length,2);
 const protectedId=reg().characters.find(c=>c.group==='Main Story').id,sandboxId=reg().characters.find(c=>c.group==='Sandbox').id;
 const beforeField=storage.get('silvercore.character-registry.v1');
 vclick('Clear fielded party');vclick('Field V (Sandbox)');vclick('Field Mage');vclick('Field Healer');
 fieldVisible('Save fielded lineup as','Sandbox lineup');vclick('Save lineup');
 assert.deepEqual(reg().parties.at(-1).active,[sandboxId,reg().characters.find(c=>c.actor.name==='Mage').id,reg().characters.find(c=>c.actor.name==='Healer').id]);
 assert.deepEqual(reg().characters,JSON.parse(beforeField).characters);
 vclick('Field V (Main Story)');vclick('JSON');vclick('Export draft');
 const mixed=JSON.parse(visible(root).find(n=>n.attrs['aria-label']==='Encounter JSON').value);
 assert.ok(mixed.actors.some(a=>a.id===protectedId));assert.ok(mixed.actors.some(a=>a.id===sandboxId));
 vclick('Characters');vclick('Withdraw V (Main Story)');vclick('Unlock V (Main Story)');
 assert.equal(reg().characters.find(c=>c.id===protectedId).locked,false);
 vclick('Cancel');assert.equal(JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1),beforeDesign);
 // Alpha.4: explicit tagged requests are non-advancing; model proposals are review-only.
 ctx.chatId='five';emit('chat');push('START new');assert.equal((await call('SilverCoreStart',{confirmation:'SILVERCORE_SANDBOX',scenario:'SMOKE',controlMode:'FULL_PARTY'})).ok,true);
 const prop=async p=>call('SilverCorePropose',{proposalJson:JSON.stringify(p)});
 const base={type:'IMPROVISE',title:'Shield feint',rationale:'Distract the Raider',round:1,actionIndex:0,actor:'V',target:'E1',definition:{id:'shield_feint',name:'Shield Feint',kind:'DAMAGE',category:'PHYSICAL',form:'BLUNT',element:null,range:'MELEE',hits:1,mpCost:2,power:.5,proficiency:0,effects:[{status:'SLOW',duration:1,condition:'ON_DAMAGE',chance:50}]}};
 assert.equal((await prop(base)).code,'PROPOSAL_REQUEST_REQUIRED');
 const sendPrepared=()=>{push(input.value);input.value='';};
 const reopen=()=>{const l=visible(root).find(n=>n.className==='sc-launch');if(l)l.click();};
 vclick('GM');input.value='Ask the Raider to surrender.';vclick('Prepare dialogue');assert.match(input.value,/Ask the Raider to surrender/);sendPrepared();
 assert.equal((await act(1,'V','attack','E1')).code,'REVIEW_OR_DIALOGUE');assert.equal((await prop(base)).code,'PROPOSAL_REQUEST_REQUIRED');assert.equal((await state()).state.actions,0);
 reopen();vclick('Prepare proposal');sendPrepared();
 assert.equal((await prop({...base,definition:{...base.definition,mpCost:200}})).code,'INVALID_PROPOSAL');
 const beforeProposal=JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1);
 assert.ok((await prop(base)).ok);assert.equal(JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1),beforeProposal);
 assert.equal((await prop(base)).code,'PROPOSAL_REQUEST_REQUIRED');assert.equal((await act(1,'V','attack','E1')).code,'REVIEW_OR_DIALOGUE');
 vclick('Reject proposal');assert.equal((await state()).state.actions,0);
 vclick('Prepare proposal');sendPrepared();assert.ok((await prop(base)).ok);
 fieldVisible('Ability library name (optional for single use)','Alpha4 library');vclick('Save ability to library');
 assert.match(storage.get('silvercore.abilities.v1:Alpha4%20library'),/shield_feint/);
 vclick('Approve & execute');assert.equal((await state()).state.actions,1);assert.equal((await state()).state.actors.find(a=>a.id==='V').mp,10);
 assert.equal((await state()).state.actors.find(a=>a.id==='V').abilities.some(a=>a.id==='shield_feint'||a.id.startsWith('improv_')),false);
 assert.equal(ctx.chatMetadata.silvercore_sandbox_v1.journal[0].kind,'PROPOSAL');
 const {replaySave}=await import('./persistence.js');let proposalSave=ctx.chatMetadata.silvercore_sandbox_v1;assert.equal(replaySave(proposalSave,proposalSave.key).battle.state(true).ledger,(await state()).state.ledger);
 vclick('Log · 1');assert.ok(visible(root).some(n=>n.textContent==='Calculation details'));
 // Restore, then test an outcome and non-advancing final narration.
 visible(root).find(n=>n.className==='sc-tab'&&n.textContent.startsWith('Saves · ')).click();vclick('Restore');
 assert.equal((await state()).state.actions,0);vclick('GM');vclick('Prepare proposal');sendPrepared();await state();
 const libraryDraft={type:'ABILITY_DRAFT',title:'Future ability',rationale:'Reusable only',definition:{...base.definition,id:'future_feint'}};
 assert.ok((await prop(libraryDraft)).ok);assert.equal(visible(root).some(n=>n.textContent==='Approve & execute'),false);
 fieldVisible('Ability library name (optional for single use)','Alpha4 library');vclick('Save ability to library');
 assert.match(storage.get('silvercore.abilities.v1:Alpha4%20library'),/future_feint/);assert.equal((await state()).state.actions,0);
 vclick('Prepare proposal');sendPrepared();await state();
 const end={type:'OUTCOME',title:'Withdraw safely',rationale:'Player approves withdrawal',round:1,actionIndex:0,actor:'V',target:'E1',outcome:'ESCAPED',mpCost:1,requirements:{subject:'SOURCE',metric:'HP_PERCENT',op:'LTE',value:1}};
 assert.equal((await prop(end)).code,'INVALID_PROPOSAL');end.requirements.value=100;assert.ok((await prop(end)).ok);
 vclick('Approve & execute');let ended=await state();assert.equal(ended.state.outcome,'ESCAPED');assert.equal(ended.state.actions,1);assert.equal(ended.state.actors.find(a=>a.id==='V').mp,11);
 proposalSave=ctx.chatMetadata.silvercore_sandbox_v1;assert.equal(replaySave(proposalSave,proposalSave.key).battle.state().outcome,'ESCAPED');
 vclick('Prepare final narration');sendPrepared();assert.equal((await act(1,'V','attack','E1')).code,'REVIEW_OR_DIALOGUE');
 // Alpha.5: structured proposal and validation retry limit, no cursor supplied by the model.
 ctx.chatId='six';emit('chat');push('START new');assert.ok((await call('SilverCoreStart',{confirmation:'SILVERCORE_SANDBOX',scenario:'SMOKE',controlMode:'FULL_PARTY'})).ok);
 reopen();vclick('GM');vclick('Prepare proposal');assert.match(input.value,/Unlisted affinities are NEUTRAL/);sendPrepared();await state();
 const structured={type:'ABILITY_DRAFT',title:'Arcane Reversal',rationale:'Siphon mana',kind:'DAMAGE',category:'MAGICAL',powerPercent:80,mpCost:3,cooldown:2,effects:[{operation:'DRAIN_MP',condition:'ON_DAMAGE',flat:5}]};
 const draftReturn=await call('SilverCoreDraftAbility',structured);assert.ok(draftReturn.ok);assert.equal(draftReturn.proposal.definition.power,.8);
 const preEdit=JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1);
 const oldSave=visible(root).find(n=>n.tagName==='button'&&n.textContent==='Save ability to library');
 vclick('Edit proposed ability');assert.ok(visible(root).some(n=>n.className==='sc-panel sc-studio-window sc-proposal-editor'));fieldVisible('Base power multiplier','0.65');vclick('Apply ability to draft');
 assert.match(root.textContent,/MATK × 0.65/);assert.equal(JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1),preEdit);
 oldSave.click();assert.equal(JSON.stringify(ctx.chatMetadata.silvercore_sandbox_v1),preEdit);
 fieldVisible('Ability library name (optional for single use)','Alpha5 library');vclick('Save ability to library');assert.match(storage.get('silvercore.abilities.v1:Alpha5%20library'),/DRAIN_MP/);assert.equal(JSON.parse(storage.get('silvercore.abilities.v1:Alpha5%20library'))[0].power,.65);assert.equal((await state()).state.actions,0);
 vclick('Prepare proposal');sendPrepared();await state();
 assert.equal((await call('SilverCoreDraftAbility',{...structured,category:'NO'})).attemptsRemaining,1);
 assert.equal((await call('SilverCoreDraftAbility',{...structured,category:'NO'})).attemptsRemaining,0);
 assert.equal((await call('SilverCoreDraftAbility',structured)).code,'PROPOSAL_RETRY_LIMIT');assert.match(root.textContent,/Retry limit reached/);
 assert.equal((await state()).state.actions,0);
 vclick('Prepare proposal');input.value+='\nActual player text entered after Prepare';sendPrepared();const readForDraft=await state();assert.match(readForDraft.instruction,/Draft only/);assert.ok(readForDraft.roster.some(a=>a.id==='E1'));assert.ok((await call('SilverCoreDraftAbility',structured)).ok);
 vclick('Reject & revise');assert.match(input.value,/Actual player text entered after Prepare/);assert.match(input.value,/Revision requested:/);assert.equal((await state()).state.actions,0);input.value='';
 ctx.chatId='one';emit('chat');assert.equal(root.hidden,false);assert.equal((await state()).state.actions,6);
 // Fresh module instance simulates reload; remove old panel and local cache to test server metadata.
 body.children=body.children.filter(n=>n!==root);for(const k of storage.keys())if(k.startsWith('silvercore.sandbox.v1:'))storage.delete(k);
 await import('./index.js?reload=1');emit('ready');
 const reloaded=await state();assert.equal(reloaded.state.actions,6);assert.equal(reloaded.state.next,'E3');assert.equal(reloaded.state.actors.find(a=>a.id==='V').hp,48);assert.match(reloaded.timelineNote,/Restored saved SilverCore/);
 ctx.chatId='two';emit('chat');const customReload=await state();assert.equal(customReload.state.actors.length,4);assert.equal(customReload.state.actions,0);assert.equal(customReload.state.encounter,'Forest · Normal encounter');

 }finally{globalThis.setInterval=originalInterval;Date.now=originalNow;delete globalThis.window;delete globalThis.getComputedStyle;}
});

test('floating layout clamps drag, resize handles, and small viewports',()=>{
 const viewport={w:1000,h:800},g={x:200,y:140,w:500,h:450};
 assert.deepEqual(changeLayout(g,'move',-900,999,viewport),{x:7,y:343,w:500,h:450});
 assert.deepEqual(changeLayout(g,'se',900,999,viewport),{x:200,y:140,w:793,h:653});
 assert.deepEqual(changeLayout(g,'sw',-500,50,viewport),{x:7,y:140,w:693,h:500});
 assert.deepEqual(changeLayout(g,'sw',999,-999,viewport),{x:400,y:140,w:300,h:210});
 assert.deepEqual(fitLayout(g,{w:240,h:180}),{x:7,y:7,w:226,h:166});
});

test('generation gate respects live API, visible busy, missing events and unknown UI',async()=>{
 const {createGenerationGate}=await import('./index.js');let time=0;const g=createGenerationGate(()=>time);
 g.started();assert.equal(g.busy(null,'UNKNOWN'),true);time+=10000;assert.equal(g.busy(null,'UNKNOWN'),true);
 assert.equal(g.busy(null,'IDLE'),true);time+=1000;assert.equal(g.busy(null,'BUSY'),true);
 time+=10000;assert.equal(g.busy(null,'IDLE'),true);time+=1500;assert.equal(g.busy(null,'IDLE'),false);
 g.started();assert.equal(g.busy(true,'IDLE'),true);time+=10000;assert.equal(g.busy(true,'IDLE'),true);
 assert.equal(g.busy(false,'BUSY'),true);time+=1500;assert.equal(g.busy(false,'BUSY'),false);
 g.started();g.finished();assert.equal(g.busy(null,'BUSY'),true);g.finished();assert.equal(g.busy(null,'IDLE'),false);
});
