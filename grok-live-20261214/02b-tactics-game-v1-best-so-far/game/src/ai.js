// ai.js — enemy commanders. They read the same preview the player does:
// pick the target with the best expected damage, prefer kills, respect
// cover and high ground, and run from tiles that flood next turn.
(function () {
  'use strict';

  function living(state, side) {
    return state.units.filter(function (u) { return u.hp > 0 && u.side === side; });
  }

  // Score one (destination, target) pair the way a tactics player would.
  function scoreOption(state, unit, dest, target) {
    var board = window.TB.board, combat = window.TB.combat;
    var p = combat.preview(state, unit, target, dest.x, dest.y);
    var score = p.expected * 10;
    if (p.kills) score += 400;                       // finish them
    if (target.hp <= 8) score += 60;                 // focus the wounded
    if (target.role === 'cleric') score += 45;       // kill the healer first
    if (p.counter) score -= p.counter.dmg * p.counter.hit / 100 * 6;
    var tile = board.tileAt(state.map, dest.x, dest.y);
    if (board.TERRAIN[tile.terrain].cover) score += 18;
    if (board.TERRAIN[tile.terrain].high) score += 22;
    if (board.floodsNextTurn(tile, state.waterline) &&
        unit.faction !== 'drowned' && unit.faction !== 'void') score -= 260;
    return score;
  }

  // Plan one enemy activation: {path, target|null, healTarget|null}
  function planActivation(state, unit) {
    var board = window.TB.board;
    var foes = living(state, unit.side === 'enemy' ? 'hero' : 'enemy');
    var range = board.movementRange(state.map, state.waterline, unit, state.units);
    var dests = Object.keys(range).map(function (k) { return range[k]; });

    // Clerics heal the most wounded ally they can reach.
    if (unit.ability === 'heal') {
      var allies = living(state, unit.side).filter(function (u) { return u.hp < u.maxHp - 4; });
      allies.sort(function (a, b) { return (a.hp / a.maxHp) - (b.hp / b.maxHp); });
      for (var ai = 0; ai < allies.length; ai++) {
        for (var di = 0; di < dests.length; di++) {
          if (board.canAttackFrom(state.map, unit, dests[di].x, dests[di].y, allies[ai])) {
            return { path: board.pathTo(range, dests[di].x, dests[di].y), healTarget: allies[ai], target: null };
          }
        }
      }
    }

    var best = null;
    dests.forEach(function (dest) {
      foes.forEach(function (foe) {
        if (!board.canAttackFrom(state.map, unit, dest.x, dest.y, foe)) return;
        var s = scoreOption(state, unit, dest, foe);
        if (!best || s > best.score) {
          best = { score: s, path: board.pathTo(range, dest.x, dest.y), target: foe, healTarget: null };
        }
      });
    });
    if (best) return best;

    // No shot: advance toward the nearest foe, ending on safe high ground.
    var bestDest = null, bestScore = -Infinity;
    dests.forEach(function (dest) {
      var nearest = Math.min.apply(null, foes.map(function (f) {
        return Math.abs(f.x - dest.x) + Math.abs(f.y - dest.y);
      }));
      var tile = board.tileAt(state.map, dest.x, dest.y);
      var s = -nearest * 14 + tile.elevation * 3 +
        (board.TERRAIN[tile.terrain].cover ? 10 : 0) +
        (board.floodsNextTurn(tile, state.waterline) &&
         unit.faction !== 'drowned' && unit.faction !== 'void' ? -300 : 0);
      if (s > bestScore) { bestScore = s; bestDest = dest; }
    });
    if (!bestDest) return { path: [{ x: unit.x, y: unit.y }], target: null, healTarget: null };
    return { path: board.pathTo(range, bestDest.x, bestDest.y), target: null, healTarget: null };
  }

  window.TB = window.TB || {};
  window.TB.ai = { planActivation: planActivation, living: living };
})();
