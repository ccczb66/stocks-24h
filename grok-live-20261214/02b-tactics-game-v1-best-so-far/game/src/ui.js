// ui.js — side panels and full-board screens: campaign map (132 missions),
// enemy codex (64 types + 12 bosses), mode select (6 modes), victory.
(function () {
  'use strict';

  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function updateHud(state) {
    el('hud-mission').textContent = state.mission.number + ' / 132';
    el('hud-score').textContent = state.score.toLocaleString('en-US');
    el('hud-medals').textContent = '★ ' + state.medals.length + ' / 44';
    el('obj-chapter').textContent = 'Chapter ' + roman(state.mission.chapter + 1) + ' — ' + state.mission.chapterName;
    el('obj-turn').textContent = 'Turn ' + state.turn + (state.mode === 'endless' ? ' · endless' : '');
    el('obj-title').textContent = 'Mission ' + state.mission.number + ' · ' + state.mission.name;
    el('obj-text').innerHTML = state.mission.isBoss
      ? 'Defeat <b>' + esc(state.bossName) + '</b>. ' + esc(state.bossSig)
      : esc(state.mission.objective.text) + ' The tide rises every turn.';
    var enemies = state.units.filter(function (u) { return u.side === 'enemy' && u.hp > 0; }).length;
    var heroes = state.units.filter(function (u) { return u.side === 'hero' && u.hp > 0; }).length;
    el('enemies-left').textContent = 'Enemies ' + enemies + ' / ' + state.enemyTotal;
    el('heroes-left').textContent = 'Heroes ' + heroes + ' / ' + state.heroTotal;
    el('progress-fill').style.width = Math.round(100 * (1 - enemies / Math.max(1, state.enemyTotal))) + '%';
    el('tide-level').textContent = 'Waterline ' + state.waterline + ' → ' + (state.waterline + 1);
    el('phase-label').textContent = state.phase === 'hero' ? 'Your phase' : (state.phase === 'enemy' ? 'Enemy phase' : state.phase);
    var pips = '';
    for (var i = 0; i < 10; i++) {
      pips += '<div class="tide-pip' + (i < state.waterline ? ' flooded' : (i === state.waterline ? ' next' : '')) + '"></div>';
    }
    el('tide-pips').innerHTML = pips;
    updateTurnOrder(state);
  }

  function roman(n) {
    return ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][n - 1] || n;
  }

  // Initiative queue: fastest first, heroes and enemies interleaved.
  function updateTurnOrder(state) {
    var queue = state.units.filter(function (u) { return u.hp > 0; })
      .sort(function (a, b) { return b.spd - a.spd; }).slice(0, 8);
    el('turn-order').innerHTML = queue.map(function (u) {
      var cls = 'to-chip ' + (u.boss ? 'boss' : u.side) +
        (u === state.selected ? ' now' : '') + (u.acted ? ' done' : '');
      return '<div class="' + cls + '"><span class="face">' + u.glyph + '</span>' +
        esc(u.name.split(' ')[0]) + '<br>' + u.spd + ' spd</div>';
    }).join('');
  }

  function showUnit(state, unit) {
    if (!unit) {
      el('unit-name').textContent = 'Select a hero';
      el('unit-class').textContent = '';
      el('unit-body').innerHTML = '<p class="hint">Blue tiles are moves, red tiles are attack range. ' +
        'Stand allies beside a target to build a <b>chain combo</b> (+25% damage each). ' +
        'Forest and hills give cover; high ground extends range.</p>';
      el('unit-actions').innerHTML = '';
      return;
    }
    var role = window.TB.units.roleById(unit.role);
    el('unit-name').textContent = unit.glyph + ' ' + unit.name + (unit.boss ? ' 👑' : '');
    el('unit-class').textContent = (unit.side === 'hero' ? role.name + ' · Lv' + unit.level : unit.typeName || role.name);
    var frac = Math.max(0, unit.hp / unit.maxHp);
    var tile = window.TB.board.tileAt(state.map, unit.x, unit.y);
    el('unit-body').innerHTML =
      '<div class="hp-track"><div class="hp-fill' + (frac < 0.3 ? ' low' : '') + '" style="width:' + Math.round(frac * 100) + '%"></div></div>' +
      '<div class="stat-grid">' +
      stat(unit.hp + '/' + unit.maxHp, 'HP') + stat(unit.atk, 'ATK') + stat(unit.def, 'DEF') + stat(unit.move, 'MOVE') +
      stat(unit.minR + '–' + unit.maxR, 'RANGE') + stat(unit.hit + '%', 'HIT') + stat(unit.spd, 'SPEED') +
      stat(window.TB.board.TERRAIN[tile.terrain].name + ' ' + tile.elevation, 'TILE') +
      '</div>' +
      '<p class="ability-line">✦ <b>' + esc(unit.abilityName) + '</b> — ' + esc(unit.abilityText) +
      (unit.trait ? '<br><span style="color:#7dd3fc">' + esc(unit.trait) + '</span>' : '') + '</p>';
  }

  function stat(value, label) {
    return '<div class="stat"><b>' + value + '</b><i>' + label + '</i></div>';
  }

  function showPreview(state, attacker, target) {
    var card = el('preview-card');
    if (!attacker || !target) {
      card.classList.add('hidden');
      el('log-card').classList.remove('hidden');
      return;
    }
    el('log-card').classList.add('hidden');
    var p = window.TB.combat.preview(state, attacker, target);
    card.classList.remove('hidden');
    el('preview-chain').textContent = p.chain ? 'CHAIN ×' + p.chain : 'no chain — flank it!';
    el('preview-body').innerHTML =
      '<div class="vs"><span>' + esc(attacker.name) + '</span><span>→</span><span>' + esc(target.name) + '</span></div>' +
      '<div><b>' + p.hit + '%</b> to hit · <b>' + p.dmg + '</b> damage · ' + p.crit + '% crit' +
      (p.kills ? ' · <span class="kill">LETHAL ☠</span>' : ' · leaves ' + (target.hp - p.dmg) + ' HP') + '</div>' +
      (p.counter
        ? '<div>Counter: ' + p.counter.hit + '% for ' + p.counter.dmg + ' back</div>'
        : '<div>No counterattack — outside its range band</div>') +
      '<div class="why">' + p.why.map(esc).join(' · ') + '</div>' +
      '<div class="why">Click the target again to strike.</div>';
  }

  function log(state, html) {
    state.logLines.unshift(html);
    state.logLines = state.logLines.slice(0, 7);
    el('log').innerHTML = state.logLines.map(function (l) { return '<li>' + l + '</li>'; }).join('');
  }

  function banner(text, ms) {
    var b = el('phase-banner');
    b.textContent = text;
    b.classList.remove('hidden');
    setTimeout(function () { b.classList.add('hidden'); }, ms || 1100);
  }

  function toast(text) {
    var t = el('toast');
    t.textContent = text;
    t.classList.remove('hidden');
    setTimeout(function () { t.classList.add('hidden'); }, 2600);
  }

  // ---------- full-board screens ----------
  function showOverlay(html) {
    var o = el('overlay');
    o.innerHTML = html;
    o.classList.remove('hidden');
    return o;
  }
  function hideOverlay() { el('overlay').classList.add('hidden'); }

  function campaignScreen(state, onPick) {
    var C = window.TB.campaign;
    var html = '<h2>🗺 CAMPAIGN — <span>132 MISSIONS · 12 CHAPTERS</span></h2>' +
      '<p class="sub">Progress ' + state.campaignProgress + ' / 132 · Score ' + state.score.toLocaleString('en-US') +
      ' · ★ ' + state.medals.length + ' / 44 medals. Gold = your next mission, 👑 = chapter boss. Click any unlocked mission.</p>';
    for (var c = 0; c < 12; c++) {
      var ch = C.CHAPTERS[c];
      html += '<div class="chapter-row"><div class="chapter-name">' + roman(c + 1) + '. ' + esc(ch.name) +
        '<small>' + esc(ch.place) + ' — ' + esc(ch.blurb) + '</small></div><div class="mission-dots">';
      for (var s = 0; s < 11; s++) {
        var idx = c * 11 + s;
        var m = C.missionAt(idx);
        var cls = 'mdot' + (idx < state.campaignProgress ? ' done' : '') +
          (idx === state.campaignProgress ? ' current' : '') +
          (m.isBoss ? ' boss' : '') + (idx > state.campaignProgress ? ' locked' : '');
        html += '<button class="' + cls + '" data-mission="' + idx + '">' +
          (m.isBoss ? '👑' : (idx + 1)) + '<small>' + m.objective.label.toUpperCase() + '</small></button>';
      }
      html += '</div></div>';
    }
    var o = showOverlay(html);
    o.querySelectorAll('[data-mission]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-mission'));
        if (idx <= state.campaignProgress) onPick(idx);
      });
    });
  }

  function codexScreen(state) {
    var U = window.TB.units;
    var html = '<h2>📖 ENEMY CODEX — <span>64 TYPES · 12 BOSSES</span></h2>' +
      '<p class="sub">8 drowned factions × 8 battlefield roles. Every type below really takes the field, with its trait and ability.</p>' +
      '<div class="codex-grid">';
    U.ENEMY_TYPES.forEach(function (t) {
      html += '<div class="codex-card" style="border-top:3px solid ' + t.color + '"><b>' + t.glyph + ' ' + esc(t.name) + '</b>' +
        '<span class="role">' + esc(t.abilityName) + '</span><br>' +
        '<span class="stats">' + t.hp + 'HP·' + t.atk + 'A·' + t.def + 'D·' + t.move + 'M·R' + t.minR + '–' + t.maxR + '</span><br>' +
        esc({ drowned: 'Amphibious', coral: 'Thorns', storm: 'Swift', ember: 'Burning',
              frost: 'Chilling', verdant: 'Regrows in forest', iron: 'Chain-proof', void: 'Phasing' }[t.faction]) + '</div>';
    });
    html += '</div><div class="boss-strip">' + U.BOSSES.map(function (b) {
      return '<span class="boss-chip">👑 <b>' + esc(b.name) + '</b> · ' + esc(b.signature) + '</span>';
    }).join('') + '</div>';
    showOverlay(html);
    void state;
  }

  function modesScreen(state, onPick) {
    var C = window.TB.campaign;
    var html = '<h2>☰ CHOOSE YOUR <span>COMMAND</span></h2>' +
      '<p class="sub">Six ways to hold dry ground. Campaign progress ' + state.campaignProgress +
      ' / 132 · ★ ' + state.medals.length + ' / 44 medals · Score ' + state.score.toLocaleString('en-US') + '</p>' +
      '<div class="mode-grid">';
    C.MODES.forEach(function (m) {
      html += '<button class="mode-card" data-mode="' + m.id + '"><div class="icon">' + m.icon + '</div>' +
        '<h3>' + esc(m.name) + '</h3><p>' + esc(m.text) + '</p><div class="meta">' + esc(m.meta) + '</div></button>';
    });
    html += '</div><p class="sub" style="margin-top:14px">Medals: ' +
      C.MEDALS.slice(0, 12).map(function (m) { return '★ ' + esc(m); }).join(' · ') + ' · … 44 in all</p>';
    var o = showOverlay(html);
    o.querySelectorAll('[data-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () { onPick(btn.getAttribute('data-mode')); });
    });
  }

  function victoryScreen(state, result, onNext, onMenu) {
    var stars = '★★★'.slice(0, result.stars) + '☆☆☆'.slice(0, 3 - result.stars);
    var html = '<div class="victory-box">' +
      '<div class="stars">' + stars + '</div>' +
      '<h2>' + (result.won ? 'DRY GROUND HELD' : 'THE TIDE TAKES IT') + '</h2>' +
      '<p class="sub">Mission ' + state.mission.number + ' · ' + esc(state.mission.name) +
      ' · ' + state.turn + ' turns · ' + result.heroesStanding + ' heroes standing</p>' +
      '<div class="score-table">' +
      result.lines.map(function (l) { return '<div><span>' + esc(l[0]) + '</span><b>' + l[1].toLocaleString('en-US') + '</b></div>'; }).join('') +
      '<div class="total"><span>Mission score</span><span>' + result.total.toLocaleString('en-US') + '</span></div></div>' +
      (result.newMedals.length
        ? '<div class="medal-row">' + result.newMedals.map(function (m) { return '<span class="medal-chip">★ ' + esc(m) + '</span>'; }).join('') + '</div>'
        : '') +
      '<div class="medal-row">' + state.units.filter(function (u) { return u.side === 'hero'; }).map(function (u) {
        return '<span class="medal-chip" style="background:rgba(4,47,46,.85);border-color:#2dd4bf;color:#ccfbf1">' +
          u.glyph + ' ' + esc(u.name) + ' Lv' + u.level + ' · ' + Math.max(0, u.hp) + ' HP</span>';
      }).join('') + '</div>' +
      '<p class="sub">Campaign ' + state.campaignProgress + ' / 132 missions · ★ ' + state.medals.length +
      ' / 44 medals · total score ' + state.score.toLocaleString('en-US') + '</p>' +
      '<button class="big-btn" id="vic-next">' + (result.won ? 'Next Mission →' : 'Retry Mission') + '</button>' +
      '<button class="big-btn ghost" id="vic-menu">☰ Modes</button></div>';
    var o = showOverlay(html);
    o.querySelector('#vic-next').addEventListener('click', onNext);
    o.querySelector('#vic-menu').addEventListener('click', onMenu);
  }

  window.TB = window.TB || {};
  window.TB.ui = {
    updateHud: updateHud, updateTurnOrder: updateTurnOrder, showUnit: showUnit,
    showPreview: showPreview, log: log, banner: banner, toast: toast,
    campaignScreen: campaignScreen, codexScreen: codexScreen,
    modesScreen: modesScreen, victoryScreen: victoryScreen, hideOverlay: hideOverlay
  };
})();
