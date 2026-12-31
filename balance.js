import {createBattle} from './engine.js';
const modifiers={VERY_WEAK:1.5,WEAK:1.25,NEUTRAL:1,RESIST:.75,VERY_RESIST:.5,IMMUNE:0,ABSORB:0};
const denial=['STUN','FREEZE','SLEEP'];
export function probeEncounter(config,limit=96){
 const output=[];
 for(const policy of ['PRESSURE','CONTROL']){
  const b=createBattle(config,{mode:'FULL_PARTY',companionIds:[]});
  const initial=config.actors.filter(a=>a.side==='ALLY'),initialHP=initial.reduce((n,a)=>n+a.hp,0),initialMP=initial.reduce((n,a)=>n+a.mp,0);
  let s=b.state(true),turns=0,enemyActions=0,enemyDamage=0;
  while(!s.outcome&&turns<limit){
   const source=s.actors.find(a=>a.id===s.next),ally=source.side==='ALLY',choices=[];
   for(const action of s.nextAbilities)for(const token of action.targets){
    const members=action.targetGroups?.[token]??[token];let total=0,valid=0;
    for(const id of members){
    const t=s.actors.find(a=>a.id===id);if(!t)continue;
    let score=-5;
    if(action.kind==='DAMAGE'){
     const physical=action.category==='PHYSICAL',attack=physical?source.effectiveStats.atk:source.effectiveStats.matk,def=physical?t.effectiveStats.def:t.mdef;
     const affinity=t.affinities[action.element??action.form]??'NEUTRAL';
     let dmg=Math.max(0,attack*action.power-def)*(modifiers[affinity]??1)*(action.hits??1);
     if(t.defending)dmg*=.5;
     if(physical)dmg=Math.max(0,dmg-t.grd*(t.defending?1:.5));
     dmg=Math.max(0,dmg-(t.statuses.find(e=>e.status==='BARRIER')?.potency??0));
     score=Math.min(dmg,t.hp)+(dmg>=t.hp?12:0)-action.mpCost*.8;
     if(policy==='CONTROL'||!ally){
      for(const e of action.effects??[])if(e.condition==='ON_USE'||dmg>0){
       if(e.recipient==='SOURCE'){if(!source.statuses.some(x=>x.status===e.status)&&['PROTECT','SHELL','EMPOWER','MIGHT','REGEN','BARRIER','HASTE'].includes(e.status))score+=4;continue;}
       if(denial.includes(e.status)&&!t.statuses.some(x=>x.status==='RESOLVE'||denial.includes(x.status))&&!(action.targetNotes?.[id]??[]).some(n=>n.startsWith(e.status+':')))score+=t.hp>dmg?20:0;
       if(['POISON','BLEED','BURN'].includes(e.status)&&!t.statuses.some(x=>x.status===e.status))score+=4;
      }
     }
    }else if(action.kind==='HEAL')score=Math.min(t.maxHP-t.hp,source.wis*action.power+source.healBonus)*(t.hp/t.maxHP<.5?1.7:.6)-action.mpCost;
    else if(action.kind==='STATUS'&&(policy==='CONTROL'||!ally)){
     for(const e of action.effects??[]){
      if(t.statuses.some(x=>x.status===e.status)||action.targetNotes?.[id]?.some(n=>n.startsWith(e.status+':')))continue;
      if(e.status==='BARRIER')score=Math.max(score,t.hp/t.maxHP<.65?18:8);
      if(denial.includes(e.status)&&!t.statuses.some(x=>x.status==='RESOLVE'||denial.includes(x.status)))score=Math.max(score,19);
      if(e.status==='SILENCE'&&t.abilities.some(x=>x.spell??(x.kind==='HEAL'||x.category==='MAGICAL'))&&t.mp>0)score=Math.max(score,14);
      if(e.status==='REGEN'&&t.hp<t.maxHP*.7)score=Math.max(score,8);
     }
    }
    if(action.id==='defend')score=-3;
    for(const e of action.effects??[]){
      const affected=e.recipient==='SOURCE'?source:t,op=e.operation;
      if(e.recipient==='SOURCE'&&id!==members[0])continue;
      if(op==='REMOVE_STATUS'&&affected.statuses.length)score+=4;
      if(op==='RESTORE_HP')score+=Math.min(15,affected.maxHP-affected.hp);
      if(op==='RESTORE_MP')score+=Math.min(8,affected.maxMP-affected.mp);
      if(op==='DRAIN_MP')score+=Math.min(5,t.mp);
    }
    total+=score;valid++;
    }
    if(valid)choices.push({action,id:token,score:total+(valid-1)*action.mpCost*.8});
   }
   choices.sort((a,b)=>b.score-a.score);const best=choices[0];
   if(!best)break;
   const r=b.act({round:s.round,actor:s.next,ability:best.action.id,target:best.id});
   if(!r.ok)break;
   if(!ally){enemyActions++;enemyDamage+=r.result.effectiveDamage??0}
   turns++;s=b.state(true);
  }
  const allies=s.actors.filter(a=>a.side==='ALLY'),remainingHP=allies.reduce((n,a)=>n+a.hp,0),remainingMP=allies.reduce((n,a)=>n+a.mp,0);
  output.push({policy,outcome:s.outcome??'LIMIT',round:s.round,actions:turns,enemyActions,enemyDamage,alliesDown:allies.filter(a=>a.hp===0).length,partyHPPercent:Math.round(100*remainingHP/Math.max(1,initialHP)),partyMPPercent:initialMP?Math.round(100*remainingMP/initialMP):null});
 }
 return output;
}
