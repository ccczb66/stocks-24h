// main.js — Solarfall Banner game state and turn flow. A wall of sunlight
// eats the map column by column; your 6 heroes combo abilities (push, pin,
// nova, charge, heal, splash) to defeat the enemy force — boss included —
// before dawn takes the board. 144 missions, 72 enemy types, 12 bosses,
// 6 modes, 48 medals; keyboard + mouse; no network, no libraries.

import { buildBoard, canAttack, key, moveRange, sunwallState } from './board.js';
import { battleOutcome, enemyTurn, resolveAttack, sunwallBurn, useAbility } from './combat.js';
import { MISSIONS } from './data-campaign.js';
import { BOSSES, ENEMY_TYPES, HERO_CLASSES } from './data-units.js';
import { attachInput } from './input.js';
import { drawBattle } from './render-battle.js';
import { drawCampaign, drawCodex, drawVictory } from './render-screens.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const HERO_SPOTS = [[4, 3], [3, 1], [3, 5], [5, 1], [4, 5], [3, 3]];
const FOE_SPOTS = [[7, 1], [8, 2], [7, 5], [9, 4], [6, 2], [8, 6], [9, 1], [6, 0], [9, 6], [7, 6]];

function makeHeroes() {
  return HERO_CLASSES.map((c, i) => ({
    ...c, side: 'hero', name: c.hero, className: c.name,
    x: HERO_SPOTS[i][0], y: HERO_SPOTS[i][1],
    maxHp: c.hp, charge: 0, acted: false, movedTiles: 0,
  }));
}

function makeFoes(mission) {
  const foes = [];
  const count = Math.min(FOE_SPOTS.length, mission.enemies);
  for (let i = 0; i < count; i++) {
    const rank = Math.max(1, Math.min(12, mission.enemyRank + (i % 3) - 1));
    const type = ENEMY_TYPES.find((e) => e.rank === rank && e.family ===
      ['gloom', 'ash', 'frost', 'thorn', 'gilded', 'void'][(mission.chapter + i) % 6]);
    foes.push({
      ...type, side: 'enemy', x: FOE_SPOTS[i][0], y: FOE_SPOTS[i][1],
      maxHp: type.hp, charge: 0, acted: false, movedTiles: 0,
    });
  }
  if (mission.boss !== null) {
    const boss = BOSSES[mission.boss];
    foes.push({
      ...boss, side: 'enemy', x: 8, y: 3, maxHp: boss.hp,
      charge: 0, acted: false, movedTiles: 0,
    });
  }
  return foes;
}

const game = {
  state: null,

  startMission(n) {
    const mission = MISSIONS[n - 1];
    const heroes = makeHeroes();
    const foes = makeFoes(mission);
    this.state = {
      screen: 'battle', mission, heroes,
      board: buildBoard(mission.map),
      units: [...heroes, ...foes],
      foeTotal: foes.length,
      turn: 1, phase: 'hero', score: 0, medals: 19, chain: 0,
      wall: sunwallState(1, mission.sunwallEvery),
      burning: [], floaters: [], banner: null, bannerAge: 0,
      selected: heroes[0], hoverTarget: null, cursor: null,
      moveTiles: new Map(),
    };
    this.refreshMoveTiles();
    status.textContent = `Mission ${mission.n}: ${mission.objective}. The Sunwall is coming.`;
  },

  refreshMoveTiles() {
    const s = this.state;
    s.moveTiles = s.selected && !s.selected.acted
      ? moveRange(s.board, s.units, s.selected) : new Map();
  },

  select(unit) {
    this.state.selected = unit;
    this.state.hoverTarget = null;
    this.refreshMoveTiles();
    sfx.select();
  },

  selectNext() {
    const s = this.state;
    const ready = s.units.filter((u) => u.side === 'hero' && u.hp > 0 && !u.acted);
    if (!ready.length) return;
    const i = ready.indexOf(s.selected);
    this.select(ready[(i + 1) % ready.length]);
  },

  moveSelected(tile) {
    const s = this.state;
    const node = s.moveTiles.get(key(tile.x, tile.y));
    if (!node) return;
    s.selected.x = tile.x;
    s.selected.y = tile.y;
    s.selected.movedTiles = node.path.length;
    sfx.move();
    this.refreshMoveTiles();
  },

  addEvents(events) {
    const colors = { hit: '#d00000', crit: '#ff8500', miss: '#78716c', heal: '#06a67e',
                     buff: '#e85d04', burn: '#e65100', death: '#7c2d12', counter: '#9d4edd' };
    for (const e of events) {
      this.state.floaters.push({ unit: e.unit, text: e.text, color: colors[e.type] || '#7c2d12', age: 0 });
      if (sfx[e.type]) sfx[e.type]();
    }
  },

  afterHeroAction() {
    const s = this.state;
    if (this.checkOutcome()) return;
    const ready = s.units.filter((u) => u.side === 'hero' && u.hp > 0 && !u.acted);
    if (ready.length) this.select(ready[0]);
    else this.endTurn();
  },

  attackSelected(target) {
    const s = this.state;
    if (!s.selected || s.selected.acted || !canAttack(s.selected, target)) {
      // out of range: still show the preview so the reason is visible
      s.hoverTarget = target;
      return;
    }
    this.addEvents(resolveAttack(s, s.selected, target));
    s.selected.acted = true;
    s.hoverTarget = null;
    this.afterHeroAction();
  },

  useSelectedAbility() {
    const s = this.state;
    if (!s.selected || s.selected.acted || s.phase !== 'hero') return;
    const target = s.hoverTarget ||
      s.units.filter((u) => u.hp > 0 && u.side === 'enemy' && canAttack(s.selected, u))[0] || null;
    this.addEvents(useAbility(s, s.selected, target));
    this.afterHeroAction();
  },

  waitSelected() {
    const s = this.state;
    if (!s.selected) return;
    if (s.selected.x === s.wall.forecast) { s.selected.charge = 1; sfx.charge(); }
    s.selected.acted = true;
    this.afterHeroAction();
  },

  endTurn() {
    const s = this.state;
    if (s.phase !== 'hero' || s.screen !== 'battle') return;
    s.phase = 'enemy';
    s.banner = 'ENEMY PHASE';
    s.bannerAge = 0;
    setTimeout(() => {
      this.addEvents(enemyTurn(s));
      if (this.checkOutcome()) return;
      s.turn += 1;
      s.wall = sunwallState(s.turn, s.mission.sunwallEvery);
      this.addEvents(sunwallBurn(s));
      sfx.sunwall();
      s.chain = 0;
      for (const u of s.units) { u.acted = false; u.movedTiles = 0; }
      s.phase = 'hero';
      s.banner = s.wall.turnsLeft === 1 ? 'SUNWALL ADVANCES NEXT TURN!' : `TURN ${s.turn}`;
      s.bannerAge = 0;
      if (!this.checkOutcome()) {
        const ready = s.units.filter((u) => u.side === 'hero' && u.hp > 0);
        if (ready.length) this.select(ready[0]);
      }
    }, 750);
  },

  checkOutcome() {
    const s = this.state;
    const outcome = battleOutcome(s);
    if (!outcome) return false;
    if (outcome === 'victory') {
      s.score += Math.max(0, (s.mission.par + 4 - s.turn)) * 250;
      s.screen = 'victory';
      sfx.victory();
      status.textContent = 'Victory at dawn!';
    } else {
      s.banner = 'THE DAWN TAKES YOU…  [R] retry';
      s.bannerAge = -9999;
      sfx.defeat();
    }
    return true;
  },

  showScreen(name) { this.state.screen = name; },
  showBattle() { this.state.screen = 'battle'; },
};

