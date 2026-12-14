// data-units.js — every fighter in Solarfall Banner: 6 hero classes with combo
// abilities, 72 enemy types in 6 families, and 12 named bosses. The tables are
// generated from named parts so the codex, campaign and battle all read the
// same real data (no numbers that exist only in the README).

export const HERO_CLASSES = [
  { id: 'dawn-knight', name: 'Dawn Knight', hero: 'Mira', weapon: 'sword', color: '#ffb703', trim: '#fff3d6',
    hp: 42, atk: 14, def: 5, move: 4, range: [1, 1], speed: 9,
    ability: 'Sunwall Push', abilityText: 'Shove an enemy 2 tiles toward the Sunwall and deal 6 damage.' },
  { id: 'sun-archer', name: 'Sun Archer', hero: 'Theo', weapon: 'bow', color: '#06d6a0', trim: '#e6fff6',
    hp: 30, atk: 13, def: 2, move: 4, range: [2, 3], speed: 11,
    ability: 'Pinning Volley', abilityText: 'Shoot two enemies in range for 70% damage; both lose 1 move.' },
  { id: 'prism-mage', name: 'Prism Mage', hero: 'Sana', weapon: 'staff', color: '#9b5de5', trim: '#f3e8ff',
    hp: 28, atk: 15, def: 1, move: 3, range: [1, 2], speed: 7,
    ability: 'Prism Nova', abilityText: 'Blast a 3x3 area for 9 damage; allies inside gain Solar Charge.' },
  { id: 'sky-rider', name: 'Sky Rider', hero: 'Juno', weapon: 'lance', color: '#00bbf9', trim: '#e0f7ff',
    hp: 36, atk: 13, def: 3, move: 6, range: [1, 1], speed: 12,
    ability: 'Dawn Charge', abilityText: '+2 damage for every tile moved this turn (max +10).' },
  { id: 'grove-warden', name: 'Grove Warden', hero: 'Bram', weapon: 'mace', color: '#38b000', trim: '#eaffea',
    hp: 38, atk: 10, def: 4, move: 4, range: [1, 1], speed: 6,
    ability: 'Photosynthesis', abilityText: 'Heal an ally for 14 and cleanse burn; stronger in sunlight.' },
  { id: 'ember-alchemist', name: 'Ember Alchemist', hero: 'Rook', weapon: 'bomb', color: '#f15bb5', trim: '#ffe6f4',
    hp: 31, atk: 12, def: 2, move: 4, range: [2, 2], speed: 8,
    ability: 'Solar Flask', abilityText: 'Splash 8 damage to a tile and its neighbours; leaves burning ground.' },
];

// Six enemy families, twelve ranks each = 72 distinct enemy types. Each rank
// changes silhouette (horns, wings, shield, crown), stats and one trait.
const FAMILIES = [
  { id: 'gloom', label: 'Gloom', color: '#5a189a', trim: '#c77dff', weapon: 'claw', hp: 26, atk: 10, def: 2, move: 4, range: [1, 1],
    kinds: ['Imp', 'Stalker', 'Mauler', 'Hexer', 'Brute', 'Wraith', 'Reaver', 'Tyrant', 'Shade', 'Devourer', 'Nightmare', 'Overlord'] },
  { id: 'ash', label: 'Ash', color: '#e63946', trim: '#ffb3ab', weapon: 'axe', hp: 32, atk: 11, def: 3, move: 3, range: [1, 1],
    kinds: ['Raider', 'Slinger', 'Chopper', 'Pyrehand', 'Bulwark', 'Cinder', 'Marauder', 'Warlord', 'Furnace', 'Executioner', 'Magma', 'Ashking'] },
  { id: 'frost', label: 'Frost', color: '#4361ee', trim: '#b8c6ff', weapon: 'spear', hp: 28, atk: 10, def: 3, move: 4, range: [1, 2],
    kinds: ['Pup', 'Spearman', 'Archer', 'Shaman', 'Sentinel', 'Witch', 'Lancer', 'Jar', 'Glacier', 'Tempest', 'Whiteout', 'Frostlord'] },
  { id: 'thorn', label: 'Thorn', color: '#2d6a4f', trim: '#95d5b2', weapon: 'bow', hp: 24, atk: 11, def: 1, move: 5, range: [2, 3],
    kinds: ['Sprite', 'Sniper', 'Trapper', 'Druid', 'Stag', 'Viper', 'Ranger', 'Matriarch', 'Ancient', 'Bloom', 'Thicket', 'Thornqueen'] },
  { id: 'gilded', label: 'Gilded', color: '#fb8500', trim: '#ffe5b4', weapon: 'sword', hp: 34, atk: 12, def: 5, move: 3, range: [1, 1],
    kinds: ['Squire', 'Guard', 'Duelist', 'Banneret', 'Knight', 'Paladin', 'Champion', 'Marshal', 'Justicar', 'Templar', 'Paragon', 'Sunbreaker'] },
  { id: 'void', label: 'Void', color: '#22223b', trim: '#9a8c98', weapon: 'staff', hp: 27, atk: 13, def: 2, move: 4, range: [1, 2],
    kinds: ['Mote', 'Acolyte', 'Seer', 'Cultist', 'Oracle', 'Harbinger', 'Weaver', 'Prophet', 'Eclipse', 'Hollow', 'Starless', 'Voidmother'] },
];

