// combat.js — damage preview first, dice second. The preview always says
// WHY: cover, high ground, chain combo, faction trait. A miss is explained
// in the log with the same words, so the player learns the system by playing.
(function () {
  'use strict';
  var B = function () { return window.TB.board; };

  // Allies standing beside the target build the chain combo.
  function chainCount(state, attacker, target) {
    if (target.faction === 'iron' || target.boss && target.name.indexOf('Rivet') >= 0) return 0;
    var n = 0;
    state.units.forEach(function (u) {
      if (u.hp > 0 && u.side === attacker.side && u !== attacker &&
          Math.abs(u.x - target.x) + Math.abs(u.y - target.y) === 1) n++;
    });
    return n;
  }

  function preview(state, attacker, target, fromX, fromY) {
    var board = B();
    var ax = fromX === undefined ? attacker.x : fromX;
    var ay = fromY === undefined ? attacker.y : fromY;
    var atkTile = board.tileAt(state.map, ax, ay);
    var defTile = board.tileAt(state.map, target.x, target.y);
    var cover = board.TERRAIN[defTile.terrain].cover;
    var terrainDef = board.TERRAIN[defTile.terrain].def;
    var highGround = board.TERRAIN[atkTile.terrain].high && !board.TERRAIN[defTile.terrain].high;
    var chain = chainCount(state, attacker, target);
    var chainEach = attacker.ability === 'backstab' ? 0.5 : 0.25;
    var movedFar = attacker.movedThisTurn >= 3 && attacker.ability === 'charge';

    var hit = attacker.hit - cover + (highGround ? 10 : 0) + chain * 4;
    hit = Math.max(5, Math.min(100, hit));
    var base = Math.max(1, attacker.atk - target.def - terrainDef);
    var dmg = Math.round(base * (1 + chain * chainEach)) + (movedFar ? 5 : 0) + (highGround ? 2 : 0);
    var crit = 5 + chain * 5 + (attacker.ability === 'backstab' ? 10 : 0);

    var why = [];
    if (cover) why.push(board.TERRAIN[defTile.terrain].name + ' cover −' + cover + '% hit');
    if (terrainDef) why.push(board.TERRAIN[defTile.terrain].name + ' +' + terrainDef + ' defence');
    if (highGround) why.push('High ground +10% hit, +2 damage, +1 range');
    if (chain) why.push('Chain combo ×' + chain + ': +' + Math.round(chain * chainEach * 100) + '% damage');
    if (movedFar) why.push('Tide Charge: moved 3+ tiles, +5 damage');
    if (target.faction === 'iron') why.push('Iron plating: chain combo negated');
    if (target.faction === 'coral') why.push('Coral thorns: attacker takes 2 back');
    if (!why.length) why.push('Open ground — no cover, no bonus');

    // Counterattack if the defender survives and the attacker is in its band.
    var counter = null;
    if (board.canAttackFrom(state.map, target, target.x, target.y, { x: ax, y: ay })) {
      var cHit = Math.max(5, Math.min(100, target.hit - board.TERRAIN[atkTile.terrain].cover));
      var cDmg = Math.max(1, target.atk - attacker.def - board.TERRAIN[atkTile.terrain].def);
      counter = { hit: cHit, dmg: cDmg };
    }

    return {
      hit: hit, dmg: dmg, crit: crit, chain: chain, why: why,
      kills: dmg >= target.hp, counter: counter,
      expected: Math.round(dmg * hit / 100 * 10) / 10
    };
  }

  // Resolve one strike. Returns events for the log + floating numbers.
  function strike(state, attacker, target, rng) {
    var p = preview(state, attacker, target);
    var events = [];
    var roll = rng.int(1, 100);
    if (roll > p.hit) {
      events.push({ type: 'miss', unit: target, text: 'MISS',
        log: '<b>' + attacker.name + '</b> misses <b>' + target.name + '</b> (' + roll + ' vs ' + p.hit + '% — ' + p.why[0].toLowerCase() + ').' });
      return { events: events, preview: p, hit: false };
    }
    var crit = rng.int(1, 100) <= p.crit;
    var dmg = crit ? Math.round(p.dmg * 1.6) : p.dmg;
    target.hp -= dmg;
    events.push({ type: crit ? 'crit' : 'hit', unit: target, text: (crit ? 'CRIT ' : '') + '-' + dmg,
      log: '<b>' + attacker.name + '</b> hits <b>' + target.name + '</b> for <span class="' +
        (attacker.side === 'hero' ? 'good' : 'bad') + '">' + dmg + '</span>' +
        (crit ? ' (critical!)' : '') + (p.chain ? ' — chain ×' + p.chain : '') + '.' });
    if (target.faction === 'coral' && attacker.hp > 0) {
      attacker.hp -= 2;
      events.push({ type: 'thorns', unit: attacker, text: '-2 thorns' });
    }
    if (attacker.faction === 'ember' && target.hp > 0) target.burning = 2;
    if (attacker.faction === 'frost' && target.hp > 0) target.slowed = 2;
    if (target.hp <= 0) {
      target.hp = 0;
      events.push({ type: 'death', unit: target, text: '☠',
        log: '<b>' + target.name + '</b> goes under. <span class="warn">+' + (target.boss ? 1500 : 120) + ' score</span>' });
    }
    return { events: events, preview: p, hit: true, dmg: dmg, crit: crit };
  }

  function healAmount(healer) { return 12 + Math.floor(healer.level / 2); }

  window.TB = window.TB || {};
  window.TB.combat = { chainCount: chainCount, preview: preview, strike: strike, healAmount: healAmount };
})();
