// render.js — the command table. Elevation shading, animated floodwater,
// amber forecast stripes on tiles that drown next turn, move/attack overlays
// that never hide the board, and a distinct silhouette per role.
(function () {
  'use strict';
  var TILE = 72;

  var ELEV_COLORS = ['#7c6a4f', '#8a7a52', '#7d8f57', '#6f9a5b', '#5da463',
    '#4f9e6e', '#57917a', '#6b8f7d', '#7d8a7a', '#8b8d84'];

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTile(ctx, state, tile, time) {
    var board = window.TB.board;
    var x = tile.x * TILE, y = tile.y * TILE;
    var flooded = board.isFlooded(tile, state.waterline);
    var floodsNext = board.floodsNextTurn(tile, state.waterline);

    // Land: elevation ramp, lighter toward the last dry ground.
    var grad = ctx.createLinearGradient(x, y, x, y + TILE);
    grad.addColorStop(0, ELEV_COLORS[Math.min(9, tile.elevation + 1)]);
    grad.addColorStop(1, ELEV_COLORS[tile.elevation]);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, TILE, TILE);

    // Checker mow pattern so the grid reads at a glance.
    if ((tile.x + tile.y) % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.055)';
      ctx.fillRect(x, y, TILE, TILE);
    }

    drawTerrainFeature(ctx, tile, time);

    if (flooded) {
      var wg = ctx.createLinearGradient(x, y, x, y + TILE);
      wg.addColorStop(0, 'rgba(14,116,184,0.78)');
      wg.addColorStop(1, 'rgba(8,62,120,0.88)');
      ctx.fillStyle = wg;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = 'rgba(186,230,253,0.75)';
      ctx.lineWidth = 2;
      for (var w = 0; w < 2; w++) {
        ctx.beginPath();
        var wy = y + 22 + w * 26 + Math.sin(time / 480 + tile.x * 1.3 + w * 2) * 3;
        ctx.moveTo(x + 8, wy);
        ctx.quadraticCurveTo(x + 24, wy - 7, x + 38, wy);
        ctx.quadraticCurveTo(x + 52, wy + 7, x + 64, wy);
        ctx.stroke();
      }
    } else if (floodsNext) {
      // THE FORECAST: amber hazard stripes = this tile drowns next turn.
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, TILE, TILE); ctx.clip();
      ctx.fillStyle = 'rgba(245,158,11,0.20)';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = 'rgba(251,191,36,0.85)';
      ctx.lineWidth = 5;
      for (var s = -2; s < 5; s++) {
        ctx.beginPath();
        ctx.moveTo(x + s * 22, y + TILE + 4);
        ctx.lineTo(x + s * 22 + TILE * 0.55, y - 4);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
    }

    ctx.strokeStyle = 'rgba(6,24,40,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);

    // Elevation numeral: the forecast is arithmetic the player can check.
    ctx.fillStyle = flooded ? 'rgba(224,242,254,0.9)' : 'rgba(6,24,40,0.55)';
    ctx.font = '700 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(String(tile.elevation), x + 4, y + 3);
  }

  function drawTerrainFeature(ctx, tile, time) {
    var cx = tile.x * TILE + TILE / 2, cy = tile.y * TILE + TILE / 2;
    ctx.save();
    if (tile.terrain === 'forest') {
      [[-16, 8, 15], [14, 10, 17], [0, -6, 20]].forEach(function (tree) {
        var tx = cx + tree[0], ty = cy + tree[1], s = tree[2];
        ctx.fillStyle = '#5b3a1e';
        ctx.fillRect(tx - 2.5, ty + s * 0.35, 5, 9);
        ctx.fillStyle = '#14532d';
        ctx.beginPath(); ctx.moveTo(tx, ty - s); ctx.lineTo(tx - s * 0.62, ty + s * 0.45); ctx.lineTo(tx + s * 0.62, ty + s * 0.45); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1d7a44';
        ctx.beginPath(); ctx.moveTo(tx, ty - s * 0.72); ctx.lineTo(tx - s * 0.45, ty + s * 0.2); ctx.lineTo(tx + s * 0.45, ty + s * 0.2); ctx.closePath(); ctx.fill();
      });
    } else if (tile.terrain === 'hill') {
      ctx.fillStyle = 'rgba(90,78,60,0.85)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 14, 27, 15, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = 'rgba(190,175,145,0.95)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 2, 15, 9, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(cx - 7, cy - 4); ctx.lineTo(cx, cy - 12); ctx.lineTo(cx + 7, cy - 4); ctx.lineTo(cx + 2, cy - 6); ctx.lineTo(cx - 2, cy - 3); ctx.closePath(); ctx.fill();
    } else if (tile.terrain === 'wall') {
      ctx.fillStyle = '#6b7280';
      roundRect(ctx, cx - 26, cy - 18, 52, 38, 4); ctx.fill();
      ctx.fillStyle = '#9ca3af';
      for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
        ctx.fillRect(cx - 23 + c * 17 + (r % 2) * 6, cy - 15 + r * 12, 13, 8);
      }
      ctx.fillStyle = 'rgba(20,83,45,0.8)';
      ctx.beginPath(); ctx.ellipse(cx + 16, cy - 16, 12, 6, 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (tile.terrain === 'shrine') {
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 16, cy + 18); ctx.lineTo(cx - 16, cy - 12);
      ctx.moveTo(cx + 16, cy + 18); ctx.lineTo(cx + 16, cy - 12); ctx.stroke();
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(cx - 24, cy - 16); ctx.quadraticCurveTo(cx, cy - 24, cx + 24, cy - 16); ctx.stroke();
      ctx.fillStyle = 'rgba(254,243,199,0.95)';
      ctx.beginPath(); ctx.arc(cx, cy + 2, 6 + Math.sin(time / 300) * 1.2, 0, Math.PI * 2); ctx.fill();
    } else if (tile.terrain === 'bridge') {
      ctx.fillStyle = '#8a5a33';
      ctx.fillRect(cx - 30, cy - 13, 60, 26);
      ctx.fillStyle = '#a9713f';
      for (var p = 0; p < 5; p++) ctx.fillRect(cx - 28 + p * 12, cy - 13, 9, 26);
      ctx.fillStyle = '#5b3a1e';
      ctx.fillRect(cx - 30, cy - 16, 60, 4); ctx.fillRect(cx - 30, cy + 12, 60, 4);
    } else if (tile.terrain === 'beacon') {
      ctx.fillStyle = '#57534e';
      ctx.beginPath(); ctx.moveTo(cx - 14, cy + 20); ctx.lineTo(cx - 7, cy - 6); ctx.lineTo(cx + 7, cy - 6); ctx.lineTo(cx + 14, cy + 20); ctx.closePath(); ctx.fill();
      var flick = Math.sin(time / 140) * 2;
      var fg = ctx.createRadialGradient(cx, cy - 16, 2, cx, cy - 16, 20);
      fg.addColorStop(0, 'rgba(254,240,138,0.95)');
      fg.addColorStop(0.45, 'rgba(249,115,22,0.85)');
      fg.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(cx, cy - 16, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffedd5';
      ctx.beginPath(); ctx.moveTo(cx, cy - 30 + flick); ctx.quadraticCurveTo(cx + 8, cy - 14, cx, cy - 6);
      ctx.quadraticCurveTo(cx - 8, cy - 14, cx, cy - 30 + flick); ctx.fill();
    }
    ctx.restore();
  }

  function drawOverlays(ctx, state, time) {
    var board = window.TB.board;
    // Boss telegraph: purple X where the signature lands next turn.
    (state.telegraphs || []).forEach(function (t) {
      var x = t.x * TILE, y = t.y * TILE;
      ctx.fillStyle = 'rgba(168,85,247,0.30)';
      ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 14, y + 14); ctx.lineTo(x + TILE - 14, y + TILE - 14);
      ctx.moveTo(x + TILE - 14, y + 14); ctx.lineTo(x + 14, y + TILE - 14);
      ctx.stroke();
    });

    if (state.moveTiles) {
      Object.keys(state.moveTiles).forEach(function (k) {
        var t = state.moveTiles[k];
        var x = t.x * TILE, y = t.y * TILE;
        ctx.fillStyle = 'rgba(45,212,191,0.22)';
        roundRect(ctx, x + 3, y + 3, TILE - 6, TILE - 6, 9); ctx.fill();
        ctx.strokeStyle = 'rgba(94,234,212,0.9)'; ctx.lineWidth = 2;
        roundRect(ctx, x + 3, y + 3, TILE - 6, TILE - 6, 9); ctx.stroke();
        ctx.fillStyle = 'rgba(204,251,241,0.95)';
        ctx.beginPath(); ctx.arc(x + TILE / 2, y + TILE / 2, 4, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (state.attackTiles) {
      state.attackTiles.forEach(function (t) {
        var x = t.x * TILE, y = t.y * TILE;
        var occupied = state.units.some(function (u) { return u.hp > 0 && u.x === t.x && u.y === t.y && u.side !== state.activeSide; });
        ctx.fillStyle = occupied ? 'rgba(239,68,68,0.42)' : 'rgba(239,68,68,0.20)';
        roundRect(ctx, x + 3, y + 3, TILE - 6, TILE - 6, 9); ctx.fill();
        ctx.strokeStyle = occupied ? '#f87171' : 'rgba(248,113,113,0.55)';
        ctx.lineWidth = occupied ? 3 : 1.5;
        roundRect(ctx, x + 3, y + 3, TILE - 6, TILE - 6, 9); ctx.stroke();
        if (occupied) {
          ctx.strokeStyle = '#fecdd3'; ctx.lineWidth = 2.5;
          var cx = x + TILE / 2, cy = y + TILE / 2;
          ctx.beginPath(); ctx.arc(cx, cy, 24 + Math.sin(time / 220) * 2, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 20, cy); ctx.moveTo(cx + 20, cy); ctx.lineTo(cx + 30, cy);
          ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy - 20); ctx.moveTo(cx, cy + 20); ctx.lineTo(cx, cy + 30);
          ctx.stroke();
        }
      });
    }
    if (state.hover) {
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2.5;
      roundRect(ctx, state.hover.x * TILE + 2, state.hover.y * TILE + 2, TILE - 4, TILE - 4, 10); ctx.stroke();
    }
    // Chain-combo lines: allies beside the previewed target.
    if (state.previewTarget && state.selected) {
      var target = state.previewTarget;
      var tx = target.x * TILE + TILE / 2, ty = target.y * TILE + TILE / 2;
      var chain = 0;
      state.units.forEach(function (u) {
        if (u.hp > 0 && u.side === state.selected.side && u !== state.selected &&
            Math.abs(u.x - target.x) + Math.abs(u.y - target.y) === 1) {
          chain++;
          ctx.strokeStyle = 'rgba(251,191,36,0.95)'; ctx.lineWidth = 3.5;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(u.x * TILE + TILE / 2, u.y * TILE + TILE / 2);
          ctx.lineTo(tx, ty); ctx.stroke();
          ctx.setLineDash([]);
        }
      });
      if (chain > 0) {
        ctx.fillStyle = '#92400e';
        roundRect(ctx, tx - 44, ty - 86, 88, 24, 12); ctx.fill();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
        roundRect(ctx, tx - 44, ty - 86, 88, 24, 12); ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.font = '900 13px "Segoe UI", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('CHAIN ×' + chain + ' +' + chain * 25 + '%', tx, ty - 73);
      }
    }
    void board;
  }

  function drawUnit(ctx, state, unit, time) {
    var cx = unit.x * TILE + TILE / 2;
    var bob = Math.sin(time / 520 + unit.seedPhase) * 1.6;
    var cy = unit.y * TILE + TILE / 2 + bob;
    var hero = unit.side === 'hero';
    var main = hero ? '#14b8a6' : (unit.color || '#f43f5e');
    var dark = hero ? '#0f766e' : (unit.dark || '#881337');
    var scale = unit.boss ? 1.28 : 1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Shadow + team ring (grey when the unit has acted).
    ctx.fillStyle = 'rgba(4,18,32,0.4)';
    ctx.beginPath(); ctx.ellipse(0, 24, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = unit.acted ? 'rgba(148,163,184,0.8)' : (hero ? '#2dd4bf' : '#fb7185');
    ctx.lineWidth = unit === state.selected ? 4 : 2.5;
    ctx.beginPath(); ctx.ellipse(0, 23, 23, 8, 0, 0, Math.PI * 2); ctx.stroke();
    if (unit === state.selected) {
      ctx.strokeStyle = 'rgba(251,191,36,' + (0.65 + Math.sin(time / 200) * 0.35) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 23, 28, 10, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // Body: cloak trapezoid in team colour.
    var bg = ctx.createLinearGradient(0, -8, 0, 24);
    if (hero) { bg.addColorStop(0, main); bg.addColorStop(1, dark); }
    else { bg.addColorStop(0, dark); bg.addColorStop(1, '#1c0a18'); }
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-13, 22); ctx.quadraticCurveTo(-15, 2, -8, -6);
    ctx.lineTo(8, -6); ctx.quadraticCurveTo(15, 2, 13, 22);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(4,18,32,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    // Belt + chest emblem.
    ctx.fillStyle = hero ? 'rgba(251,191,36,0.95)' : main;
    ctx.fillRect(-10, 9, 20, 3.5);
    ctx.beginPath(); ctx.arc(0, 2, 4, 0, Math.PI * 2); ctx.fill();

    // Head.
    ctx.fillStyle = hero ? '#fcd9b8' : '#e7c8b0';
    ctx.beginPath(); ctx.arc(0, -14, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(4,18,32,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    // Eyes (angry for enemies).
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(-3.6, -14, 1.5, 0, Math.PI * 2); ctx.arc(3.6, -14, 1.5, 0, Math.PI * 2); ctx.fill();
    if (!hero) {
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(-1.5, -16); ctx.moveTo(6, -18); ctx.lineTo(1.5, -16); ctx.stroke();
    }

    drawRoleGear(ctx, unit, main, dark, hero, time);
    ctx.restore();

    // Name plate for bosses and heroes; HP bar for everyone.
    var barW = unit.boss ? 62 : 46;
    var bx = cx - barW / 2, by = unit.y * TILE + TILE - 13;
    ctx.fillStyle = 'rgba(4,18,32,0.78)';
    roundRect(ctx, bx - 2, by - 2, barW + 4, 9, 4); ctx.fill();
    var frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#4ade80' : (frac > 0.25 ? '#facc15' : '#ef4444');
    if (frac > 0) { roundRect(ctx, bx, by, barW * frac, 5, 2.5); ctx.fill(); }
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 9.5px "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(unit.hp + '/' + unit.maxHp, cx, by + 2.5);

    if (unit.boss || hero) {
      ctx.font = '900 ' + (unit.boss ? 12 : 10.5) + 'px "Segoe UI", sans-serif';
      var label = (unit.boss ? '👑 ' : '') + unit.name + (hero ? ' Lv' + unit.level : '');
      var w = ctx.measureText(label).width + 12;
      ctx.fillStyle = unit.boss ? 'rgba(76,5,25,0.92)' : 'rgba(4,47,46,0.88)';
      roundRect(ctx, cx - w / 2, unit.y * TILE + 2, w, 16, 8); ctx.fill();
      ctx.strokeStyle = unit.boss ? '#fb7185' : 'rgba(94,234,212,0.7)'; ctx.lineWidth = 1.2;
      roundRect(ctx, cx - w / 2, unit.y * TILE + 2, w, 16, 8); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, cx, unit.y * TILE + 10.5);
    }
    if (unit.burning) drawStatusPip(ctx, cx + 20, unit.y * TILE + 16, '🔥');
    if (unit.slowed) drawStatusPip(ctx, cx - 20, unit.y * TILE + 16, '❄');
  }

  function drawStatusPip(ctx, x, y, glyph) {
    ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(glyph, x, y);
  }

  // One silhouette per role — readable across the board, no two alike.
  function drawRoleGear(ctx, unit, main, dark, hero, time) {
    ctx.save();
    ctx.lineCap = 'round';
    if (unit.role === 'knight') {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(13, -8); ctx.lineTo(25, -5); ctx.lineTo(24, 10);
      ctx.quadraticCurveTo(19, 19, 13, 21); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.moveTo(16, -4); ctx.lineTo(22, -2.5); ctx.lineTo(21.5, 8); ctx.quadraticCurveTo(18.5, 14, 16, 15); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-14, 8); ctx.lineTo(-22, -14); ctx.stroke();
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(-17, 4, 7, 3);
      // Plume.
      ctx.fillStyle = hero ? '#fbbf24' : '#f43f5e';
      ctx.beginPath(); ctx.ellipse(0, -25, 4, 7, 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (unit.role === 'lancer') {
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-16, 20); ctx.lineTo(20, -26); ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.moveTo(20, -26); ctx.lineTo(27, -33); ctx.lineTo(24, -21); ctx.closePath(); ctx.fill();
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.moveTo(13, -18); ctx.lineTo(21, -20); ctx.lineTo(16, -9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(0, -19, 10, Math.PI, 0); ctx.fill();
    } else if (unit.role === 'archer') {
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(16, -2, 17, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(248,250,252,0.9)'; ctx.lineWidth = 1.4;
      var bx = 16 + Math.cos(1.25) * 17, by = -2 + Math.sin(1.25) * 17;
      var tx2 = 16 + Math.cos(-1.25) * 17, ty2 = -2 + Math.sin(-1.25) * 17;
      ctx.beginPath(); ctx.moveTo(tx2, ty2); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = '#d6a35c'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(30, -2); ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.moveTo(30, -2); ctx.lineTo(24, -5); ctx.lineTo(24, 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#166534';
      ctx.beginPath(); ctx.arc(0, -18, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath(); ctx.ellipse(7, -26, 3, 6, 0.7, 0, Math.PI * 2); ctx.fill();
    } else if (unit.role === 'mage') {
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(-13, -19); ctx.lineTo(2, -40); ctx.lineTo(13, -19); ctx.closePath(); ctx.fill();
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.ellipse(0, -19, 15, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.arc(2, -38, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(17, 20); ctx.lineTo(20, -18); ctx.stroke();
      var glow = 6 + Math.sin(time / 240 + unit.seedPhase) * 1.6;
      var og = ctx.createRadialGradient(20, -22, 1, 20, -22, glow + 6);
      og.addColorStop(0, 'rgba(254,240,138,1)');
      og.addColorStop(1, 'rgba(250,204,21,0)');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(20, -22, glow + 6, 0, Math.PI * 2); ctx.fill();
    } else if (unit.role === 'cleric') {
      ctx.strokeStyle = 'rgba(253,224,71,0.95)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, -27, 10, 3.6, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(18, -16); ctx.lineTo(18, 2); ctx.moveTo(11, -9); ctx.lineTo(25, -9); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.arc(0, -19, 10.5, Math.PI, 0); ctx.fill();
    } else if (unit.role === 'rogue') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(0, -15, 12, Math.PI * 0.85, Math.PI * 2.15);
      ctx.quadraticCurveTo(10, -4, 6, -6); ctx.lineTo(-6, -6); ctx.quadraticCurveTo(-10, -4, -12, -15);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-13, 6); ctx.lineTo(-24, -6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(13, 6); ctx.lineTo(24, -6); ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(-13, 7, 2.6, 0, Math.PI * 2); ctx.arc(13, 7, 2.6, 0, Math.PI * 2); ctx.fill();
    } else if (unit.role === 'rider') {
      // A crest of wave he rides, fin and spray.
      ctx.fillStyle = 'rgba(14,165,233,0.9)';
      ctx.beginPath();
      ctx.moveTo(-24, 22); ctx.quadraticCurveTo(-18, 2, -2, 6);
      ctx.quadraticCurveTo(12, -4, 22, 8); ctx.quadraticCurveTo(26, 16, 22, 22);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(224,242,254,0.95)';
      ctx.beginPath(); ctx.ellipse(18, 4, 8, 4.5, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.moveTo(-6, -22); ctx.quadraticCurveTo(4, -32, 12, -24); ctx.quadraticCurveTo(2, -20, -6, -22); ctx.fill();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(14, 8); ctx.lineTo(26, -12); ctx.stroke();
    } else if (unit.role === 'cannoneer') {
      ctx.fillStyle = '#334155';
      roundRect(ctx, 8, -4, 24, 11, 5); ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.ellipse(32, 1.5, 4.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.beginPath(); ctx.arc(12, 12, 6, 0, Math.PI * 2); ctx.arc(26, 12, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(12, 12, 2, 0, Math.PI * 2); ctx.arc(26, 12, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(-15, 16, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-15, 10); ctx.quadraticCurveTo(-11, 4, -14, 1); ctx.stroke();
      ctx.fillStyle = dark;
      ctx.fillRect(-11, -26, 22, 6);
      ctx.fillRect(-8, -32, 16, 7);
    }
    ctx.restore();
  }

  function drawFx(ctx, state, time) {
    (state.fx || []).forEach(function (fx) {
      var age = (time - fx.born) / 1100;
      if (age > 1) return;
      var x = fx.x * TILE + TILE / 2, y = fx.y * TILE + 18 - age * 34;
      ctx.save();
      ctx.globalAlpha = 1 - age * age;
      ctx.font = '900 ' + (fx.big ? 24 : 17) + 'px "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(4,18,32,0.85)';
      ctx.strokeText(fx.text, x, y);
      ctx.fillStyle = fx.color || '#f8fafc';
      ctx.fillText(fx.text, x, y);
      ctx.restore();
    });
  }

  function drawWaterlineBanner(ctx, state) {
    // Left-edge gauge: which elevation the sea has reached.
    ctx.save();
    ctx.fillStyle = 'rgba(4,25,44,0.82)';
    roundRect(ctx, 6, 6, 118, 30, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(56,189,248,0.8)'; ctx.lineWidth = 1.5;
    roundRect(ctx, 6, 6, 118, 30, 9); ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.font = '900 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🌊 WATERLINE ' + state.waterline, 65, 21.5);
    ctx.restore();
  }

  function draw(ctx, state, time) {
    var board = window.TB.board;
    ctx.clearRect(0, 0, board.W * TILE, board.H * TILE);
    state.map.tiles.forEach(function (tile) { drawTile(ctx, state, tile, time); });
    drawOverlays(ctx, state, time);
    var units = state.units.filter(function (u) { return u.hp > 0; })
      .sort(function (a, b) { return a.y - b.y; });
    units.forEach(function (u) { drawUnit(ctx, state, u, time); });
    drawFx(ctx, state, time);
    drawWaterlineBanner(ctx, state);
    // Vignette.
    var vg = ctx.createRadialGradient(432, 324, 340, 432, 324, 640);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(2,10,22,0.34)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, board.W * TILE, board.H * TILE);
  }

  window.TB = window.TB || {};
  window.TB.render = { draw: draw, TILE: TILE, roundRect: roundRect };
})();
