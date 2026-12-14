// data-units.js — the roster. 8 hero classes, 64 enemy unit types
// (8 drowned factions x 8 battlefield roles) and 12 named bosses.
// Every type has real stats, a range band and an ability the AI uses.
(function () {
  'use strict';

  // Role = silhouette + weapon + range band. min/max range in tiles.
  var ROLES = [
    { id: 'knight',   name: 'Knight',    glyph: '🛡', move: 4, minR: 1, maxR: 1, hp: 30, atk: 11, def: 5, spd: 5,  hit: 88, ability: 'bulwark',  abilityName: 'Bulwark',      abilityText: 'Gain +6 defence until next turn and shield adjacent allies.' },
    { id: 'lancer',   name: 'Lancer',    glyph: '🔱', move: 5, minR: 1, maxR: 1, hp: 26, atk: 12, def: 3, spd: 8,  hit: 86, ability: 'charge',   abilityName: 'Tide Charge',  abilityText: '+5 damage if you moved 3+ tiles this turn.' },
    { id: 'archer',   name: 'Archer',    glyph: '🏹', move: 4, minR: 2, maxR: 3, hp: 21, atk: 11, def: 2, spd: 7,  hit: 90, ability: 'volley',   abilityName: 'Pinning Volley', abilityText: 'Shoot a target and slow it: -2 move next turn.' },
    { id: 'mage',     name: 'Storm Mage',glyph: '⚡', move: 4, minR: 1, maxR: 2, hp: 20, atk: 13, def: 1, spd: 6,  hit: 84, ability: 'splash',   abilityName: 'Chain Lightning', abilityText: 'Hits the target and arcs to every enemy beside it for half damage.' },
    { id: 'cleric',   name: 'Cleric',    glyph: '✚', move: 4, minR: 1, maxR: 2, hp: 22, atk: 8,  def: 2, spd: 6,  hit: 86, ability: 'heal',     abilityName: 'Mending Tide', abilityText: 'Heal an ally in range for 12 HP instead of attacking.' },
    { id: 'rogue',    name: 'Rogue',     glyph: '🗡', move: 6, minR: 1, maxR: 1, hp: 22, atk: 12, def: 2, spd: 11, hit: 92, ability: 'backstab', abilityName: 'Undertow Strike', abilityText: 'Double chain bonus: flanking allies add +50% each.' },
    { id: 'rider',    name: 'Wave Rider',glyph: '🌊', move: 7, minR: 1, maxR: 1, hp: 25, atk: 11, def: 3, spd: 10, hit: 87, ability: 'surge',    abilityName: 'Surge',        abilityText: 'May move again after attacking (once per turn).' },
    { id: 'cannoneer',name: 'Cannoneer', glyph: '💣', move: 3, minR: 2, maxR: 4, hp: 23, atk: 14, def: 2, spd: 4,  hit: 80, ability: 'bombard',  abilityName: 'Floodgate Shell', abilityText: 'Splash damage to the target tile and all 4 neighbours.' }
  ];

  // Faction = palette + stat flavour + the twist its units bring.
  var FACTIONS = [
    { id: 'drowned', name: 'Drowned',  color: '#38bdf8', dark: '#075985', trait: 'Amphibious: ignores flood damage', mods: { hp: 3, def: 1 } },
    { id: 'coral',   name: 'Coral',    color: '#fb7185', dark: '#881337', trait: 'Thorns: attackers take 2 back',   mods: { def: 2, hp: 2 } },
    { id: 'storm',   name: 'Storm',    color: '#facc15', dark: '#854d0e', trait: 'Swift: +1 move, strikes first',    mods: { spd: 3, atk: 1 } },
    { id: 'ember',   name: 'Ember',    color: '#fb923c', dark: '#7c2d12', trait: 'Burning: hits ignite for 3/turn', mods: { atk: 2 } },
    { id: 'frost',   name: 'Frost',    color: '#a5f3fc', dark: '#155e75', trait: 'Chilling: hits slow by 2 move',   mods: { hit: 5, def: 1 } },
    { id: 'verdant', name: 'Verdant',  color: '#4ade80', dark: '#14532d', trait: 'Regrows 3 HP each turn in forest', mods: { hp: 5 } },
    { id: 'iron',    name: 'Iron',     color: '#cbd5e1', dark: '#334155', trait: 'Plated: immune to chain bonus',   mods: { def: 3, spd: -2 } },
    { id: 'void',    name: 'Void',     color: '#c084fc', dark: '#581c87', trait: 'Phasing: crosses water freely',    mods: { atk: 1, spd: 2, hp: -2 } }
  ];

  var EPITHETS = {
    drowned: ['Bell', 'Lantern', 'Anchor', 'Kelp', 'Pearl', 'Wreck', 'Tide', 'Abyss'],
    coral:   ['Thorn', 'Reef', 'Bloom', 'Spine', 'Garden', 'Crown', 'Maze', 'Heart'],
    storm:   ['Gale', 'Spark', 'Squall', 'Bolt', 'Tempest', 'Howl', 'Drum', 'Wing'],
    ember:   ['Cinder', 'Ash', 'Forge', 'Coal', 'Flare', 'Pyre', 'Kiln', 'Brand'],
    frost:   ['Rime', 'Shard', 'Veil', 'Glacier', 'Hush', 'Mirror', 'Needle', 'Crown'],
    verdant: ['Moss', 'Fern', 'Root', 'Canopy', 'Seed', 'Vine', 'Grove', 'Sprout'],
    iron:    ['Rivet', 'Anvil', 'Chain', 'Gate', 'Plate', 'Hammer', 'Vault', 'Piston'],
    void:    ['Echo', 'Umbra', 'Hollow', 'Static', 'Mirror', 'Drift', 'Null', 'Vesper']
  };

  // 64 enemy types, generated from the tables above so stats stay honest.
  var ENEMY_TYPES = [];
  FACTIONS.forEach(function (faction) {
    ROLES.forEach(function (role, ri) {
      var mods = faction.mods || {};
      ENEMY_TYPES.push({
        id: faction.id + '-' + role.id,
        name: faction.name + ' ' + EPITHETS[faction.id][ri] + ' ' + role.name,
        short: faction.name + ' ' + role.name,
        faction: faction.id, role: role.id, glyph: role.glyph,
        color: faction.color, dark: faction.dark, trait: faction.trait,
        move: role.move + (faction.id === 'storm' ? 1 : 0),
        minR: role.minR, maxR: role.maxR,
        hp: role.hp + (mods.hp || 0), atk: role.atk + (mods.atk || 0),
        def: role.def + (mods.def || 0), spd: role.spd + (mods.spd || 0),
        hit: role.hit + (mods.hit || 0),
        ability: role.ability, abilityName: role.abilityName, abilityText: role.abilityText
      });
    });
  });

  var HEROES = [
    { name: 'Mara',   title: 'Tideknight of the Ninth Bell', role: 'knight' },
    { name: 'Joren',  title: 'Lancer of the Floodgate',       role: 'lancer' },
    { name: 'Sable',  title: 'Archer of the Gull Roost',      role: 'archer' },
    { name: 'Ilya',   title: 'Storm Mage, exiled',            role: 'mage' },
    { name: 'Noor',   title: 'Cleric of the Low Water',       role: 'cleric' },
    { name: 'Pip',    title: 'Rogue of the Sunken Market',    role: 'rogue' },
    { name: 'Kaia',   title: 'Wave Rider of the Outer Reef',  role: 'rider' },
    { name: 'Bram',   title: 'Cannoneer, retired twice',      role: 'cannoneer' }
  ];

  // 12 bosses: one per chapter finale, each with a telegraphed signature move.
  var BOSSES = [
    { name: 'Captain Rill',        title: 'the First Drowned',        faction: 'drowned', role: 'knight',    hp: 58,  atk: 14, def: 6, move: 4, minR: 1, maxR: 1, signature: 'Bell Toll',      sigText: 'Every 3rd turn: all heroes within 2 tiles take 6 and are slowed.' },
    { name: 'Mother Coralune',     title: 'the Reef That Walks',      faction: 'coral',   role: 'mage',      hp: 66,  atk: 15, def: 5, move: 3, minR: 1, maxR: 3, signature: 'Thorn Bloom',    sigText: 'Every 3rd turn: thorn tiles erupt around her for 7 damage.' },
    { name: 'Admiral Vesskar',     title: 'the Drowned Bell',         faction: 'drowned', role: 'cannoneer', hp: 78,  atk: 16, def: 6, move: 3, minR: 2, maxR: 4, signature: 'Floodgate Salvo',sigText: 'Every 3rd turn: shells the 3 highest tiles heroes stand on.' },
    { name: 'The Gale Widow',      title: 'she who outruns weather',  faction: 'storm',   role: 'rider',     hp: 72,  atk: 16, def: 4, move: 8, minR: 1, maxR: 1, signature: 'Squall Line',    sigText: 'Moves twice when below half health.' },
    { name: 'Forgefather Ash',     title: 'keeper of the dry fire',   faction: 'ember',   role: 'knight',    hp: 92,  atk: 17, def: 8, move: 4, minR: 1, maxR: 1, signature: 'Pyre Step',      sigText: 'Leaves burning tiles wherever he walks.' },
    { name: 'Sister Rime',         title: 'the Hush',                 faction: 'frost',   role: 'archer',    hp: 80,  atk: 17, def: 5, move: 5, minR: 2, maxR: 4, signature: 'White Silence',  sigText: 'Her hits freeze: the hero cannot move next turn.' },
    { name: 'Old Rootfather',      title: 'the Grove That Remembers', faction: 'verdant', role: 'cleric',    hp: 104, atk: 15, def: 7, move: 3, minR: 1, maxR: 2, signature: 'Second Spring',  sigText: 'Heals every ally for 5 each turn he lives.' },
    { name: 'The Rivet King',      title: 'iron above, iron below',   faction: 'iron',    role: 'knight',    hp: 118, atk: 18, def: 10, move: 3, minR: 1, maxR: 1, signature: 'Gate Slam',      sigText: 'Immune to chain combos; knockback on every hit.' },
    { name: 'Vesper Null',         title: 'the echo with a sword',    faction: 'void',    role: 'rogue',     hp: 88,  atk: 19, def: 5, move: 7, minR: 1, maxR: 1, signature: 'Afterimage',     sigText: 'Teleports beside the weakest hero every 3rd turn.' },
    { name: 'The Lantern Leviathan', title: 'it follows the light',   faction: 'drowned', role: 'mage',      hp: 126, atk: 19, def: 7, move: 4, minR: 1, maxR: 3, signature: 'Lure Light',     sigText: 'Drags the nearest hero 2 tiles toward it each turn.' },
    { name: 'Empress of the Deep Court', title: 'she raised the tide', faction: 'void',  role: 'mage',      hp: 138, atk: 20, def: 8, move: 4, minR: 1, maxR: 3, signature: 'Court of Water', sigText: 'Raises the waterline an extra row every 2nd turn.' },
    { name: 'TIDEBREAKER',         title: 'the sea, standing up',     faction: 'storm',   role: 'knight',    hp: 160, atk: 21, def: 9, move: 5, minR: 1, maxR: 2, signature: 'The Last Wave',  sigText: 'At half health the whole map floods one row at once.' }
  ];

  function roleById(id) { return ROLES.filter(function (r) { return r.id === id; })[0]; }
  function factionById(id) { return FACTIONS.filter(function (f) { return f.id === id; })[0]; }
  function enemyType(factionId, roleId) {
    return ENEMY_TYPES.filter(function (t) { return t.faction === factionId && t.role === roleId; })[0];
  }

  window.TB = window.TB || {};
  window.TB.units = {
    ROLES: ROLES, FACTIONS: FACTIONS, ENEMY_TYPES: ENEMY_TYPES,
    HEROES: HEROES, BOSSES: BOSSES,
    roleById: roleById, factionById: factionById, enemyType: enemyType
  };
})();
