// Strict proposal wire format. No model-supplied executable code or arbitrary mutations.
import {verifyTemplate,describeAbility} from './abilities.js';
export const PROPOSAL_TYPES=['IMPROVISE','ABILITY_DRAFT','OUTCOME'];
const check=(v,m)=>{if(!v)throw new Error(m)};
const only=(o,keys)=>check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.includes(k)),'Unexpected proposal field.');
const line=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
export function parseProposal(raw,battle){
 check(typeof raw==='string'&&new TextEncoder().encode(raw).length<=12000,'Proposal JSON must be under 12 KB.');
 const p=JSON.parse(raw);
 check(PROPOSAL_TYPES.includes(p?.type),'Unknown proposal type.');
 check(line(p.title,80)&&line(p.rationale,700),'Title and rationale required (80/700 characters).');
 const s=battle.state();
 check(!s.outcome,'Encounter has ended.');
 if(p.type==='ABILITY_DRAFT'){
   only(p,['type','title','rationale','definition']);p.definition=verifyTemplate(p.definition);
   return p;
 }
 const keys=['type','title','rationale','actor','target','round','actionIndex'];
 check(p.actor===s.next&&p.round===s.round&&p.actionIndex===s.actions,'Use the exact current actor, round and action index.');
 check(line(p.target,128),'Exact target token required.');
 if(p.type==='IMPROVISE'){
  only(p,[...keys,'definition']);p.definition=verifyTemplate(p.definition);
  // A bounded prototype, not a balance oracle. Reject extreme temporary mechanics.
  check(p.definition.power<=3&&p.definition.proficiency===0&&(p.definition.hits??1)<=3&&!p.definition.cooldown,'Temporary move: power ≤3, proficiency 0, at most 3 hits, no cooldown.');
  for(const e of p.definition.effects??[])check((e.duration??1)<=3&&(e.flat??0)<=50&&(e.coefficient??0)<=1&&(e.cap??0)<=100,'Temporary effect exceeds prototype bounds.');
  const r=battle.previewImprovised(p);check(r.ok,r.message);return p;
 }
 only(p,[...keys,'outcome','mpCost','requirements']);const r=battle.previewResolution(p);check(r.ok,r.message);return p;
}
function humanCondition(c){
 if(c.all)return '('+c.all.map(humanCondition).join(' AND ')+')';
 if(c.any)return '('+c.any.map(humanCondition).join(' OR ')+')';
 if(c.not)return 'NOT '+humanCondition(c.not);
 const subject=c.subject==='SOURCE'?'Acting character':'Target';
 return c.metric==='STATUS'?subject+' has '+c.status:(c.metric==='ROUND'?'Round':subject+' '+(c.metric==='HP_PERCENT'?'HP':'MP'))+' '+({LT:'<',LTE:'≤',EQ:'=',GTE:'≥',GT:'>'}[c.op]??c.op)+' '+c.value+(c.metric==='ROUND'?'':'%');
}
export function proposalDescription(p,battle){
 return p.type==='OUTCOME'?p.outcome+' · '+p.mpCost+' MP · consumes current turn\nTarget: '+p.target+'\nRequired: '+humanCondition(p.requirements):
 describeAbility(p.definition)+(p.type==='IMPROVISE'?'\nTarget: '+p.target+' · affects '+(battle?.previewImprovised(p).targets??[p.target]).map(id=>battle?.state().actors.find(a=>a.id===id)?.name??id).join(', ')+' · consumes current turn · single use':'\nLibrary draft only; no turn or combat change');
}
export function commitProposal(p,battle){
 // Replay and approval share the exact same validator.
 const v=parseProposal(JSON.stringify(p),battle);
 if(v.type==='ABILITY_DRAFT')throw new Error('Library drafts are not combat journal operations.');
 return v.type==='IMPROVISE'?battle.improvise(v):battle.resolveOutcome(v);
}

// Human-only editing: preserve the request's type and combat cursor.
// Revalidate all mechanics and affordability before a new review can replace it.
export function editProposal(original,edited,battle){
 const next=parseProposal(JSON.stringify(edited),battle);
 check(next.type===original.type,'Cannot change proposal type. Prepare a new request instead.');
 for(const key of ['actor','round','actionIndex'])check(next[key]===original[key],'Cannot change proposal actor or cursor.');
 return next;
}
