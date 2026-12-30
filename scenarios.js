// Fixed, non-campaign sandbox fixtures. These values are test inputs, not defaults for real actors.
const hit=(id,name,category,power,mpCost,form,element,range,proficiency=0,hits=1)=>({id,name,kind:'DAMAGE',category,power,mpCost,form,element,range,proficiency,hits});
const attack=(form='SLASH',proficiency=0)=>hit('attack','Ordinary Attack','PHYSICAL',1,0,form,null,'MELEE',proficiency);
const fire=(power=1.2)=>hit('firebolt','Firebolt','MAGICAL',power,4,null,'FIRE','MAGIC');
const frost=()=>hit('frost_lance','Frost Lance','MAGICAL',1.5,6,null,'ICE','MAGIC');
const healing=()=>({id:'mending_light',name:'Mending Light',kind:'HEAL',power:1,mpCost:5,proficiency:0});
function actor(id,name,side,spd,stats) {
  // All fixture values explicitly chosen here; production data never inferred.
  return {id,name,side,spd,player:id==='V',row:'FRONT',hp:30,maxHP:30,mp:0,maxMP:0,atk:0,matk:0,def:0,mdef:0,per:0,grd:0,guardProficiency:0,wis:0,healBonus:0,defending:false,affinities:{},abilities:[],...stats};
}
const SMOKE={
  name:'2v2 damage smoke test',opening:'STANDARD',formation:false,actors:[
    actor('V','V','ALLY',14,{hp:40,maxHP:40,mp:12,maxMP:12,atk:20,def:6,grd:8,abilities:[attack()]}),
    actor('E1','Raider','ENEMY',12,{hp:12,maxHP:12,atk:12,def:5,abilities:[attack()]}),
    actor('E2','Beast','ENEMY',10,{hp:32,maxHP:32,atk:18,def:5,mdef:4,affinities:{FIRE:'WEAK'},abilities:[attack('PIERCE')]}),
    actor('A1','Mage','ALLY',8,{hp:30,maxHP:30,mp:10,maxMP:10,matk:16,abilities:[fire(1.5)]}),
  ],
};
const PARTY={
  name:'3v3 formation and resource test',opening:'STANDARD',formation:true,actors:[
    actor('V','V','ALLY',12,{hp:85,maxHP:110,mp:25,maxMP:33,atk:28,def:12,mdef:7,grd:10,abilities:[attack()]}),
    actor('A1','Mage','ALLY',10,{row:'BACK',hp:48,maxHP:65,mp:30,maxMP:40,matk:30,def:5,mdef:10,abilities:[fire(),frost()]}),
    actor('A2','Healer','ALLY',8,{row:'BACK',hp:55,maxHP:70,mp:25,maxMP:35,wis:24,matk:18,def:6,mdef:12,abilities:[healing(),hit('radiant_bolt','Radiant Bolt','MAGICAL',1,3,null,'LIGHT','MAGIC')]}),
    actor('E1','Sentinel','ENEMY',9,{hp:100,maxHP:100,atk:30,def:16,mdef:5,grd:8,affinities:{SLASH:'RESIST'},abilities:[attack()]}),
    actor('E2','Scout','ENEMY',16,{hp:65,maxHP:65,atk:22,def:7,mdef:4,affinities:{FIRE:'WEAK'},abilities:[attack('PIERCE')]}),
    actor('E3','Hexcaster','ENEMY',14,{row:'BACK',hp:55,maxHP:55,mp:20,maxMP:20,matk:24,def:5,mdef:10,affinities:{LIGHT:'WEAK'},abilities:[hit('shadow_bolt','Shadow Bolt','MAGICAL',1.2,4,null,'DARK','MAGIC')]}),
  ],
};
// Same original PARTY stats, but explicit additional skills and susceptibilities.
const STATUS=structuredClone(PARTY);
STATUS.name='3v3 status and mitigation test';
const unit=id=>STATUS.actors.find(a=>a.id===id);
const effect=(status,duration,condition='ON_USE',extra={})=>({status,duration,condition,...extra});
const statusSkill=(id,name,mpCost,targetSide,effects,spell=true)=>({id,name,kind:'STATUS',power:0,proficiency:0,mpCost,targetSide,range:'MAGIC',spell,effects});
unit('V').abilities.push(
  {...hit('shield_bash','Shield Bash','PHYSICAL',.8,4,'BLUNT',null,'MELEE'),spell:false,effects:[effect('STUN',1,'ON_DAMAGE')]},
  statusSkill('rally','Rally',3,'SELF',[effect('MIGHT',2)],false)
);
unit('A1').abilities.push(
  {...hit('ember','Ember','MAGICAL',.6,3,null,'FIRE','MAGIC'),effects:[effect('BURN',2,'ON_DAMAGE',{stat:'MATK',coefficient:.3})]},
  statusSkill('silence','Seal Magic',4,'ENEMY',[effect('SILENCE',1)]),
  statusSkill('slow','Chill',3,'ENEMY',[effect('SLOW',2)])
);
unit('A2').abilities.push(
  statusSkill('renew','Renew',4,'ALLY',[effect('REGEN',3,'ON_USE',{stat:'WIS',coefficient:.25})]),
  statusSkill('barrier','Barrier',4,'ALLY',[effect('BARRIER',2,'ON_USE',{stat:'MATK',coefficient:1})]),
  statusSkill('ward_poison','Poison Ward',3,'ALLY',[effect('WARD',2,'ON_USE',{blocks:'POISON'})]),
  statusSkill('protect','Protect',3,'ALLY',[effect('PROTECT',2)]),
  statusSkill('shell','Shell',3,'ALLY',[effect('SHELL',2)])
);
unit('E1').susceptibilities={STUN:'IMMUNE',BURN:'RESISTANT'};
unit('E2').abilities.push({...hit('venom_bite','Venom Bite','PHYSICAL',1,0,'PIERCE',null,'MELEE'),effects:[effect('POISON',2,'ON_DAMAGE',{stat:'ATK',coefficient:.2})]});
unit('E3').abilities.push(statusSkill('sleep','Sleep Hex',4,'ENEMY',[effect('SLEEP',1)]));
const catalog={SMOKE,PARTY,STATUS};
export const SCENARIO_IDS=Object.freeze(Object.keys(catalog));
export function getScenario(id) {
  if(!Object.hasOwn(catalog,id)) throw new Error('Unknown scenario');
  return structuredClone(catalog[id]);
}
