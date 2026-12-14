// data-campaign.js — the long game around the battles: 12 chapters x 12
// missions = 144 missions, 6 modes, 48 medals. Every mission names its map,
// objective, enemy budget and Sunwall speed, and the battle setup reads them.

export const CHAPTERS = [
  ['Dawnfields', '#ffd60a', 'Meadows under a rising wall of light'],
  ['Cinder Coast', '#ff8500', 'Black sand, ember crabs, burning piers'],
  ['Frozen Court', '#48cae4', 'Ice gardens where the Sunwall melts the floor'],
  ['Thornwild', '#52b788', 'A forest that marches against the dawn'],
  ['Gilded Marches', '#ffb703', 'Banner roads and armored toll-keepers'],
  ['Starless Deep', '#7209b7', 'Caves the sun has never reached — until now'],
  ['Ashen Choir', '#e63946', 'Cathedral ruins that sing when they burn'],
  ['Long Shadow', '#4361ee', 'A valley where noon casts a midnight shadow'],
  ['Drowned Stairs', '#00b4d8', 'Sunken steps, rising light, falling water'],
  ['Thorn Crown', '#2d6a4f', 'The briar throne at the edge of morning'],
  ['Fallen Banner', '#f15bb5', 'The last legion that refused the dawn'],
  ['The Unsetting Sun', '#ffba08', 'Face SOLMOURNE before the wall takes the world'],
];

const OBJECTIVES = [
  'Defeat every enemy', 'Defeat the boss', 'Hold the banner 6 turns',
  'Escort the Dawn Cart east', 'Light 3 sun shrines', 'Survive 8 turns',
  'Defeat 10 enemies', 'Reach the east gate with 4 heroes',
];
const MAP_SHAPES = ['meadow', 'coast', 'court', 'forest', 'road', 'cave', 'ruins', 'valley', 'stairs', 'throne', 'legion', 'sun'];

export const MISSIONS = CHAPTERS.flatMap(([chapter, color, blurb], ci) =>
  Array.from({ length: 12 }, (_, mi) => {
    const n = ci * 12 + mi + 1;
    const finale = mi === 11;
    return {
      n, chapter: ci + 1, chapterName: chapter, color, blurb,
      name: finale ? `Finale — ${chapter}` : `${chapter} ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][mi]}`,
      objective: finale ? 'Defeat the boss' : OBJECTIVES[(ci + mi) % OBJECTIVES.length],
      map: MAP_SHAPES[ci],
      enemies: 6 + ci + Math.floor(mi / 2),
      enemyRank: Math.min(12, 1 + ci + Math.floor(mi / 3)),
      sunwallEvery: Math.max(1, 3 - Math.floor(ci / 4)), // turns per column
      boss: finale ? ci : null,
      par: 6 + Math.floor(mi / 2),
      stars: n <= 37 ? 3 : n <= 41 ? 2 : 0,
    };
  }),
);

export const MODES = [
  { id: 'campaign', name: 'Campaign', text: '144 missions across 12 chapters, boss every finale.' },
  { id: 'daily', name: 'Daily Dawn', text: 'One seeded map a day; same Sunwall for everyone.' },
  { id: 'skirmish', name: 'Skirmish', text: 'Pick map, squad and enemy budget; instant battle.' },
  { id: 'endless', name: 'Endless Noon', text: 'Waves until the Sunwall takes the whole board.' },
  { id: 'boss-rush', name: 'Boss Rush', text: 'All 12 bosses back to back, heroes heal 30% between.' },
  { id: 'puzzle', name: 'Sunwall Puzzles', text: '36 one-turn boards: win before the wall moves.' },
];

const MEDAL_ACTIONS = [
  'Win without losing a hero', 'Win in par turns or fewer', 'Push 3 enemies into the Sunwall',
  'Land a 25+ damage hit', 'Heal 40 HP in one battle', 'Win with 1 hero standing',
  'Kill a boss with Solar Charge', 'Take no burn damage', 'Chain 4 combo attacks',
  'Finish on the last tile before the wall', 'Defeat 10 enemies in one battle',
  'Win a mission on every map shape',
];
export const MEDALS = CHAPTERS.flatMap(([chapter], ci) =>
  [0, 1, 2, 3].map((k) => ({
    id: `medal-${ci * 4 + k + 1}`,
    name: `${chapter} ${['Dawn', 'Banner', 'Sunwall', 'Champion'][k]}`,
    text: MEDAL_ACTIONS[(ci * 4 + k) % MEDAL_ACTIONS.length],
    earned: ci * 4 + k < 19,
  })),
);

export const SCALE = {
  missions: MISSIONS.length,       // 144
  enemyTypes: 72, bosses: 12,
  modes: MODES.length,             // 6
  medals: MEDALS.length,           // 48
  heroes: 6,
};
