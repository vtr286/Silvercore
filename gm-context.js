// Compact GM-only context. Full battle state and journal remain unchanged.
export function compactRoster(actors){
 return actors.map(a=>({id:a.id,name:a.name,side:a.side,...(Object.keys(a.affinities??{}).length?{affinities:a.affinities}:{}),...(Object.keys(a.susceptibilities??{}).length?{susceptibilities:a.susceptibilities}:{})}));
}
export function contextLine(actors,mode){
 const sides=['ALLY','ENEMY'].map(side=>side+' '+actors.filter(a=>a.side===side).map(a=>a.id).join(',')).join('; ');
 const rules='Noncanon sandbox; no campaign writes. Exact roster only; no invented effects or row changes. Narrate committed results; failed rolls apply no effect; pending casts are not executed. Use current statuses (none after end).';
 if(mode==='NARRATION')return rules+' '+sides+'.';
 const list=actors.flatMap(a=>[...Object.entries(a.affinities??{}).map(([k,v])=>a.id+' '+k+'='+v),...Object.entries(a.susceptibilities??{}).map(([k,v])=>a.id+' status '+k+'='+v)]);
 return rules+' '+sides+'. '+(list.length?'Affinities: '+list.join(', ')+'. ':'')+'Unlisted affinities are NEUTRAL; status resistance is not damage resistance. Recommend only available legal skills.';
}
export function requestInstruction(mode){
 if(mode==='DIALOGUE')return 'Dialogue only; read SilverCoreState for new/restored encounters or if needed (DEBUG for unknown ally skills when recommending attacks). No action, delegation or proposal. Do not narrate surrender, withdrawal or battle end as accomplished until committed. Consequential actions require panel approval.';
 if(mode==='NARRATION')return 'Read SilverCoreState once; narrate committed events/outcome only. No actions, proposals or campaign writes.';
 return 'Read SilverCoreState first. SilverCoreDraftAbility or SilverCoreDraftOutcome only (structured parameters). powerPercent/coefficientPercent/factorPercent: integer percentages (80=0.8x; STATUS=0). Actor/cursor automatic. DRAIN_MP TARGET or omit. Correct schema once, never change requested mechanics; if impossible stop and explain. Wait for human approval.';
}
export function originalRequest(sent,head,fallback=''){
 if(typeof sent==='string'&&sent.startsWith(head+'\n')){
  const match=sent.match(/(?:^|\r?\n)Player request:[ \t]*(?:\r?\n)?([\s\S]*)$/);
  if(match?.[1]?.trim())return match[1].trim();
 }
 return fallback.trim();
}