// ---- screenshot staging: real game states, arranged mid-battle ----
function stageBattleShot() {
  game.startMission(48); // Chapter IV finale vs Briarheart
  const s = game.state;
  s.turn = 6;
  s.wall = sunwallState(6, s.mission.sunwallEvery); // cols 0-1 blazing, col 2 forecast, burns next turn
  s.score = 12450;
  s.chain = 2;
  const [mira, theo, sana, juno, bram, rook] = s.heroes;
  Object.assign(mira, { x: 6, y: 3, hp: 34, charge: 1 });       // knight, charged, next to boss
  Object.assign(theo, { x: 4, y: 1, hp: 26 });
  Object.assign(sana, { x: 2, y: 5, hp: 28, charge: 1 });       // mage standing in the forecast
  Object.assign(juno, { x: 5, y: 0, hp: 31 });
  Object.assign(bram, { x: 4, y: 5, hp: 38 });
  Object.assign(rook, { x: 3, y: 3, hp: 24 });
  const boss = s.units.find((u) => u.boss);
  Object.assign(boss, { x: 7, y: 3, hp: 52 });
  const foeSpots = [[8, 1], [9, 2], [8, 5], [6, 6], [9, 6], [8, 0], [9, 4], [6, 0], [9, 0], [7, 6]];
  s.units.filter((u) => u.side === 'enemy' && !u.boss).forEach((u, i) => {
    if (foeSpots[i]) { u.x = foeSpots[i][0]; u.y = foeSpots[i][1]; }
    u.hp = Math.max(8, u.hp - i * 3);
  });
  s.selected = mira;
  s.hoverTarget = boss;
  game.refreshMoveTiles();
  s.floaters = [
    { unit: boss, text: '-13', color: '#d00000', age: 30 },
  ];
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'battle') stageBattleShot();
else if (shot === 'campaign') { game.startMission(42); game.state.screen = 'campaign'; }
else if (shot === 'codex') { game.startMission(42); game.state.screen = 'codex'; }
else if (shot === 'victory') {
  game.startMission(36);
  Object.assign(game.state, { screen: 'victory', turn: 7, score: 18450 });
} else {
  game.startMission(1);
}

attachInput(canvas, game);

function frame() {
  const s = game.state;
  for (const f of s.floaters) f.age += 1;
  s.floaters = s.floaters.filter((f) => f.age < 95);
  if (s.banner && s.bannerAge > -9000) {
    s.bannerAge += 1;
    if (s.bannerAge > 110) s.banner = null;
  }
  if (s.screen === 'battle') drawBattle(ctx, s);
  else if (s.screen === 'campaign') drawCampaign(ctx, s);
  else if (s.screen === 'codex') drawCodex(ctx, s);
  else drawVictory(ctx, s);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
