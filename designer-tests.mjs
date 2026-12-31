import test from 'node:test';
import assert from 'node:assert/strict';
import {mountAbilityDesigner,changeAbilityKind,newEffect} from './designer.js';
import {builtInAbilities,verifyTemplate} from './abilities.js';
import {blankAbility} from './encounter.js';
class N{
 constructor(tag){this.tagName=tag;this.children=[];this.handlers={};this.attrs={};this.value='';this.checked=false;this.disabled=false;this._text=''}
 set textContent(v){this._text=v;this.children=[]}get textContent(){return [this._text,...this.children.map(n=>n.textContent)].join(' ').trim()}
 append(...n){this.children.push(...n)}replaceChildren(...n){this.children=n;this._text=''}
 setAttribute(k,v){this.attrs[k]=v}addEventListener(k,f){this.handlers[k]=f} fire(k){this.handlers[k]?.()}click(){if(!this.disabled)this.fire('click')}
}
const nodes=n=>[n,...n.children.flatMap(nodes)];
test('every built-in round-trips unchanged through the graphical designer',()=>{
 globalThis.document={createElement:t=>new N(t)};
 try{for(const initial of builtInAbilities()){const host=new N('div');let applied;
 mountAbilityDesigner(host,{initial,onApply:b=>applied=b,onCancel(){}});
 const apply=nodes(host).find(n=>n.tagName==='button'&&n.textContent==='Apply ability to draft');
 assert.equal(apply.disabled,false,initial.id);apply.click();assert.deepEqual(applied,initial);}}
 finally{delete globalThis.document}
});
test('type switches preserve identity, reset incompatible fields and validate',()=>{
 const d=builtInAbilities().find(b=>b.id==='executioners_edge');
 for(const k of ['DAMAGE','HEAL','STATUS']){
 const next=changeAbilityKind(d,k);assert.equal(next.id,d.id);assert.equal(next.mpCost,d.mpCost);assert.equal(next.kind,k);verifyTemplate(next);
 assert.equal(next.powerModifiers,undefined);
 }
});
test('graphical effect defaults are legal for the selected type',()=>{
 for(const op of ['APPLY_STATUS','REMOVE_STATUS','RESTORE_HP','RESTORE_MP','DRAIN_MP']){
 const draft=blankAbility('DAMAGE',[]);draft.effects=[newEffect(op)];verifyTemplate(draft);
 }
});