const TRAITS = [
  'Swift: +1 move', 'Armored: +2 defence', 'Venom: poisons on hit', 'Regenerates 3 HP',
  'Thorns: reflects 3', 'Longshot: +1 range', 'Bulky: +10 HP', 'Frenzy below half HP',
  'Shielded: first hit halved', 'Drains 4 HP on hit', 'Explodes for 6 on death', 'Elite: +3 attack',
];

export const ENEMY_TYPES = FAMILIES.flatMap((fam, fi) =>
  fam.kinds.map((kind, rank) => ({
    id: `${fam.id}-${kind.toLowerCase()}`,
    name: `${fam.label} ${kind}`,
    family: fam.id, rank: rank + 1,
    color: fam.color, trim: fam.trim, weapon: fam.weapon,
    hp: fam.hp + rank * 4 + (rank === 11 ? 18 : 0),
    atk: fam.atk + Math.floor(rank * 0.9),
    def: fam.def + Math.floor(rank / 3),
    move: fam.move + (rank % 4 === 3 ? 1 : 0),
    range: rank % 5 === 4 ? [fam.range[0], fam.range[1] + 1] : [...fam.range],
    speed: 5 + ((fi * 3 + rank * 2) % 8),
    trait: TRAITS[(fi + rank) % TRAITS.length],
    horns: rank >= 3, wings: rank >= 6, crown: rank >= 9,
  })),
);

// Twelve bosses, one at the end of every chapter. Each telegraphs a signature
// attack one turn ahead, shown on the board as striped forecast tiles.
export const BOSSES = [
  ['Vexalune', 'the Eclipse Herald', 'Moonfall: strikes the 3 highest heroes'],
  ['Cindermaw', 'the Furnace Wolf', 'Ember Howl: burns every hero in a row'],
  ['Queen Ysolt', 'of the Frozen Court', 'Whiteout: freezes movement for a turn'],
  ['Briarheart', 'the Walking Thicket', 'Root Snare: roots heroes on grass'],
  ['General Aurum', 'the Gilded Wall', 'Shield Phalanx: summons 2 Gilded Guards'],
  ['Mother Null', 'the Starless', 'Gravity Well: pulls heroes 2 tiles'],
  ['Pyre Saint', 'of the Ashen Choir', 'Choir of Cinders: 4 burning tiles'],
  ['Lord Umbra', 'the Long Shadow', 'Shadow Step: teleports behind your archer'],
  ['Tide Duchess', 'of the Drowned Stairs', 'Undertow: drags heroes toward water'],
  ['King Bramble', 'the Thorn Crown', 'Thorn Crown: thorns on every enemy'],
  ['Seraphine', 'the Fallen Banner', 'Fallen Banner: enemies gain +3 attack'],
  ['SOLMOURNE', 'the Sun That Refused to Set', 'SUPERNOVA: the Sunwall jumps 2 columns'],
].map(([name, title, signature], i) => ({
  id: `boss-${i + 1}`, name, title, signature,
  hp: 78 + i * 14, atk: 15 + i, def: 4 + Math.floor(i / 2), move: 3,
  range: [1, 2], speed: 8, weapon: i % 3 === 0 ? 'staff' : i % 3 === 1 ? 'axe' : 'sword',
  color: ['#7209b7', '#d00000', '#3a0ca3', '#1b4332', '#e85d04', '#10002b',
          '#9d0208', '#370617', '#0077b6', '#081c15', '#ff8500', '#ffba08'][i],
  trim: '#ffffff', boss: true, horns: true, wings: i >= 5, crown: true,
}));

export function enemyTypeById(id) {
  return ENEMY_TYPES.find((e) => e.id === id) || BOSSES.find((b) => b.id === id);
}
