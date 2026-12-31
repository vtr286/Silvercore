// Original taxonomy. Each entry has a habitat list, role, proficiency archetype,
// species-specific move pool and ecological association. No campaign lore assumed.
const rows = [
 // family, species, role, basic move, optional moves, biomes, association
 ['BEAST','Greywolf','swift','bite','rend trip','FOREST PLAINS GRASSLAND SNOWFIELDS TRADE_ROAD','wild'],
 ['BEAST','Dire Boar','striker','tusk','charge rend','FOREST GRASSLAND FARMLAND','wild'],
 ['BEAST','Cave Bear','guard','claw','maul roar','FOREST CAVES MOUNTAINS','wild'],
 ['BEAST','Duskfang','swift','bite','venom trip','JUNGLE FOREST ENCHANTED_WOODLAND','wild'],
 ['BEAST','Ivoryback Mole','guard','ram','crush weaken','FARMLAND MINE CAVES','burrow'],
 ['BEAST','Reedjaw','striker','bite','rend venom','SWAMP COAST','wet'],
 ['BEAST','Dune Jackal','swift','bite','trip rend','DESERT BADLANDS','wild'],
 ['BEAST','Rime Elk','guard','tusk','charge roar','SNOWFIELDS MOUNTAINS','wild'],
 ['AVIAN','Razorwing','ranged','feather','blind rendshot','FOREST MOUNTAINS PLAINS','wild'],
 ['AVIAN','Carrion Kite','swift','claw','rend trip','BADLANDS BATTLEFIELD DESERT','wild'],
 ['AVIAN','Storm Petrel','ranged','feather','gust blind','COAST OCEAN HARBOR','wet'],
 ['AVIAN','Lantern Owl','caster','light','glare chill','FOREST ENCHANTED_WOODLAND','fae'],
 ['AVIAN','Crag Griffin','striker','claw','maul roar','MOUNTAINS BADLANDS','wild'],
 ['REPTILIAN','Basilisk','guard','bite','venom glare','CAVES DESERT BADLANDS','burrow'],
 ['REPTILIAN','Glass Adder','swift','bite','venom trip','DESERT BADLANDS','wild'],
 ['REPTILIAN','Marsh Monitor','striker','bite','rend venom','SWAMP JUNGLE','wet'],
 ['REPTILIAN','Shieldback Turtle','guard','ram','crush fortify','COAST UNDERWATER SWAMP','wet'],
 ['REPTILIAN','Rock Skink','swift','bite','trip rend','MOUNTAINS CAVES MINE','burrow'],
 ['ARTHROPOD','Dreadmantis','swift','claw','venom rend','JUNGLE FOREST GRASSLAND','wild'],
 ['ARTHROPOD','Ironback Beetle','guard','ram','crush venom','FARMLAND CAVES MINE JUNGLE','burrow'],
 ['ARTHROPOD','Threadweaver','swift','bite','venom trip','FOREST JUNGLE CAVES','wild'],
 ['ARTHROPOD','Sand Scorpion','striker','tusk','venom crush','DESERT BADLANDS','wild'],
 ['ARTHROPOD','Reef Crab','guard','ram','crush venom','COAST UNDERWATER HARBOR','wet'],
 ['PLANT','Briarling','striker','vine','root rend','FOREST ENCHANTED_WOODLAND JUNGLE','fae'],
 ['PLANT','Rotbloom','caster','earth','rootmagic rot','SWAMP DEEP_UNDERGROUND CORRUPTED_LANDS','rot'],
 ['PLANT','Treant','guard','ram','root crush','FOREST ENCHANTED_WOODLAND','fae'],
 ['PLANT','Mandrake','caster','earth','glare rootmagic','FARMLAND FOREST ENCHANTED_WOODLAND','fae'],
 ['PLANT','Sporecap','caster','earth','rot chill','DEEP_UNDERGROUND CAVES SWAMP','rot'],
 ['UNDEAD','Revenant','striker','sword','weaken rend','CRYPT BATTLEFIELD RUINS','grave'],
 ['UNDEAD','Bonewarden','guard','ram','crush weaken','CRYPT CATACOMBS RUINS','grave'],
 ['UNDEAD','Wraith','caster','dark','curse silence','CRYPT SPIRIT_REALM CATACOMBS','grave'],
 ['UNDEAD','Grave Hound','swift','bite','trip weaken','CRYPT BATTLEFIELD CATACOMBS','grave'],
 ['UNDEAD','Hollow Knight','guard','sword','fortify crush','BATTLEFIELD FORTRESS RUINS','grave'],
 ['CONSTRUCT','Runic Golem','guard','ram','crush fortify','RUINS TEMPLE MINE FORTRESS','construct'],
 ['CONSTRUCT','Clockwork Guardian','guard','sword','crush fortify','URBAN LABORATORY FORTRESS','construct'],
 ['CONSTRUCT','Shard Sentinel','ranged','bolt','blind rendshot','RUINS TEMPLE ASTRAL_REALM','construct'],
 ['CONSTRUCT','Ore Automaton','striker','ram','charge crush','MINE LABORATORY CAVES','construct'],
 ['CONSTRUCT','Porcelain Doll','caster','arcane','glare silence','LABORATORY URBAN DREAM_REALM','construct'],
 ['ELEMENTAL','Living Ember','caster','fire','flame surgefire','VOLCANIC ELEMENTAL_PLANE DESERT','element'],
 ['ELEMENTAL','Rime Wisp','caster','ice','chill surgeice','SNOWFIELDS MOUNTAINS ELEMENTAL_PLANE','element'],
 ['ELEMENTAL','River Sprite','caster','water','chill surgewater','SWAMP COAST OCEAN ELEMENTAL_PLANE','element'],
 ['ELEMENTAL','Sylph','caster','wind','gust surgewind','PLAINS ASTRAL_REALM ELEMENTAL_PLANE','element'],
 ['ELEMENTAL','Stoneheart','guard','earth','rootmagic surgeearth','MOUNTAINS FOREST ELEMENTAL_PLANE','element'],
 ['CASTER','Hexweaver','caster','dark','curse silence','CRYPT RUINS URBAN TRADE_ROAD','human'],
 ['CASTER','Runescribe','caster','arcane','glare ward','LABORATORY TEMPLE FORTRESS','human'],
 ['CASTER','Stormcaller','caster','lightning','gust surgelightning','COAST TRADE_ROAD MOUNTAINS','human'],
 ['CASTER','Cinder Adept','caster','fire','flame silence','URBAN ABYSS VOLCANIC','human'],
 ['HUMANOID','Highwayman','swift','sword','rend trip','TRADE_ROAD FOREST PLAINS','human'],
 ['HUMANOID','Mercenary','striker','sword','weaken maul','TRADE_ROAD ARENA BATTLEFIELD','human'],
 ['HUMANOID','Crossbowman','ranged','bolt','blind rendshot','FORTRESS URBAN FOREST','human'],
 ['HUMANOID','Shieldguard','guard','sword','fortify crush','FORTRESS ARENA URBAN','human'],
 ['HUMANOID','Corsair','striker','sword','rend trip','HARBOR COAST OCEAN','human'],
 ['HUMANOID','Poacher','ranged','bolt','rendshot blind','FOREST FARMLAND GRASSLAND','human'],
 ['SLIME','Amber Ooze','guard','ram','crush weaken','CAVES FARMLAND SEWERS','rot'],
 ['SLIME','Caustic Jelly','ranged','splash','acidshot blind','SEWERS LABORATORY SWAMP','rot'],
 ['SLIME','Pudding Mold','striker','ram','crush rend','DEEP_UNDERGROUND CAVES MINE','rot'],
 ['SLIME','Mirror Gel','caster','arcane','glare ward','LABORATORY DREAM_REALM','rot'],
 ['DRACONIC','Ash Drake','striker','claw','maul roar','VOLCANIC BADLANDS JUNGLE','dragon'],
 ['DRACONIC','Ridge Wyvern','swift','claw','rend venom','MOUNTAINS BADLANDS','dragon'],
 ['DRACONIC','Ember Wyrm','caster','fire','flame surgefire','VOLCANIC ELEMENTAL_PLANE','dragon'],
 ['DRACONIC','Sea Serpent','striker','bite','charge rend','OCEAN UNDERWATER COAST','wet'],
 ['DEMON','Cinder Imp','caster','fire','flame curse','ABYSS VOLCANIC CORRUPTED_LANDS','abyss'],
 ['DEMON','Hellclaw','striker','claw','rend weaken','ABYSS CORRUPTED_LANDS','abyss'],
 ['DEMON','Ironfiend','guard','ram','crush roar','ABYSS VOID','abyss'],
 ['SPIRIT','Lantern Shade','caster','dark','curse chill','SPIRIT_REALM CRYPT FOREST','grave'],
 ['SPIRIT','Willow Echo','caster','wind','rootmagic gust','ENCHANTED_WOODLAND FOREST SPIRIT_REALM','fae'],
 ['SPIRIT','Dream Moth','caster','arcane','glare silence','DREAM_REALM SPIRIT_REALM','dream'],
 ['SPIRIT','Shrine Keeper','guard','light','ward glarelite','TEMPLE SPIRIT_REALM','divine'],
 ['CELESTIAL','Star Herald','caster','light','glarelite ward','ASTRAL_REALM TEMPLE','divine'],
 ['CELESTIAL','Sunward','guard','light','fortify glarelite','TEMPLE ASTRAL_REALM','divine'],
 ['CELESTIAL','Comet Archer','ranged','bolt','blind rendshot','ASTRAL_REALM','divine'],
 ['ABERRATION','Hollowmaw','guard','bite','weaken crush','VOID ABYSS CATACOMBS','abyss'],
 ['ABERRATION','Veilcrawler','swift','claw','rend venom','VOID DEEP_UNDERGROUND CORRUPTED_LANDS','abyss'],
 ['ABERRATION','Dream Eater','caster','dark','curse silence','DREAM_REALM VOID','dream'],
 ['ABERRATION','Glass Eye','caster','arcane','glare rot','LABORATORY UNDERWATER DEEP_UNDERGROUND','rot']
];
export const BESTIARY=Object.freeze(rows.map(([family,species,role,basic,moves,habitats,group],i)=>Object.freeze({id:species.toLowerCase().replace(/[^a-z0-9]+/g,'-'),family,species,role,basic,moves:moves.split(' '),habitats:habitats.split(' '),group,variance:[.92,1,1.08][i%3]})));
const pick=(xs,r)=>xs[Math.floor(r()*xs.length)];
export function speciesPool(biome,family,context,condition){
 const eligible=BESTIARY.filter(s=>family==='AUTO'||s.family===family);
 const local=eligible.filter(s=>s.habitats.includes(biome));
 if(biome==='OTHER')return eligible;
 const allowed=new Set(context.families);
 const altered=condition!=='NATURAL'?eligible.filter(s=>allowed.has(s.family)&&({CORRUPTED:['abyss','rot'],ENCHANTED:['fae','element'],CURSED:['grave'],ABANDONED:['grave','construct'],OCCUPIED:['human']}[condition]??[]).includes(s.group)):[];
 return [...new Set([...local,...altered])].length?[...new Set([...local,...altered])]:eligible;
}
const personal=['Vael','Mora','Rovan','Ilyra','Kareth','Neris','Orvan','Selka','Thalen','Veyra','Darian','Lethis'];
const epithets=['the Unbroken','the Pale','the Ashen','the Last','the Veiled','the Ironhearted','the Watchful','the Hollow'];
export function identityName(s,rank,r){
 if(rank==='BOSS'){
  const option=r();
  if(option<.34)return {name:pick(personal,r)+', '+pick(epithets,r),variant:'Named'};
  if(option<.67)return {name:'The '+pick(['Last','Ivory','Hollow','Iron','Veiled','Ancient'],r)+' '+pick([s.species,'Heart','Warden','Keeper'],r),variant:'Unique title'};
  const v=pick(['Elder','Ancient','Colossal'],r);return {name:v+' '+s.species,variant:v};
 }
 const v=rank==='ELITE'?pick(['Greater','Veteran','Alpha','Armored'],r):r()<.72?'':pick(['Pale','Dusky','Scarred','Spotted'],r);
 return {name:v?v+' '+s.species:s.species,variant:v||'Standard'};
}
