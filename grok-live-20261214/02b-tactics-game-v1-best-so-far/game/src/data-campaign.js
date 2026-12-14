// data-campaign.js — 132 missions in 12 named chapters, 6 modes, 44 medals.
// Missions are generated deterministically from chapter + slot, so the
// campaign map, the briefing and the battle always agree.
(function () {
  'use strict';

  var CHAPTERS = [
    { name: 'The Drowned Bell',   place: 'Port Silt',        faction: 'drowned', theme: 'harbour',  blurb: 'A bell rings under the harbour. Nobody alive is pulling the rope.' },
    { name: 'Reef of Thorns',     place: 'Coralune Shoals',  faction: 'coral',   theme: 'reef',     blurb: 'The reef is growing toward the town, and it has learned to march.' },
    { name: 'The Sunken Court',   place: 'Vesskar Deep',     faction: 'drowned', theme: 'court',    blurb: 'An admiral who drowned a century ago still gives orders.' },
    { name: 'Weather for War',    place: 'Gale Widow Pass',  faction: 'storm',   theme: 'cliffs',   blurb: 'Storm riders sell the wind to whoever pays in dry land.' },
    { name: 'The Dry Fire',       place: 'Ashen Causeway',   faction: 'ember',   theme: 'causeway', blurb: 'The only road above water is guarded by men who burn.' },
    { name: 'The Hush',           place: 'Rimewater Flats',  faction: 'frost',   theme: 'frost',    blurb: 'Sound dies here. So do armies that shout their plans.' },
    { name: 'The Grove Remembers',place: 'Rootfather Wood',  faction: 'verdant', theme: 'forest',   blurb: 'Every tree is a soldier who refused to fall.' },
    { name: 'Iron Above Water',   place: 'The Rivet Dam',    faction: 'iron',    theme: 'dam',      blurb: 'A king of rivets holds the dam, and the dam holds the sea.' },
    { name: 'Echoes with Swords', place: 'Vesper Hollow',    faction: 'void',    theme: 'hollow',   blurb: 'Your own battle cries come back, a turn late and armed.' },
    { name: 'The Lantern Deep',   place: 'Leviathan Trench', faction: 'drowned', theme: 'trench',   blurb: 'Something down there follows lanterns. Yours is lit.' },
    { name: 'Court of Water',     place: 'The Deep Court',   faction: 'void',    theme: 'palace',   blurb: 'The Empress raised the tide. She can raise it again.' },
    { name: 'The Last Wave',      place: 'Tidebreaker Shore',faction: 'storm',   theme: 'shore',    blurb: 'The sea stands up. Command the last dry ground on earth.' }
  ];

  var MISSION_NAMES = [
    'First Water', 'Hold the Steps', 'Bells at Low Tide', 'The Narrow Bridge',
    'Lanterns Out', 'High Ground', 'The Floodgate', 'Salt and Smoke',
    'No Dry Retreat', 'The Long Causeway', 'Break the Floodgate'
  ];

  var OBJECTIVES = [
    { id: 'rout',    label: 'Rout',    text: 'Defeat every enemy on the map.' },
    { id: 'seize',   label: 'Seize',   text: 'Move a hero onto the golden beacon and hold it.' },
    { id: 'survive', label: 'Survive', text: 'Survive until the relief bell: 8 turns.' },
    { id: 'boss',    label: 'Boss',    text: 'Defeat the boss. The rest may flee.' },
    { id: 'rout',    label: 'Rout',    text: 'Defeat every enemy before the map floods.' },
    { id: 'seize',   label: 'Seize',   text: 'Seize the beacon before the water reaches it.' }
  ];

  // 132 missions: chapter c (0-11), slot s (0-10). Slot 10 is the boss finale.
  function missionAt(index) {
    var chapter = Math.floor(index / 11);
    var slot = index % 11;
    var ch = CHAPTERS[chapter];
    var isBoss = slot === 10;
    var rotation = [OBJECTIVES[0], OBJECTIVES[1], OBJECTIVES[2], OBJECTIVES[4], OBJECTIVES[5]];
    var objective = isBoss ? OBJECTIVES[3] : rotation[(chapter + slot) % rotation.length];
    return {
      index: index, number: index + 1, chapter: chapter, slot: slot,
      chapterName: ch.name, place: ch.place, faction: ch.faction, theme: ch.theme,
      name: isBoss ? ('Finale — ' + window.TB.units.BOSSES[chapter].name) : MISSION_NAMES[slot],
      objective: objective, isBoss: isBoss,
      enemyCount: 4 + Math.min(6, chapter + Math.floor(slot / 3)) + (isBoss ? 2 : 0),
      heroCount: slot < 2 && chapter === 0 ? 4 : 6,
      tier: 1 + Math.floor(index / 18),
      seed: 'mission-' + (index + 1)
    };
  }

  var MODES = [
    { id: 'campaign', icon: '🗺', name: 'Campaign',      meta: '132 MISSIONS · 12 CHAPTERS', text: 'Command Mara and the Tidebreakers through twelve drowning chapters, from Port Silt to the Last Wave. Every mission ends; the water does not wait.' },
    { id: 'skirmish', icon: '⚔', name: 'Skirmish',      meta: 'ANY SEED · INSTANT BATTLE',   text: 'Type any seed word and fight that exact map. Same seed, same battlefield — challenge a friend to beat your score on it.' },
    { id: 'daily',    icon: '📅', name: 'Daily Tide',    meta: 'ONE MAP · EVERYONE · TODAY',  text: 'One seeded battlefield per day, the same for every commander. Medals here are dated and cannot be farmed.' },
    { id: 'endless',  icon: '🌊', name: 'Endless Flood', meta: 'WAVES UNTIL YOU DROWN',       text: 'The waterline never stops rising and reinforcements wade in every third turn. How many turns can six heroes hold one hill?' },
    { id: 'bossrush', icon: '👑', name: 'Boss Rush',     meta: '12 BOSSES · NO REST',         text: 'All twelve bosses, back to back, heroes healed only by what they carry. The Drowned Bell rings first; TIDEBREAKER rings last.' },
    { id: 'versus',   icon: '♟', name: 'Hotseat Versus',meta: '2 PLAYERS · ONE KEYBOARD',    text: 'Two commanders, one flooded map, alternating phases. The tide is neutral and hates you both equally.' }
  ];

  var MEDALS = [
    'First Dry Boots', 'Chain of Three', 'Chain of Five', 'No Hero Down',
    'Beat the Waterline', 'Boss Slayer I', 'Boss Slayer VI', 'Boss Slayer XII',
    'High Ground Held', 'Forest Ambush', 'Hilltop Archer', 'Counter Kill',
    'Perfect Forecast', 'Washed but Standing', 'Seize in Five', 'Survived the Hush',
    'Daily Tide Winner', 'Seed Hunter', 'Endless: Turn 10', 'Endless: Turn 20',
    'Rush Hour', 'Hotseat Champion', 'Flawless Chapter', 'Six Standing',
    'Cleric\'s Oath', 'One HP Wonder', 'Crit Fisher', 'The Long Shot',
    'Bridge Keeper', 'Beacon Runner', 'Thornproof', 'Storm Chaser',
    'Ember Walker', 'Frostbite Survivor', 'Root and Branch', 'Iron Breaker',
    'Void Gazer', 'Lantern Bearer', 'Court Jester', 'Last Wave Rider',
    '132 / 132', 'Score 50,000', 'Score 100,000', 'Tidebreak Commander'
  ];

  window.TB = window.TB || {};
  window.TB.campaign = {
    CHAPTERS: CHAPTERS, MODES: MODES, MEDALS: MEDALS,
    missionAt: missionAt, TOTAL: 132
  };
})();
