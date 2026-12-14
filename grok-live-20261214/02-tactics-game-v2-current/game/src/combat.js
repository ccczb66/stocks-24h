// combat.js — damage maths with a readable preview (hit %, crit %, terrain,
// Solar Charge, chain combos), attack resolution, hero abilities, the enemy
// AI turn, and the Sunwall's end-of-round burn. Everything the preview shows
// is exactly what resolveAttack rolls, so a miss always has a visible reason.

import { TERRAIN, canAttack, inBlaze, inForecast, manhattan, moveRange } from './board.js';

export function damagePreview(state, attacker, target) {
  const terrainDef = TERRAIN[state.board[target.y][target.x]].def;
  const hillBonus = state.board[attacker.y][attacker.x] === 'hill' ? 2 : 0;
  const chargeBonus = attacker.charge > 0 ? 4 : 0;
  const chainBonus = state.chain > 1 ? (state.chain - 1) * 2 : 0;
  const movedBonus = attacker.ability === 'Dawn Charge' ? Math.min(10, (attacker.movedTiles || 0) * 2) : 0;
  const raw = attacker.atk + hillBonus + chargeBonus + chainBonus + movedBonus;
  const damage = Math.max(1, raw - target.def - terrainDef);
  const hit = Math.max(55, Math.min(100, 92 - terrainDef * 6 - (target.speed - attacker.speed) * 2));
  const crit = 10 + (attacker.charge > 0 ? 10 : 0);
  const counter = canAttack(target, attacker) && target.hp - damage > 0
    ? Math.max(1, Math.floor((target.atk - attacker.def) / 2)) : 0;
  return { damage, hit, crit, counter, terrainDef, hillBonus, chargeBonus, chainBonus, movedBonus,
           kills: damage >= target.hp, leaves: Math.max(0, target.hp - damage) };
}

export function resolveAttack(state, attacker, target, rng = Math.random) {
  const p = damagePreview(state, attacker, target);
  const events = [];
  if (rng() * 100 > p.hit) {
    events.push({ type: 'miss', unit: target, text: 'MISS' });
    state.chain = 0;
    return events;
  }
  const crit = rng() * 100 < p.crit;
  const dealt = crit ? Math.round(p.damage * 1.5) : p.damage;
  target.hp -= dealt;
  attacker.charge = 0;
  state.chain += 1;
  if (attacker.side === 'hero') state.score += dealt * 10 + (crit ? 150 : 0);
  events.push({ type: crit ? 'crit' : 'hit', unit: target, text: `-${dealt}${crit ? ' CRIT!' : ''}` });
  if (target.hp <= 0) {
    events.push({ type: 'death', unit: target, text: target.boss ? 'BOSS DOWN!' : 'KO!' });
    if (attacker.side === 'hero') state.score += target.boss ? 5000 : 400;
    state.chain += 1;
  } else if (p.counter > 0) {
    attacker.hp -= p.counter;
    events.push({ type: 'counter', unit: attacker, text: `-${p.counter} counter` });
  }
  return events;
}

