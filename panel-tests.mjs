import test from 'node:test';
import assert from 'node:assert/strict';
// Minimal DOM harness: tests event wiring and tool/panel integration, not visual layout.
class Node {
 constructor(tag){this.tagName=tag;this.children=[];this.handlers={};this.style={};this.attrs={};this.hidden=false;this.checked=false;this.disabled=false;this.value='';this._text='';this.scrollTop=0;this.scrollHeight=0;}
 set textContent(x){this._text=String(x);this.children=[]} get textContent(){return [this._text,...this.children.map(c=>c.textContent)].filter(Boolean).join(' ')}
 get childElementCount(){return this.children.length} append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes;this._text=''}
 setAttribute(k,v){this.attrs[k]=v} addEventListener(k,f){(this.handlers[k]??=[]).push(f)}
 dispatchEvent(e){for(const f of this.handlers[e.type]??[])f(e)}
 click(){if(!this.disabled)this.dispatchEvent({type:'click'})} focus(){} getClientRects(){return []}
}
const descendants=n=>[n,...n.children.flatMap(descendants)];
test('panel integration: direct actions, locks, sync, handoff, delegation and chat isolation',async()=>{
 const body=new Node('body');const input=new Node('textarea');input.id='send_textarea';body.append(input);
 globalThis.document={body,createElement:t=>new Node(t),getElementById:id=>descendants(body).find(n=>n.id===id),addEventListener(){}};
 const listeners={},tools={};const emit=n=>{for(const f of listeners[n]??[])f()};
 const ctx={chatId:'one',characterId:0,characters:[{avatar:'test.png'}],chat:[],event_types:{APP_READY:'ready',GENERATION_STARTED:'start',GENERATION_ENDED:'end',GENERATION_STOPPED:'stop',CHAT_CHANGED:'chat'},eventSource:{on(n,f){(listeners[n]??=[]).push(f)}},registerFunctionTool(t){tools[t.name]=t}};
 globalThis.SillyTavern={getContext:()=>ctx};
 const originalInterval=globalThis.setInterval;globalThis.setInterval=(...a)=>originalInterval(...a).unref();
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
 emit('start');assert.ok(root.textContent.includes('GM response in progress.'));
 push('Continue until V');assert.equal((await act(1,'E2','venom_bite','V')).ok,true);assert.equal((await act(1,'E3','shadow_bolt','V')).ok,true);
 assert.ok(!find('button','Shield Bash 4 MP'));emit('end');assert.ok(root.textContent.includes('YOUR TURN'));
 const cb=all().find(n=>n.type==='checkbox');cb.checked=true;cb.dispatchEvent({type:'change'});
 push('I attack Scout');assert.equal((await act(1,'V','attack','E2')).code,'PANEL_ONLY');
 click('Shield Bash 4 MP');click('Scout');const old=click('Execute Shield Bash');old.click();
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
 ctx.chatId='two';emit('chat');assert.equal(root.hidden,true);
 ctx.chatId='one';emit('chat');assert.equal(root.hidden,false);assert.equal((await state()).state.actions,6);
 }finally{globalThis.setInterval=originalInterval;}
});
