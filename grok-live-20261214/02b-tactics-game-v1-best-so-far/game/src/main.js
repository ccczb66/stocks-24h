// main.js — Tidebreak Command game state and turn flow (revision 2).
// One-sentence edge: the battlefield floods one elevation row every turn,
// with an exact forecast, so positioning is a bet against next turn's water.
// Revision notes: auto-select the first ready hero so move/attack ranges are
// visible immediately; screenshot scenes share one consistent campaign state
// (mission 33, Admiral Vesskar) with a real chain combo around the boss;
// slow effects track base move instead of stacking penalties.
(function () {
  'use strict';
  var B = window.TB.board, U = window.TB.units, C = window.TB.campaign;
  var Combat = window.TB.combat, AI = window.TB.ai, UI = window.TB.ui;
  var Audio = window.TB.audio, Render = window.TB.render;

  var canvas = document.getElementById('board');
  var ctx = canvas.getContext('2d');

  var state = {
    mode: 'campaign', mission: C.missionAt(0), map: null, units: [],
    turn: 1, waterline: 0, phase: 'hero', activeSide: 'hero',
    selected: null, moveTiles: null, attackTiles: null, previewTarget: null,
    hover: null, telegraphs: [], fx: [], logLines: [],
    score: 0, medals: [], campaignProgress: 0,
    enemyTotal: 0, heroTotal: 0, bossName: '', bossSig: '',
    rng: window.TB.rng.makeRng('tidebreak'), busy: false,
    abilityMode: false, undo: null, kills: 0, chains: 0, bossRushIndex: 0
  };

  function save() {
    try {
      localStorage.setItem('tidebreak-save', JSON.stringify({
        progress: state.campaignProgress, score: state.score, medals: state.medals
      }));
    } catch (e) { /* private mode: play without saving */ }
  }
  function load() {
    try {
      var raw = localStorage.getItem('tidebreak-save');
      if (!raw) return;
      var data = JSON.parse(raw);
      state.campaignProgress = data.progress || 0;
      state.score = data.score || 0;
      state.medals = data.medals || [];
    } catch (e) { /* fresh start */ }
  }

  function baseUnit(fields) {
    fields.acted = false;
    fields.movedThisTurn = 0;
    fields.baseMove = fields.move;
    fields.seedPhase = Math.random() * 6.28;
    fields.xp = 0;
    return fields;
  }

  function makeHero(spec, x, y, level) {
    var role = U.roleById(spec.role);
    var lv = level || 1;
    return baseUnit({
      name: spec.name, title: spec.title, side: 'hero', role: spec.role,
      glyph: role.glyph, faction: 'hero', typeName: role.name,
      x: x, y: y, level: lv,
      maxHp: role.hp + (lv - 1) * 3, hp: role.hp + (lv - 1) * 3,
      atk: role.atk + Math.floor((lv - 1) / 2), def: role.def + Math.floor((lv - 1) / 3),
      move: role.move, minR: role.minR, maxR: role.maxR, hit: role.hit, spd: role.spd,
      ability: role.ability, abilityName: role.abilityName, abilityText: role.abilityText,
      trait: spec.title
    });
  }

  function makeEnemy(type, x, y, tier) {
    var scale = tier - 1;
    return baseUnit({
      name: type.short, typeName: type.name, side: 'enemy', role: type.role,
      glyph: type.glyph, faction: type.faction, color: type.color, dark: type.dark,
      x: x, y: y, level: tier,
      maxHp: type.hp + scale * 4, hp: type.hp + scale * 4,
      atk: type.atk + scale, def: type.def + Math.floor(scale / 2),
      move: type.move, minR: type.minR, maxR: type.maxR, hit: type.hit, spd: type.spd,
      ability: type.ability, abilityName: type.abilityName, abilityText: type.abilityText,
      trait: type.trait
    });
  }

  function makeBoss(spec, x, y) {
    var role = U.roleById(spec.role);
    var faction = U.factionById(spec.faction);
    return baseUnit({
      name: spec.name, typeName: spec.title, side: 'enemy', role: spec.role, boss: true,
      glyph: role.glyph, faction: spec.faction, color: faction.color, dark: faction.dark,
      x: x, y: y, level: 10, maxHp: spec.hp, hp: spec.hp,
      atk: spec.atk, def: spec.def, move: spec.move, minR: spec.minR, maxR: spec.maxR,
      hit: 90, spd: 9, ability: role.ability, abilityName: spec.signature,
      abilityText: spec.sigText, trait: spec.title
    });
  }

  function freeDryTiles(rng, map, waterline, filter) {
    var taken = {};
    state.units.forEach(function (u) { taken[B.key(u.x, u.y)] = true; });
    return rng.shuffle(map.tiles.filter(function (t) {
      return !taken[B.key(t.x, t.y)] && !B.TERRAIN[t.terrain].blocked &&
        !B.isFlooded(t, waterline) && filter(t);
    }));
  }

  function setupBattle(mission, mode) {
    state.mode = mode || 'campaign';
    state.mission = mission;
    state.rng = window.TB.rng.makeRng(mission.seed + '-' + state.mode);
    var rng = state.rng;
    state.map = B.generateMap(rng, mission.theme);
    state.units = [];
    state.turn = 1;
    state.waterline = 0;
    state.phase = 'hero';
    state.activeSide = 'hero';
    state.selected = null; state.moveTiles = null; state.attackTiles = null;
    state.previewTarget = null; state.telegraphs = []; state.fx = [];
    state.logLines = []; state.busy = false; state.abilityMode = false;
    state.undo = null; state.kills = 0; state.chains = 0;

    var heroLevel = 1 + Math.floor(mission.index / 16);
    var heroSpots = freeDryTiles(rng, state.map, 0, function (t) {
      return t.y >= 6 && t.elevation >= 2;
    }).sort(function (a, b) { return a.x - b.x; });
    var usedCols = {};
    U.HEROES.slice(0, mission.heroCount).forEach(function (spec, i) {
      var spot = heroSpots.filter(function (t) { return !usedCols[t.x]; })[0] ||
        heroSpots[i] || { x: 1 + i, y: 7 };
      usedCols[spot.x] = true;
      state.units.push(makeHero(spec, spot.x, spot.y, heroLevel));
    });

    var enemySpots = freeDryTiles(rng, state.map, 0, function (t) {
      return t.y <= 4 && t.elevation >= 3;
    });
    var roles = rng.shuffle(U.ROLES.map(function (r) { return r.id; }));
    var placed = 0;
    if (mission.isBoss) {
      var bossSpec = U.BOSSES[mission.chapter];
      var bossSpot = enemySpots.filter(function (t) { return t.y <= 2; })[0] || enemySpots[0];
      state.units.push(makeBoss(bossSpec, bossSpot.x, bossSpot.y));
      state.bossName = bossSpec.name + ', ' + bossSpec.title;
      state.bossSig = bossSpec.signature + ': ' + bossSpec.sigText;
      placed = 1;
    } else {
      state.bossName = ''; state.bossSig = '';
    }
    for (var i = placed; i < mission.enemyCount; i++) {
      var spot2 = enemySpots[i];
      if (!spot2) break;
      var faction = rng.chance(0.72) ? mission.faction : rng.pick(U.FACTIONS).id;
      var type = U.enemyType(faction, roles[i % roles.length]);
      state.units.push(makeEnemy(type, spot2.x, spot2.y, mission.tier));
    }

    state.enemyTotal = state.units.filter(function (u) { return u.side === 'enemy'; }).length;
    state.heroTotal = state.units.filter(function (u) { return u.side === 'hero'; }).length;
    UI.hideOverlay();
    UI.log(state, '🌊 <b>Mission ' + mission.number + ' — ' + mission.name + '.</b> ' +
      'Amber stripes flood next turn. Numbers are elevation.');
    UI.log(state, 'Objective: <b>' + mission.objective.label + '</b> — ' + mission.objective.text);
    // Ranges visible from the first frame: select the first ready hero.
    var first = living('hero')[0];
    if (first) select(first); else refresh();
  }

  function refresh() {
    UI.updateHud(state);
    UI.showUnit(state, state.selected || state.previewTarget);
    renderActions();
  }

  function living(side) { return AI.living(state, side); }

  function select(unit) {
    state.selected = unit;
    state.previewTarget = null;
    state.abilityMode = false;
    UI.showPreview(state, null, null);
    if (unit && !unit.acted && state.phase === unit.side) {
      state.moveTiles = unit.hasMoved ? null : B.movementRange(state.map, state.waterline, unit, state.units);
      state.attackTiles = B.attackTiles(state.map, unit, unit.x, unit.y);
    } else {
      state.moveTiles = null;
      state.attackTiles = unit ? B.attackTiles(state.map, unit, unit.x, unit.y) : null;
    }
    Audio.play('select');
    refresh();
  }

  function renderActions() {
    var box = document.getElementById('unit-actions');
    var u = state.selected;
    if (!u || u.side !== state.activeSide || state.phase !== state.activeSide || state.busy) {
      box.innerHTML = '';
      return;
    }
    var passive = ['charge', 'backstab', 'surge'].indexOf(u.ability) >= 0;
    box.innerHTML =
      '<button class="act-btn ability" id="act-ability" ' + (u.acted ? 'disabled' : '') + '>✦ ' +
        u.abilityName + (passive ? ' (passive)' : '') + '</button>' +
      '<button class="act-btn" id="act-wait" ' + (u.acted ? 'disabled' : '') + '>Wait (Space)</button>';
    var abilityBtn = document.getElementById('act-ability');
    if (abilityBtn) abilityBtn.addEventListener('click', useAbility);
    var waitBtn = document.getElementById('act-wait');
    if (waitBtn) waitBtn.addEventListener('click', function () { finishActivation(u); });
  }

  function addFx(x, y, text, color, big) {
    state.fx.push({ x: x, y: y, text: text, color: color, big: big, born: performance.now() });
  }

  function applyEvents(events) {
    events.forEach(function (ev) {
      if (ev.log) UI.log(state, ev.log);
      if (ev.unit) {
        var color = ev.type === 'miss' ? '#e2e8f0' : ev.type === 'death' ? '#fda4af' :
          ev.type === 'heal' ? '#6ee7b7' : '#fde68a';
        addFx(ev.unit.x, ev.unit.y, ev.text, color, ev.type === 'crit' || ev.type === 'death');
      }
    });
  }

  function gainXp(unit, amount) {
    if (unit.side !== 'hero') return;
    unit.xp += amount;
    if (unit.xp >= 100) {
      unit.xp -= 100; unit.level++;
      unit.maxHp += 3; unit.hp += 3; unit.atk += 1;
      addFx(unit.x, unit.y, 'LEVEL UP!', '#5eead4', true);
      UI.log(state, '⬆ <b>' + unit.name + '</b> reaches level ' + unit.level + ' (+3 HP, +1 ATK).');
      awardMedal('Six Standing');
    }
  }

  function awardMedal(name) {
    if (state.medals.indexOf(name) >= 0) return;
    state.medals.push(name);
    UI.toast('★ Medal earned: ' + name + ' (' + state.medals.length + '/44)');
    Audio.play('win');
    save();
  }

  function doStrike(attacker, target, opts) {
    opts = opts || {};
    var result = Combat.strike(state, attacker, target, state.rng);
    applyEvents(result.events);
    Audio.play(result.crit ? 'crit' : result.hit ? 'hit' : 'miss');
    if (result.preview.chain >= 2) { state.chains++; awardMedal('Chain of Three'); }
    if (result.preview.chain >= 4) awardMedal('Chain of Five');
    if (target.hp <= 0) {
      state.kills++;
      state.score += target.boss ? 1500 : 120;
      gainXp(attacker, target.boss ? 80 : 34);
      if (target.boss) awardMedal('Boss Slayer I');
    } else if (result.hit) {
      gainXp(attacker, 14);
    }
    if (result.hit && (attacker.ability === 'splash' || attacker.ability === 'bombard') && !opts.noSplash) {
      state.units.filter(function (u) {
        return u.hp > 0 && u.side !== attacker.side && u !== target &&
          Math.abs(u.x - target.x) + Math.abs(u.y - target.y) === 1;
      }).forEach(function (u) {
        var splash = Math.max(1, Math.round(result.dmg / 2));
        u.hp = Math.max(0, u.hp - splash);
        addFx(u.x, u.y, '-' + splash + ' splash', '#fcd34d');
        UI.log(state, '💥 Splash catches <b>' + u.name + '</b> for ' + splash + '.');
        if (u.hp <= 0) { state.kills++; state.score += 120; }
      });
    }
    if (opts.ability === 'volley' && result.hit && target.hp > 0) {
      target.slowed = 2;
      UI.log(state, '🏹 <b>' + target.name + '</b> is pinned: -2 move next turn.');
    }
    if (!opts.noCounter && target.hp > 0 && result.preview.counter && attacker.hp > 0) {
      var counter = Combat.strike(state, target, attacker, state.rng);
      applyEvents(counter.events);
      if (attacker.hp <= 0) UI.log(state, '☠ <b>' + attacker.name + '</b> falls to the counterattack.');
    }
    UI.updateHud(state);
    return result;
  }

  function finishActivation(unit) {
    unit.acted = true;
    unit.hasMoved = false;
    state.selected = null;
    state.moveTiles = null; state.attackTiles = null; state.previewTarget = null;
    state.abilityMode = false; state.undo = null;
    UI.showPreview(state, null, null);
    // Flow straight to the next ready hero — no dead clicks.
    var next = living(state.activeSide).filter(function (u) { return !u.acted; })[0];
    if (next && state.phase === state.activeSide && !state.busy) select(next);
    else refresh();
    if (!checkEnd()) maybeAutoEnd();
  }

  function maybeAutoEnd() {
    if (state.phase !== state.activeSide || state.busy) return;
    var remaining = living(state.activeSide).filter(function (u) { return !u.acted; });
    if (remaining.length === 0) endPhase();
  }

  function useAbility() {
    var u = state.selected;
    if (!u || u.acted) return;
    if (u.ability === 'bulwark') {
      u.def += 6; u.buffDef = (u.buffDef || 0) + 6;
      living(u.side).forEach(function (ally) {
        if (ally !== u && Math.abs(ally.x - u.x) + Math.abs(ally.y - u.y) === 1) {
          ally.def += 3; ally.buffDef = (ally.buffDef || 0) + 3;
        }
      });
      addFx(u.x, u.y, '🛡 BULWARK', '#5eead4', true);
      UI.log(state, '🛡 <b>' + u.name + '</b> raises Bulwark: +6 defence, adjacent allies +3.');
      Audio.play('heal');
      finishActivation(u);
      return;
    }
    if (['charge', 'backstab', 'surge'].indexOf(u.ability) >= 0) {
      UI.toast('✦ ' + u.abilityName + ' is passive — ' + u.abilityText);
      return;
    }
    state.abilityMode = true;
    UI.toast('✦ ' + u.abilityName + ': click a target in red range');
    state.attackTiles = B.attackTiles(state.map, u, u.x, u.y);
    refresh();
  }

  function moveUnit(unit, x, y) {
    state.undo = { unit: unit, x: unit.x, y: unit.y };
    unit.movedThisTurn = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    unit.x = x; unit.y = y;
    unit.hasMoved = true;
    state.moveTiles = null;
    state.attackTiles = B.attackTiles(state.map, unit, x, y);
    state.previewTarget = null;
    UI.showPreview(state, null, null);
    Audio.play('move');
    var tile = B.tileAt(state.map, x, y);
    if (tile.terrain === 'shrine') UI.log(state, '⛩ <b>' + unit.name + '</b> holds the shrine: heals 4 at turn end.');
    if (tile.terrain === 'beacon' && state.mission.objective.id === 'seize' && unit.side === 'hero') {
      UI.log(state, '🔥 <b>' + unit.name + '</b> seizes the beacon!');
      finishActivation(unit);
      endMission(true);
      return;
    }
    refresh();
  }

  function onTileClick(x, y) {
    if (state.busy || state.phase !== state.activeSide) return;
    if (!document.getElementById('overlay').classList.contains('hidden')) return;
    var clicked = state.units.filter(function (u) { return u.hp > 0 && u.x === x && u.y === y; })[0];
    var sel = state.selected;

    if (sel && clicked && clicked.side !== sel.side &&
        B.canAttackFrom(state.map, sel, sel.x, sel.y, clicked)) {
      if (state.previewTarget === clicked) {
        var wasAbility = state.abilityMode;
        state.abilityMode = false;
        doStrike(sel, clicked, { ability: wasAbility ? sel.ability : null });
        if (sel.ability === 'surge' && sel.hp > 0 && !sel.surged) {
          sel.surged = true; sel.hasMoved = false;
          state.selected = sel;
          state.moveTiles = B.movementRange(state.map, state.waterline, sel, state.units);
          state.attackTiles = null; state.previewTarget = null;
          UI.showPreview(state, null, null);
          UI.toast('🌊 Surge! ' + sel.name + ' may move again.');
          refresh();
          checkEnd();
        } else {
          finishActivation(sel);
        }
      } else {
        state.previewTarget = clicked;
        UI.showPreview(state, sel, clicked);
        UI.showUnit(state, sel);
        Audio.play('select');
      }
      return;
    }
    if (sel && state.abilityMode && sel.ability === 'heal' && clicked &&
        clicked.side === sel.side && B.canAttackFrom(state.map, sel, sel.x, sel.y, clicked)) {
      var amount = Math.min(Combat.healAmount(sel), clicked.maxHp - clicked.hp);
      clicked.hp += amount;
      addFx(clicked.x, clicked.y, '+' + amount + ' HP', '#6ee7b7', true);
      UI.log(state, '✚ <b>' + sel.name + '</b> mends <b>' + clicked.name + '</b> for ' + amount + ' HP.');
      Audio.play('heal');
      gainXp(sel, 20);
      awardMedal('Cleric\'s Oath');
      finishActivation(sel);
      return;
    }
    if (sel && state.moveTiles && state.moveTiles[B.key(x, y)] && !clicked) {
      moveUnit(sel, x, y);
      return;
    }
    if (clicked && clicked.side === state.activeSide) {
      select(clicked);
      return;
    }
    if (clicked) {
      state.selected = null; state.moveTiles = null;
      state.attackTiles = B.attackTiles(state.map, clicked, clicked.x, clicked.y);
      state.previewTarget = null;
      UI.showPreview(state, null, null);
      UI.showUnit(state, clicked);
      document.getElementById('unit-actions').innerHTML = '';
      return;
    }
    state.selected = null; state.moveTiles = null; state.attackTiles = null;
    state.previewTarget = null;
    UI.showPreview(state, null, null);
    refresh();
  }

  function endPhase() {
    if (state.busy) return;
    state.selected = null; state.moveTiles = null; state.attackTiles = null;
    state.previewTarget = null;
    UI.showPreview(state, null, null);
    if (state.mode === 'versus') {
      state.activeSide = state.activeSide === 'hero' ? 'enemy' : 'hero';
      state.phase = state.activeSide;
      startSidePhase(state.activeSide);
      UI.banner(state.activeSide === 'hero' ? 'PLAYER 1 — TEAL' : 'PLAYER 2 — CORAL');
      if (state.activeSide === 'hero') floodPhase();
      var ready = living(state.activeSide).filter(function (u) { return !u.acted; })[0];
      if (ready) select(ready); else refresh();
      return;
    }
    state.phase = 'enemy';
    UI.banner('ENEMY PHASE');
    Audio.play('bell');
    refresh();
    runEnemyPhase();
  }

  function startSidePhase(side) {
    living(side).forEach(function (u) {
      u.acted = false; u.hasMoved = false; u.surged = false; u.movedThisTurn = 0;
      if (u.buffDef) { u.def -= u.buffDef; u.buffDef = 0; }
      u.move = u.slowed ? Math.max(1, u.baseMove - 2) : u.baseMove;
      if (u.slowed) u.slowed--;
    });
  }

  function runEnemyPhase() {
    state.busy = true;
    startSidePhase('enemy');
    var queue = living('enemy').sort(function (a, b) { return b.spd - a.spd; });
    var i = 0;
    function step() {
      if (checkEnd()) { state.busy = false; return; }
      if (i >= queue.length) {
        state.busy = false;
        floodPhase();
        return;
      }
      var unit = queue[i++];
      if (unit.hp <= 0) { step(); return; }
      state.selected = unit;
      state.attackTiles = B.attackTiles(state.map, unit, unit.x, unit.y);
      UI.showUnit(state, unit);
      UI.updateHud(state);
      var plan = AI.planActivation(state, unit);
      setTimeout(function () {
        if (plan.path && plan.path.length > 1) {
          var dest = plan.path[plan.path.length - 1];
          unit.movedThisTurn = plan.path.length - 1;
          unit.x = dest.x; unit.y = dest.y;
          Audio.play('move');
        }
        state.attackTiles = B.attackTiles(state.map, unit, unit.x, unit.y);
        setTimeout(function () {
          if (plan.healTarget && plan.healTarget.hp > 0) {
            var amount = Math.min(Combat.healAmount(unit), plan.healTarget.maxHp - plan.healTarget.hp);
            plan.healTarget.hp += amount;
            addFx(plan.healTarget.x, plan.healTarget.y, '+' + amount + ' HP', '#6ee7b7');
            UI.log(state, '✚ <b>' + unit.name + '</b> mends <b>' + plan.healTarget.name + '</b> for ' + amount + '.');
            Audio.play('heal');
          } else if (plan.target && plan.target.hp > 0 &&
                     B.canAttackFrom(state.map, unit, unit.x, unit.y, plan.target)) {
            state.previewTarget = plan.target;
            doStrike(unit, plan.target, {});
          }
          unit.acted = true;
          state.previewTarget = null;
          refresh();
          setTimeout(step, 240);
        }, 300);
      }, 340);
    }
    step();
  }

  function floodPhase() {
    state.turn++;
    state.waterline = Math.min(9, state.waterline + 1);
    Audio.play('tide');
    UI.banner('🌊 THE TIDE RISES — WATERLINE ' + state.waterline, 1300);
    UI.log(state, '🌊 <b>Turn ' + state.turn + ':</b> waterline rises to ' + state.waterline +
      '. Elevation ' + state.waterline + ' floods next turn.');

    if (state.telegraphs.length) {
      state.telegraphs.forEach(function (t) {
        var victim = state.units.filter(function (u) {
          return u.hp > 0 && u.side === 'hero' && u.x === t.x && u.y === t.y;
        })[0];
        if (victim) {
          victim.hp = Math.max(0, victim.hp - 7);
          addFx(victim.x, victim.y, '-7 signature', '#c084fc', true);
          UI.log(state, '👑 The boss signature catches <b>' + victim.name + '</b> for 7. The purple X warned you.');
        }
      });
      state.telegraphs = [];
    }

    state.units.forEach(function (u) {
      if (u.hp <= 0) return;
      var tile = B.tileAt(state.map, u.x, u.y);
      if (u.burning) {
        u.hp = Math.max(0, u.hp - 3); u.burning--;
        addFx(u.x, u.y, '-3 burn', '#fb923c');
      }
      if (tile.terrain === 'shrine' && !B.isFlooded(tile, state.waterline)) {
        u.hp = Math.min(u.maxHp, u.hp + 4);
        addFx(u.x, u.y, '+4 shrine', '#6ee7b7');
      }
      if (u.faction === 'verdant' && tile.terrain === 'forest') {
        u.hp = Math.min(u.maxHp, u.hp + 3);
      }
      if (B.isFlooded(tile, state.waterline) &&
          u.faction !== 'drowned' && u.faction !== 'void') {
        u.hp = Math.max(0, u.hp - 5);
        addFx(u.x, u.y, '-5 FLOOD', '#7dd3fc', true);
        UI.log(state, '🌊 <b>' + u.name + '</b> is caught by the flood: -5 HP, washed to dry ground.');
        if (u.side === 'hero') awardMedal('Washed but Standing');
        var dry = state.map.tiles.filter(function (t) {
          return !B.isFlooded(t, state.waterline) && !B.TERRAIN[t.terrain].blocked &&
            !state.units.some(function (o) { return o.hp > 0 && o.x === t.x && o.y === t.y; });
        }).sort(function (a, b) {
          return (Math.abs(a.x - u.x) + Math.abs(a.y - u.y)) - (Math.abs(b.x - u.x) + Math.abs(b.y - u.y));
        })[0];
        if (dry && u.hp > 0) { u.x = dry.x; u.y = dry.y; }
      }
    });

    if (state.mode === 'endless' && state.turn % 3 === 0) {
      var rng = state.rng;
      for (var i = 0; i < 3; i++) {
        var spots = freeDryTiles(rng, state.map, state.waterline, function (t) { return t.y <= 3; });
        if (!spots.length) break;
        var type = U.enemyType(rng.pick(U.FACTIONS).id, rng.pick(U.ROLES).id);
        state.units.push(makeEnemy(type, spots[0].x, spots[0].y, 1 + Math.floor(state.turn / 4)));
        state.enemyTotal++;
      }
      UI.log(state, '🌊 Reinforcements wade in from the deep. Hold the hill!');
      if (state.turn >= 10) awardMedal('Endless: Turn 10');
      if (state.turn >= 20) awardMedal('Endless: Turn 20');
    }

    var boss = living('enemy').filter(function (u) { return u.boss; })[0];
    if (boss && state.turn % 3 === 2) {
      state.telegraphs = [];
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) + Math.abs(dy) <= 2 && B.inBounds(boss.x + dx, boss.y + dy)) {
          state.telegraphs.push({ x: boss.x + dx, y: boss.y + dy });
        }
      }
      UI.log(state, '👑 <b>' + boss.name + '</b> winds up ' + boss.abilityName + ' — purple X tiles are struck when the tide rises.');
    }

    state.phase = 'hero';
    state.activeSide = 'hero';
    startSidePhase('hero');
    var ready = living('hero')[0];
    if (ready) select(ready); else refresh();
    if (!checkEnd() && state.mission.objective.id === 'survive' && state.turn > 8) {
      UI.log(state, '🔔 The relief bell rings. You survived the flood.');
      endMission(true);
    }
  }

  function checkEnd() {
    if (state.phase === 'ended') return true;
    var heroes = living('hero').length, enemies = living('enemy').length;
    if (state.mode === 'versus') {
      if (heroes === 0 || enemies === 0) { endMission(heroes > 0); return true; }
      return false;
    }
    if (heroes === 0) { endMission(false); return true; }
    var bossAlive = living('enemy').some(function (u) { return u.boss; });
    if (state.mission.objective.id === 'boss' && !bossAlive) { endMission(true); return true; }
    if (enemies === 0 && state.mode !== 'endless') { endMission(true); return true; }
    return false;
  }

  function endMission(won) {
    if (state.phase === 'ended') return;
    state.phase = 'ended';
    state.busy = false;
    var heroesStanding = living('hero').length;
    var lines = [
      ['Enemies defeated × ' + state.kills, state.kills * 120],
      ['Chain combos × ' + state.chains, state.chains * 150],
      ['Heroes standing × ' + heroesStanding, heroesStanding * 200],
      ['Speed: finished turn ' + state.turn, won ? Math.max(0, 900 - state.turn * 80) : 0],
      ['Beat the waterline (' + state.waterline + ')', won ? Math.max(0, 600 - state.waterline * 60) : 0]
    ];
    var total = lines.reduce(function (sum, l) { return sum + l[1]; }, 0);
    var newMedals = [];
    function grant(name) {
      if (state.medals.indexOf(name) < 0) { awardMedal(name); newMedals.push(name); }
    }
    if (won) {
      state.score += total;
      grant('First Dry Boots');
      if (heroesStanding === state.heroTotal) grant('No Hero Down');
      if (state.waterline <= 4) grant('Beat the Waterline');
      if (state.mode === 'campaign' && state.mission.index >= state.campaignProgress) {
        state.campaignProgress = Math.min(132, state.mission.index + 1);
        if (state.campaignProgress >= 132) grant('132 / 132');
      }
      if (state.mode === 'daily') grant('Daily Tide Winner');
      if (state.score >= 50000) grant('Score 50,000');
      if (state.score >= 100000) grant('Score 100,000');
      Audio.play('win');
    } else {
      Audio.play('lose');
    }
    save();
    var stars = !won ? 0 : (heroesStanding === state.heroTotal && state.turn <= 6 ? 3 : heroesStanding >= 4 ? 2 : 1);
    UI.victoryScreen(state, {
      won: won, stars: stars, lines: lines, total: total,
      newMedals: newMedals, heroesStanding: heroesStanding
    }, function () {
      if (state.mode === 'bossrush' && won) {
        state.bossRushIndex = Math.min(11, state.bossRushIndex + 1);
        setupBattle(C.missionAt(state.bossRushIndex * 11 + 10), 'bossrush');
      } else if (won && state.mode === 'campaign') {
        setupBattle(C.missionAt(Math.min(131, state.mission.index + 1)), 'campaign');
      } else {
        setupBattle(state.mission, state.mode);
      }
    }, function () { UI.modesScreen(state, pickMode); });
    refresh();
  }

  function pickMode(mode) {
    UI.hideOverlay();
    if (mode === 'campaign') {
      UI.campaignScreen(state, function (idx) { setupBattle(C.missionAt(idx), 'campaign'); });
    } else if (mode === 'skirmish') {
      var seedWord = state.rng.pick(['kraken', 'lantern', 'silt', 'gull', 'anchor', 'pearl', 'squall', 'reef']) +
        '-' + state.rng.int(10, 99);
      var m = C.missionAt(state.rng.int(0, 131));
      m.seed = 'skirmish-' + seedWord; m.name = 'Skirmish · seed "' + seedWord + '"';
      m.isBoss = false; m.objective = C.missionAt(0).objective;
      UI.toast('⚔ Skirmish seed: ' + seedWord);
      setupBattle(m, 'skirmish');
    } else if (mode === 'daily') {
      var today = new Date().toISOString().slice(0, 10);
      var dm = C.missionAt(window.TB.rng.hashSeed(today) % 132);
      dm.seed = 'daily-' + today; dm.name = 'Daily Tide · ' + today;
      setupBattle(dm, 'daily');
    } else if (mode === 'endless') {
      var em = C.missionAt(54);
      em.name = 'Endless Flood — hold the hill';
      em.objective = { id: 'endless', label: 'Endless', text: 'Survive the rising water and the waves. Score is turns held.' };
      em.isBoss = false;
      setupBattle(em, 'endless');
    } else if (mode === 'bossrush') {
      state.bossRushIndex = 0;
      setupBattle(C.missionAt(10), 'bossrush');
      UI.toast('👑 Boss Rush: 12 bosses, no rest between');
    } else if (mode === 'versus') {
      var vm = C.missionAt(20);
      vm.name = 'Hotseat Versus — teal vs coral';
      vm.objective = { id: 'versus', label: 'Versus', text: 'Player 1 (teal) then Player 2 (coral). Wipe the other side; mind the tide.' };
      vm.isBoss = false;
      setupBattle(vm, 'versus');
      UI.banner('PLAYER 1 — TEAL');
    }
  }

  // ---------- screenshot scenes (?shot=...) ----------
  // One consistent campaign moment across all four shots: mission 33,
  // the Admiral Vesskar finale, progress 32/132, score 12,450, 13 medals.
  function shotBase() {
    state.campaignProgress = 32;
    state.score = 12450;
    state.medals = C.MEDALS.slice(0, 13);
    setupBattle(C.missionAt(32), 'campaign');
  }

  function shotScene(name) {
    if (name === 'campaign') {
      shotBase();
      UI.campaignScreen(state, function () {});
      return true;
    }
    if (name === 'codex') {
      shotBase();
      UI.codexScreen(state);
      return true;
    }
    if (name === 'victory') {
      shotBase();
      state.campaignProgress = 33;
      state.score = 15300;
      state.medals = C.MEDALS.slice(0, 15);
      state.turn = 6; state.waterline = 5; state.kills = 11; state.chains = 4;
      state.enemyTotal = 11;
      state.units.forEach(function (u) { if (u.side === 'enemy') u.hp = 0; });
      living('hero').forEach(function (h, i) { h.hp = h.maxHp - i * 2; h.level = 3; });
      state.phase = 'ended';
      state.selected = null; state.moveTiles = null; state.attackTiles = null;
      state.logLines = [];
      UI.log(state, '👑 <b>Admiral Vesskar</b> goes under. The bell stops ringing.');
      UI.log(state, '🌊 Waterline 5 — the court is sea, the heroes are not.');
      UI.victoryScreen(state, {
        won: true, stars: 3, heroesStanding: 6,
        lines: [['Enemies defeated × 11', 1320], ['Chain combos × 4', 600],
          ['Heroes standing × 6', 1200], ['Speed: finished turn 6', 420],
          ['Beat the waterline (5)', 300], ['Boss: Admiral Vesskar', 1500]],
        total: 5340,
        newMedals: ['Boss Slayer VI', 'Beat the Waterline', 'Chain of Five']
      }, function () {}, function () {});
      UI.updateHud(state);
      return true;
    }
    if (name === 'boss') {
      // The cover: mid-battle, boss previewed with a chain ×2 built around
      // him, move + attack ranges shown, flood forecast striped across the
      // low ground, telegraph X tiles, turn order and score all visible.
      shotBase();
      state.turn = 4; state.waterline = 2; state.kills = 4; state.chains = 2;
      function setTile(x, y, terrain, elevation) {
        var t = B.tileAt(state.map, x, y);
        t.terrain = terrain; t.elevation = elevation;
      }
      setTile(6, 2, 'hill', 6); setTile(5, 2, 'forest', 5); setTile(7, 2, 'plain', 6);
      setTile(6, 3, 'plain', 5); setTile(8, 3, 'forest', 4); setTile(4, 4, 'forest', 4);
      setTile(3, 4, 'shrine', 4); setTile(9, 2, 'wall', 6); setTile(6, 1, 'beacon', 7);
      setTile(3, 5, 'plain', 3); setTile(8, 4, 'plain', 4);
      for (var x = 0; x < 12; x++) {
        var low = B.tileAt(state.map, x, 8);
        setTile(x, 8, low.terrain === 'wall' ? 'plain' : low.terrain, x % 3);
        setTile(x, 7, B.tileAt(state.map, x, 7).terrain, 2);
      }
      var heroes = living('hero');
      var enemies = living('enemy');
      var boss = enemies.filter(function (u) { return u.boss; })[0];
      if (!boss) return false;
      // 4 already defeated: boss + 6 remain of the 11 who started.
      var keep = enemies.filter(function (u) { return !u.boss; }).slice(0, 6);
      state.units = heroes.concat([boss], keep);
      state.enemyTotal = 11; state.heroTotal = 6;
      boss.x = 6; boss.y = 2; boss.hp = 41;
      // Mara and Sable flank the boss (chain ×2); Joren strikes from below.
      var spots = [[5, 2], [6, 3], [7, 2], [4, 4], [8, 4], [3, 5]];
      heroes.forEach(function (h, i) {
        h.x = spots[i][0]; h.y = spots[i][1];
        h.hp = Math.max(11, h.maxHp - i * 3);
        h.level = 3;
      });
      heroes[0].acted = true;   // Mara already moved into the flank
      heroes[2].acted = true;   // Sable too — the chain is built
      var enemySpots = [[4, 1], [8, 1], [9, 3], [3, 2], [10, 4], [2, 4]];
      keep.forEach(function (e, i) {
        e.x = enemySpots[i][0]; e.y = enemySpots[i][1];
        if (i < 2) e.hp = Math.ceil(e.maxHp * 0.55);
      });
      state.telegraphs = [{ x: 5, y: 1 }, { x: 6, y: 1 }, { x: 7, y: 1 }];
      var lancer = heroes[1];
      lancer.movedThisTurn = 3;
      select(lancer);
      state.previewTarget = boss;
      UI.showPreview(state, lancer, boss);
      UI.showUnit(state, lancer);
      state.logLines = [];
      UI.log(state, '🌊 <b>Turn 4:</b> waterline 2 — amber rows (elevation 2) flood next turn.');
      UI.log(state, '🏹 <b>Sable</b> misses <b>Coral Thorn Archer</b> (71 vs 70% — forest cover −20% hit).');
      UI.log(state, '⚡ <b>Ilya</b> chains lightning through 3 enemies — <span class="good">chain ×2</span>.');
      UI.log(state, '👑 <b>Admiral Vesskar</b> winds up Floodgate Salvo — purple X tiles are struck when the tide rises.');
      UI.updateHud(state);
      return true;
    }
    return false;
  }

  // ---------- input ----------
  canvas.addEventListener('click', function (ev) {
    var rect = canvas.getBoundingClientRect();
    var x = Math.floor((ev.clientX - rect.left) / Render.TILE);
    var y = Math.floor((ev.clientY - rect.top) / Render.TILE);
    if (B.inBounds(x, y)) onTileClick(x, y);
  });
  canvas.addEventListener('mousemove', function (ev) {
    var rect = canvas.getBoundingClientRect();
    var x = Math.floor((ev.clientX - rect.left) / Render.TILE);
    var y = Math.floor((ev.clientY - rect.top) / Render.TILE);
    state.hover = B.inBounds(x, y) ? { x: x, y: y } : null;
    if (state.selected && !state.previewTarget) {
      var target = state.units.filter(function (u) {
        return u.hp > 0 && u.x === x && u.y === y && u.side !== state.selected.side &&
          B.canAttackFrom(state.map, state.selected, state.selected.x, state.selected.y, u);
      })[0];
      if (target) UI.showPreview(state, state.selected, target);
    }
  });

  document.getElementById('btn-end').addEventListener('click', function () {
    if (state.phase === state.activeSide && !state.busy) endPhase();
  });
  document.getElementById('btn-undo').addEventListener('click', undoMove);
  document.getElementById('btn-menu').addEventListener('click', function () {
    UI.modesScreen(state, pickMode);
  });
  document.getElementById('btn-sound').addEventListener('click', function () {
    var on = Audio.toggle();
    this.textContent = on ? '♪ Sound' : '♪ Muted';
    if (on) Audio.play('bell');
  });
  document.getElementById('scale-strip').addEventListener('click', function () {
    UI.codexScreen(state);
  });

  function undoMove() {
    if (!state.undo || state.busy) return;
    var u = state.undo.unit;
    u.x = state.undo.x; u.y = state.undo.y;
    u.hasMoved = false; u.movedThisTurn = 0;
    state.undo = null;
    select(u);
    UI.log(state, '↩ <b>' + u.name + '</b> steps back. The forecast has not changed.');
  }

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && state.phase === state.activeSide && !state.busy) endPhase();
    else if (ev.key === ' ' && state.selected) { ev.preventDefault(); finishActivation(state.selected); }
    else if (ev.key === 'Tab') {
      ev.preventDefault();
      var ready = living(state.activeSide).filter(function (u) { return !u.acted; });
      if (ready.length) {
        var idx = ready.indexOf(state.selected);
        select(ready[(idx + 1) % ready.length]);
      }
    }
    else if (ev.key === 'a' || ev.key === 'A') useAbility();
    else if (ev.key === 'u' || ev.key === 'U') undoMove();
    else if (ev.key === 'c' || ev.key === 'C') UI.codexScreen(state);
    else if (ev.key === 'm' || ev.key === 'M') {
      UI.campaignScreen(state, function (idx) { setupBattle(C.missionAt(idx), 'campaign'); });
    }
    else if (ev.key === 'Escape') UI.hideOverlay();
  });

  // ---------- boot ----------
  load();
  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');
  if (!shot || !shotScene(shot)) {
    setupBattle(C.missionAt(Math.min(131, state.campaignProgress)), 'campaign');
  }

  function frame(time) {
    state.fx = state.fx.filter(function (fx) { return time - fx.born < 1150; });
    if (state.map) Render.draw(ctx, state, time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.TB.game = { state: state, setupBattle: setupBattle, pickMode: pickMode };
})();