// Hero abilities (key A / ability button). Each returns floating-text events.
export function useAbility(state, hero, target) {
  const events = [];
  const foes = state.units.filter((u) => u.hp > 0 && u.side !== hero.side);
  if (hero.ability === 'Sunwall Push' && target) {
    target.hp -= 6;
    target.x = Math.max(0, target.x - 2); // shoved west, into the light
    events.push({ type: 'hit', unit: target, text: '-6 PUSHED!' });
    state.score += 300;
  } else if (hero.ability === 'Pinning Volley') {
    for (const foe of foes.filter((f) => canAttack(hero, f)).slice(0, 2)) {
      foe.hp -= Math.round(hero.atk * 0.7);
      foe.move = Math.max(1, foe.move - 1);
      events.push({ type: 'hit', unit: foe, text: 'PINNED!' });
    }
  } else if (hero.ability === 'Prism Nova' && target) {
    for (const u of state.units.filter((u) => u.hp > 0 && manhattan(u, target) <= 1)) {
      if (u.side === 'hero') { u.charge = 1; events.push({ type: 'buff', unit: u, text: 'CHARGED!' }); }
      else { u.hp -= 9; events.push({ type: 'hit', unit: u, text: '-9 NOVA!' }); }
    }
  } else if (hero.ability === 'Photosynthesis') {
    const ally = state.units.filter((u) => u.hp > 0 && u.side === 'hero')
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    const amount = inForecast(ally, state.wall) ? 20 : 14;
    ally.hp = Math.min(ally.maxHp, ally.hp + amount);
    events.push({ type: 'heal', unit: ally, text: `+${amount} HP` });
  } else if (hero.ability === 'Solar Flask' && target) {
    for (const u of foes.filter((f) => manhattan(f, target) <= 1)) {
      u.hp -= 8;
      events.push({ type: 'hit', unit: u, text: '-8 SPLASH!' });
    }
    state.burning.push({ x: target.x, y: target.y, turns: 2 });
  } else if (hero.ability === 'Dawn Charge') {
    hero.charge = 1;
    events.push({ type: 'buff', unit: hero, text: 'CHARGED!' });
  }
  hero.acted = true;
  return events;
}

// Enemy AI: advance on the nearest hero (preferring low HP and forecast-band
// heroes it can push into the light), attack when in range, flee the blaze.
export function enemyTurn(state, rng = Math.random) {
  const events = [];
  const heroes = () => state.units.filter((u) => u.hp > 0 && u.side === 'hero');
  for (const foe of state.units.filter((u) => u.hp > 0 && u.side === 'enemy')) {
    if (!heroes().length) break;
    const target = heroes().sort((a, b) =>
      (manhattan(foe, a) + a.hp / 12) - (manhattan(foe, b) + b.hp / 12))[0];
    if (!canAttack(foe, target)) {
      const range = moveRange(state.board, state.units, foe);
      let best = null, bestScore = Infinity;
      for (const tile of range.values()) {
        const probe = { ...foe, x: tile.x, y: tile.y };
        let score = manhattan(probe, target) * 3 + tile.cost;
        if (tile.x <= state.wall.blazing) score += 40;       // never end in the blaze
        if (tile.x === state.wall.forecast) score += 9;      // avoid next column too
        if (canAttack(probe, target)) score -= 25;
        if (score < bestScore) { bestScore = score; best = tile; }
      }
      if (best) { foe.x = best.x; foe.y = best.y; }
    }
    const victim = heroes().filter((h) => canAttack(foe, h))
      .sort((a, b) => a.hp - b.hp)[0];
    if (victim) events.push(...resolveAttack(state, foe, victim, rng));
  }
  return events;
}

// End of round: the Sunwall arrives. Anything in the blaze burns; heroes in
// the forecast band soak up Solar Charge instead of burning (this turn).
export function sunwallBurn(state) {
  const events = [];
  for (const unit of state.units.filter((u) => u.hp > 0)) {
    if (inBlaze(unit, state.wall)) {
      unit.hp -= unit.side === 'hero' ? 7 : 11;
      events.push({ type: 'burn', unit, text: unit.side === 'hero' ? '-7 SUNBURN' : '-11 SUNBURN!' });
      if (unit.hp <= 0) events.push({ type: 'death', unit, text: 'TAKEN BY DAWN!' });
    } else if (unit.side === 'hero' && inForecast(unit, state.wall)) {
      unit.charge = 1;
      events.push({ type: 'buff', unit, text: 'SOLAR CHARGE!' });
    }
  }
  for (const tile of state.burning) {
    const unit = state.units.find((u) => u.hp > 0 && u.x === tile.x && u.y === tile.y);
    if (unit) { unit.hp -= 4; events.push({ type: 'burn', unit, text: '-4 BURNING' }); }
    tile.turns -= 1;
  }
  state.burning = state.burning.filter((t) => t.turns > 0);
  return events;
}

export function battleOutcome(state) {
  const heroes = state.units.some((u) => u.hp > 0 && u.side === 'hero');
  const foes = state.units.some((u) => u.hp > 0 && u.side === 'enemy');
  if (!foes) return 'victory';
  if (!heroes) return 'defeat';
  return null;
}
