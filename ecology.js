// Setting-independent data tables; no free-text interpretation or campaign assumptions.
// [prefix pool, compatible families, usual element]
const habitats={
 FOREST:['Moss Thorn Bramble Wildwood','BEAST PLANT ARTHROPOD SPIRIT HUMANOID ELEMENTAL','EARTH'],
 JUNGLE:['Vine Emerald Canopy Orchid','BEAST ARTHROPOD PLANT DRACONIC','EARTH'],
 PLAINS:['Dust Grassland Wind Ridge','BEAST HUMANOID','WIND'],
 GRASSLAND:['Golden Meadow Steppe Swift','BEAST HUMANOID ARTHROPOD','WIND'],
 MOUNTAINS:['Crag Frost Peak Slate','BEAST ELEMENTAL DRACONIC HUMANOID','ICE'],
 SNOWFIELDS:['Frost Rime White Glacier','BEAST ELEMENTAL SPIRIT','ICE'],
 SWAMP:['Mire Bog Reed Fen','BEAST ARTHROPOD SLIME UNDEAD PLANT','WATER'],
 DESERT:['Sand Dune Glass Ember','BEAST ARTHROPOD CONSTRUCT ELEMENTAL HUMANOID','FIRE'],
 BADLANDS:['Ochre Dust Ravine Flint','BEAST HUMANOID DRACONIC','EARTH'],
 VOLCANIC:['Ash Magma Cinder Basalt','ELEMENTAL DRACONIC CONSTRUCT DEMON','FIRE'],
 COAST:['Salt Tide Brine Reef','BEAST ARTHROPOD HUMANOID ELEMENTAL','WATER'],
 OCEAN:['Deep Storm Tide Abyssal','BEAST DRACONIC ELEMENTAL HUMANOID','WATER'],
 UNDERWATER:['Coral Abyssal Pearl Trench','BEAST ARTHROPOD ABERRATION SPIRIT','WATER'],
 URBAN:['Alley Street Iron Dusk','HUMANOID CASTER CONSTRUCT','ARCANE'],
 FARMLAND:['Orchard Field Harvest Burrow','BEAST ARTHROPOD SLIME PLANT','EARTH'],
 TRADE_ROAD:['Roadway Dust Wayward Crossroad','HUMANOID BEAST CASTER','WIND'],
 SEWERS:['Drain Grime Silt Sludge','SLIME ARTHROPOD BEAST UNDEAD','WATER'],
 HARBOR:['Dock Salt Anchor Lantern','HUMANOID BEAST CASTER','WATER'],
 BATTLEFIELD:['Banner Iron Ash Fallen','HUMANOID UNDEAD CONSTRUCT','EARTH'],
 ARENA:['Iron Bronze Sand Crimson','HUMANOID BEAST CONSTRUCT','EARTH'],
 FORTRESS:['Gate Iron Tower Rampart','HUMANOID CONSTRUCT CASTER','EARTH'],
 CAVES:['Deep Gloom Stone Echo','BEAST ARTHROPOD SLIME CONSTRUCT','EARTH'],
 RUINS:['Ashen Forgotten Hollow Rune','UNDEAD CONSTRUCT CASTER SPIRIT','ARCANE'],
 CRYPT:['Grave Pale Hollow Ash','UNDEAD SPIRIT CASTER','DARK'],
 CATACOMBS:['Bone Sepulchral Gloom Hollow','UNDEAD SPIRIT ABERRATION','DARK'],
 MINE:['Ore Flint Tunnel Shale','BEAST ARTHROPOD CONSTRUCT SLIME','EARTH'],
 TEMPLE:['Ivory Sanctum Rune Gilded','CONSTRUCT SPIRIT CELESTIAL CASTER','LIGHT'],
 LABORATORY:['Glass Crucible Arcane Vial','SLIME CONSTRUCT ABERRATION CASTER','ARCANE'],
 DEEP_UNDERGROUND:['Fungal Chasm Gloom Deep','PLANT ARTHROPOD ABERRATION SLIME','EARTH'],
 ENCHANTED_WOODLAND:['Moon Bloom Silver Faelight','PLANT SPIRIT ELEMENTAL BEAST','LIGHT'],
 CORRUPTED_LANDS:['Blight Rot Ash Black','ABERRATION DEMON UNDEAD PLANT','DARK'],
 SPIRIT_REALM:['Veil Echo Moon Phantom','SPIRIT UNDEAD CELESTIAL','ARCANE'],
 ASTRAL_REALM:['Star Comet Nebula Astral','CELESTIAL CONSTRUCT SPIRIT ELEMENTAL','LIGHT'],
 ABYSS:['Abyss Cinder Dread Hollow','DEMON ABERRATION UNDEAD','DARK'],
 ELEMENTAL_PLANE:['Primal Tempest Flame Crystal','ELEMENTAL DRACONIC SPIRIT','FIRE'],
 DREAM_REALM:['Dream Mist Echo Lucid','SPIRIT ABERRATION CASTER','ARCANE'],
 VOID:['Null Rift Eclipse Silent','ABERRATION DEMON SPIRIT','DARK'],
 OTHER:['Grey Dusky Rogue Wandering','BEAST HUMANOID UNDEAD CONSTRUCT ELEMENTAL CASTER','ARCANE']
};
export const BIOMES=Object.freeze(Object.keys(habitats));
export const TERRAIN=Object.freeze(['AUTO','DENSE_THICKET','CLEARING','TRAIL','NARROW_PASS','CLIFFSIDE','OPEN_GROUND','ALLEY','MARKET','CHAMBER','SHRINE','FLOODED','DEEP_WATER','DUNES','BRIDGE']);
export const CONDITIONS=Object.freeze(['NATURAL','CORRUPTED','ENCHANTED','CURSED','ABANDONED','OCCUPIED']);
export const TIMES=Object.freeze(['DAY','DUSK','NIGHT']);
export const BOSS_COMPOSITIONS=Object.freeze(['AUTO','SOLO','ADDS','MULTIPLE']);
export const ROLES={
 BEAST:[['Wolf','swift'],['Boar','striker'],['Bear','guard'],['Stalker','swift']],
 HUMANOID:[['Skirmisher','swift'],['Guard','guard'],['Raider','striker'],['Archer','ranged']],
 UNDEAD:[['Husk','striker'],['Boneguard','guard'],['Wraith','caster']],
 CONSTRUCT:[['Sentinel','guard'],['Golem','striker'],['Watcher','ranged']],
 ELEMENTAL:[['Wisp','caster'],['Spirit','swift'],['Guardian','guard']],
 CASTER:[['Adept','caster'],['Hexweaver','caster'],['Invoker','caster']],
 ARTHROPOD:[['Spider','swift'],['Scorpion','striker'],['Carapace','guard']],
 PLANT:[['Briar','striker'],['Treant','guard'],['Sporecaller','caster']],
 SLIME:[['Ooze','guard'],['Sludge','striker'],['Glob','ranged']],
 DRACONIC:[['Drake','striker'],['Wyvern','swift'],['Wyrm','caster']],
 DEMON:[['Fiend','striker'],['Imp','caster'],['Hellguard','guard']],
 SPIRIT:[['Apparition','caster'],['Shade','swift'],['Guardian','guard']],
 CELESTIAL:[['Luminary','caster'],['Wardkeeper','guard'],['Herald','ranged']],
 AVIAN:[['Razorwing','ranged']],
 REPTILIAN:[['Basilisk','guard']],
 ABERRATION:[['Crawler','striker'],['Eye','caster'],['Maw','guard']]
};
export const FAMILIES=Object.freeze(['AUTO',...Object.keys(ROLES)]);
const pick=(xs,r)=>xs[Math.floor(r()*xs.length)];
export function contextPool(biome,terrain,condition,time){
 const [prefix,families,element]=habitats[biome],base=families.split(' ');
 const extra={CORRUPTED:['ABERRATION','DEMON','PLANT'],ENCHANTED:['SPIRIT','ELEMENTAL','PLANT'],CURSED:['UNDEAD','SPIRIT'],ABANDONED:['UNDEAD','CONSTRUCT'],OCCUPIED:['HUMANOID','CASTER'],NATURAL:[]}[condition];
 const local={DENSE_THICKET:['BEAST','ARTHROPOD','PLANT'],CLEARING:['BEAST'],TRAIL:['HUMANOID','BEAST'],NARROW_PASS:['BEAST','CONSTRUCT'],ALLEY:['HUMANOID'],MARKET:['HUMANOID'],SHRINE:['SPIRIT','CONSTRUCT'],FLOODED:['SLIME','ELEMENTAL'],DEEP_WATER:['BEAST','ABERRATION'],DUNES:['ARTHROPOD','BEAST']}[terrain]??[];
 // Local terrain boosts already plausible families; conditions deliberately introduce supernatural/occupied ones.
 return {prefix:prefix.split(' '),families:[...base,...local.filter(x=>base.includes(x)),...extra,...(time==='NIGHT'?base.filter(x=>['BEAST','UNDEAD','SPIRIT','ABERRATION'].includes(x)):[])],element:condition==='CORRUPTED'||condition==='CURSED'?'DARK':element};
}
const personal=['Vael','Mora','Rovan','Ilyra','Kareth','Neris','Orvan','Selka','Thalen','Veyra','Darian','Lethis'];
const titles={BEAST:['Ancient','Great','Dire'],HUMANOID:['Captain','Warlord','Champion'],UNDEAD:['Deathless','Gravebound','Ancient'],CONSTRUCT:['Colossus','Custodian','Prime'],ELEMENTAL:['Heart','Avatar','Incarnate'],CASTER:['Oracle','Archmage','Veilbinder'],ARTHROPOD:['Matriarch','Broodlord','Ancient'],PLANT:['Oldroot','Heart','Ancient'],SLIME:['Greater','Ancient','Prime'],DRACONIC:['Elder','Ancient','Great'],DEMON:['Dreadlord','Archfiend','Exalted'],SPIRIT:['Warden','Ancient','Keeper'],CELESTIAL:['Herald','Exalted','Radiant'],ABERRATION:['Harbinger','Ancient','Awakened']};
export function enemyName(f,noun,prefix,rank,r){
 const p=pick(prefix,r),t=pick(titles[f],r);
 if(rank==='BOSS'){
  if(['HUMANOID','CASTER','UNDEAD'].includes(f)&&r()<.65)return pick(personal,r)+' the '+pick(['Ashen','Unbroken','Veiled','Hollow','Last'],r);
  const variants=['The '+p+' '+t,t+' '+p+' '+noun,p+' '+noun+' '+t];
  if(f==='CONSTRUCT')variants.push(p+' Guardian '+pick(['III','VII','IX'],r));
  return pick(variants,r);
 }
 if(rank==='ELITE')return pick(['Greater '+p+' '+noun,p+' '+noun+' '+t,'Veteran '+p+' '+noun],r);
 return p+' '+noun;
}
