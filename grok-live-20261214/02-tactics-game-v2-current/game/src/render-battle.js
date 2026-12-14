// render-battle.js — draws the battle: a bright chunky grid that fills most
// of the screen, big distinct units, cyan move range + red attack range, the
// blazing Sunwall with its striped forecast column, turn order, and a damage
// preview. Readable at a glance, shrunk: board first, panel second.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, TERRAIN, attackTiles, key, tileCenter } from './board.js';
import { damagePreview } from './combat.js';

export const BUTTONS = {
  ability: { x: 916, y: 600, w: 164, h: 52, label: 'ABILITY  [A]' },
  endTurn: { x: 1092, y: 600, w: 172, h: 52, label: 'END TURN  [Enter]' },
};

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function text(ctx, s, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function drawSunLogo(ctx, cx, cy, r) {
  ctx.save();
  ctx.strokeStyle = '#ff8500';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4));
    ctx.lineTo(cx + Math.cos(a) * (r + 13), cy + Math.sin(a) * (r + 13));
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(cx - 6, cy - 6, 4, cx, cy, r);
  g.addColorStop(0, '#ffe66d'); g.addColorStop(1, '#ff8500');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawTopBar(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 1280, 0);
  g.addColorStop(0, '#fff7e0'); g.addColorStop(0.55, '#ffe9c9'); g.addColorStop(1, '#ffd9ec');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 72);
  drawSunLogo(ctx, 42, 36, 19);
  text(ctx, 'SOLARFALL BANNER', 76, 27, 31, '#7c2d12');
  text(ctx, 'A wall of sunlight eats the map every turn!', 78, 55, 16, '#9a3412', 'left', 700);
  const chips = [[144, 'MISSIONS'], [72, 'ENEMY TYPES'], [12, 'BOSSES'], [6, 'MODES'], [48, 'MEDALS']];
  chips.forEach(([n, label], i) => {
    const x = 612 + i * 92;
    ctx.fillStyle = '#ffffff';
    rr(ctx, x, 10, 84, 52, 12); ctx.fill();
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, String(n), x + 42, 29, 24, '#e85d04', 'center');
    text(ctx, label, x + 42, 51, 10, '#7c2d12', 'center', 800);
  });
  text(ctx, `SCORE ${state.score.toLocaleString('en-US')}`, 1264, 27, 21, '#7c2d12', 'right');
  text(ctx, `★ ${state.medals} / 48 medals`, 1264, 53, 15, '#b45309', 'right', 700);
}

function drawTerrainIcon(ctx, kind, px, py, seed) {
  ctx.save();
  ctx.translate(px, py);
  if (kind === 'forest') {
    for (const [ox, oy, s] of [[-18, 8, 1], [14, 12, 0.85], [0, -12, 1.15]]) {
      ctx.fillStyle = '#7f4f24';
      ctx.fillRect(ox - 3, oy + 8 * s, 6, 12 * s);
      ctx.fillStyle = '#1b7a43';
      ctx.beginPath();
      ctx.moveTo(ox, oy - 26 * s); ctx.lineTo(ox - 15 * s, oy + 12 * s); ctx.lineTo(ox + 15 * s, oy + 12 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2fae5f';
      ctx.beginPath();
      ctx.moveTo(ox, oy - 26 * s); ctx.lineTo(ox - 15 * s, oy + 12 * s); ctx.lineTo(ox, oy + 12 * s);
      ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'hill') {
    ctx.fillStyle = '#d99a2b';
    ctx.beginPath(); ctx.moveTo(-30, 20); ctx.lineTo(0, -20); ctx.lineTo(30, 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(0, -20); ctx.lineTo(9, -8); ctx.lineTo(3, -4); ctx.lineTo(-3, -7); ctx.closePath(); ctx.fill();
  } else if (kind === 'crystal') {
    for (const [ox, h, c] of [[-14, 26, '#00bbf9'], [2, 38, '#48cae4'], [16, 22, '#90e0ef']]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(ox, -h); ctx.lineTo(ox + 9, 14); ctx.lineTo(ox - 9, 14);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.65)';
      ctx.beginPath(); ctx.moveTo(ox, -h); ctx.lineTo(ox + 4, 14); ctx.lineTo(ox - 2, 14); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'water') {
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const oy of [-14, 2, 18]) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const x = -30 + i * 15, y = oy + ((i + seed) % 2 ? -4 : 4);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (kind === 'rock') {
    ctx.fillStyle = '#8d8577';
    ctx.beginPath();
    ctx.moveTo(-26, 20); ctx.lineTo(-18, -12); ctx.lineTo(4, -24); ctx.lineTo(24, -6); ctx.lineTo(28, 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a89f8f';
    ctx.beginPath(); ctx.moveTo(-18, -12); ctx.lineTo(4, -24); ctx.lineTo(10, 20); ctx.lineTo(-12, 20); ctx.closePath(); ctx.fill();
  } else if (kind === 'sand') {
    ctx.fillStyle = 'rgba(217,154,43,.5)';
    for (const [ox, oy] of [[-20, -10], [8, 6], [22, -16], [-6, 20]]) {
      ctx.beginPath(); ctx.ellipse(ox, oy, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.strokeStyle = 'rgba(27,122,67,.45)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const ox of [-22, 0, 22]) {
      ctx.beginPath(); ctx.moveTo(ox, 16); ctx.quadraticCurveTo(ox + 4, 2, ox + 9, -4); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBoard(ctx, state) {
  // frame + sky glow behind board
  ctx.fillStyle = '#ffffff';
  rr(ctx, BOARD_X - 6, BOARD_Y - 6, COLS * TILE + 12, ROWS * TILE + 12, 18); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.stroke();

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const kind = state.board[y][x];
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    ctx.fillStyle = TERRAIN[kind].colors[(x + y) % 2];
    ctx.fillRect(px, py, TILE, TILE);
    drawTerrainIcon(ctx, kind, px + TILE / 2, py + TILE / 2, x + y);
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
  }

  // ---- THE SUNWALL: blazing columns + striped forecast column ----
  const wall = state.wall;
  for (let x = 0; x <= wall.blazing && x < COLS; x++) {
    const px = BOARD_X + x * TILE;
    const g = ctx.createLinearGradient(px, 0, px + TILE, 0);
    g.addColorStop(0, 'rgba(255,133,0,.92)');
    g.addColorStop(0.6, 'rgba(255,183,3,.88)');
    g.addColorStop(1, 'rgba(255,214,10,.75)');
    ctx.fillStyle = g;
    ctx.fillRect(px, BOARD_Y, TILE, ROWS * TILE);
    // flames
    ctx.fillStyle = 'rgba(255,240,180,.9)';
    for (let y = 0; y < ROWS; y++) {
      const fy = BOARD_Y + y * TILE + 58;
      for (const ox of [18, 44, 70]) {
        ctx.beginPath();
        ctx.moveTo(px + ox - 11, fy);
        ctx.quadraticCurveTo(px + ox, fy - 44, px + ox + 11, fy);
        ctx.quadraticCurveTo(px + ox, fy - 14, px + ox - 11, fy);
        ctx.fill();
      }
    }
  }
  if (wall.forecast < COLS) {
    const px = BOARD_X + wall.forecast * TILE;
    ctx.save();
    ctx.beginPath(); ctx.rect(px, BOARD_Y, TILE, ROWS * TILE); ctx.clip();
    ctx.fillStyle = 'rgba(255,133,0,.28)';
    ctx.fillRect(px, BOARD_Y, TILE, ROWS * TILE);
    ctx.strokeStyle = 'rgba(230,81,0,.95)';
    ctx.lineWidth = 13;
    for (let i = -ROWS; i < ROWS + 2; i++) {
      ctx.beginPath();
      ctx.moveTo(px - 20, BOARD_Y + i * TILE);
      ctx.lineTo(px + TILE + 20, BOARD_Y + i * TILE + TILE);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#e65100'; ctx.lineWidth = 4;
    ctx.strokeRect(px + 2, BOARD_Y + 2, TILE - 4, ROWS * TILE - 4);
    // forecast label, vertical, huge
    ctx.save();
    ctx.translate(px + TILE / 2, BOARD_Y + ROWS * TILE / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#ffffff';
    rr(ctx, -170, -19, 340, 38, 19); ctx.fill();
    ctx.strokeStyle = '#e65100'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, 'SUNWALL NEXT TURN >>', 0, 1, 21, '#c2410c', 'center');
    ctx.restore();
  }
  // giant sun riding the wall edge
  const sunX = BOARD_X + (wall.blazing + 1) * TILE;
  drawSunLogo(ctx, sunX, BOARD_Y + 44, 30);
  text(ctx, 'SUNWALL', BOARD_X + 8, BOARD_Y + 24, 17, '#ffffff');
  ctx.fillStyle = 'rgba(124,45,18,.85)';
  rr(ctx, BOARD_X + 6, BOARD_Y + ROWS * TILE - 40, 248, 32, 16); ctx.fill();
  text(ctx, 'Stripes = SOLAR CHARGE +4 DMG', BOARD_X + 130, BOARD_Y + ROWS * TILE - 23, 13, '#ffe66d', 'center');

  // burning tiles from Solar Flask
  for (const t of state.burning) {
    const { px, py } = tileCenter(t.x, t.y);
    ctx.fillStyle = 'rgba(230,57,70,.55)';
    ctx.beginPath(); ctx.ellipse(px, py + 14, 30, 13, 0, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'BURN', px, py, 13, '#ffffff', 'center');
  }

  // move range (cyan) + attack range (red corners)
  const sel = state.selected;
  if (sel && sel.hp > 0 && sel.side === 'hero' && !sel.acted && state.phase === 'hero') {
    for (const tile of state.moveTiles.values()) {
      const px = BOARD_X + tile.x * TILE, py = BOARD_Y + tile.y * TILE;
      ctx.fillStyle = 'rgba(0,187,249,.42)';
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0077b6'; ctx.lineWidth = 3; ctx.stroke();
    }
    for (const tile of attackTiles(sel)) {
      const px = BOARD_X + tile.x * TILE, py = BOARD_Y + tile.y * TILE;
      ctx.strokeStyle = 'rgba(230,57,70,.9)';
      ctx.lineWidth = 5; ctx.lineCap = 'round';
      const c = 18, inset = 6;
      for (const [cx, cy, dx, dy] of [[px + inset, py + inset, 1, 1], [px + TILE - inset, py + inset, -1, 1],
                                      [px + inset, py + TILE - inset, 1, -1], [px + TILE - inset, py + TILE - inset, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c);
        ctx.stroke();
      }
    }
    const { px, py } = tileCenter(sel.x, sel.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(px, py + 30, 36, 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#00bbf9'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(px, py + 30, 36, 13, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (state.cursor) {
    const px = BOARD_X + state.cursor.x * TILE, py = BOARD_Y + state.cursor.y * TILE;
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 4;
    ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
  }
}

// Big chibi unit: cloak/body in class colour, head, weapon silhouette.
// Heroes get a teal base ring + name pill; enemies a red ring (+horns/wings/
// crown by rank); the boss is drawn half again as large with a crown.
export function drawUnit(ctx, unit, px, py, scale = 1, minimal = false) {
  const s = scale * (unit.boss ? 1.35 : 1);
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(s, s);
  // base ring + shadow
  ctx.fillStyle = 'rgba(60,40,0,.25)';
  ctx.beginPath(); ctx.ellipse(0, 32, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? '#00a896' : '#d00000';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, 32, 30, 10, 0, 0, Math.PI * 2); ctx.stroke();
  if (unit.acted && unit.side === 'hero') ctx.globalAlpha = 0.55;
  if (unit.wings) {
    ctx.fillStyle = unit.trim;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 10, -6);
      ctx.quadraticCurveTo(dir * 42, -30, dir * 40, 4);
      ctx.quadraticCurveTo(dir * 24, -2, dir * 12, 10);
      ctx.closePath(); ctx.fill();
    }
  }
  // cloak / body
  const g = ctx.createLinearGradient(0, -18, 0, 34);
  g.addColorStop(0, unit.trim); g.addColorStop(0.35, unit.color); g.addColorStop(1, unit.color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-19, 32); ctx.quadraticCurveTo(-22, -8, -11, -16);
  ctx.lineTo(11, -16); ctx.quadraticCurveTo(22, -8, 19, 32);
  ctx.quadraticCurveTo(0, 25, -19, 32);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 2.5; ctx.stroke();
  // belt + emblem
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(-15, 8, 30, 6);
  ctx.fillStyle = unit.side === 'hero' ? '#ffe66d' : '#ffffff';
  ctx.beginPath(); ctx.arc(0, 2, 6, 0, Math.PI * 2); ctx.fill();
  // head
  ctx.fillStyle = unit.side === 'hero' ? '#ffd9b3' : '#e8d8c8';
  ctx.beginPath(); ctx.arc(0, -27, 14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2; ctx.stroke();
  // hair / hood arc
  ctx.fillStyle = unit.color;
  ctx.beginPath(); ctx.arc(0, -30, 14.5, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(14, -27); ctx.lineTo(-14, -27); ctx.closePath(); ctx.fill();
  // eyes
  ctx.fillStyle = '#26221f';
  ctx.beginPath(); ctx.arc(-5, -26, 2.2, 0, Math.PI * 2); ctx.arc(5, -26, 2.2, 0, Math.PI * 2); ctx.fill();
  if (unit.side === 'enemy') {
    ctx.strokeStyle = '#26221f'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-9, -33); ctx.lineTo(-2, -30); ctx.moveTo(9, -33); ctx.lineTo(2, -30); ctx.stroke();
  }
  if (unit.horns) {
    ctx.fillStyle = '#f1fa8c';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 11, -38); ctx.quadraticCurveTo(dir * 24, -46, dir * 22, -58);
      ctx.quadraticCurveTo(dir * 14, -50, dir * 7, -44);
      ctx.closePath(); ctx.fill();
    }
  }
  if (unit.crown) {
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.moveTo(-13, -40); ctx.lineTo(-13, -54); ctx.lineTo(-6, -45); ctx.lineTo(0, -57);
    ctx.lineTo(6, -45); ctx.lineTo(13, -54); ctx.lineTo(13, -40);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e85d04'; ctx.lineWidth = 2; ctx.stroke();
  }
  // weapon, distinct silhouette per class
  ctx.lineCap = 'round';
  const wx = 22;
  if (unit.weapon === 'sword') {
    ctx.strokeStyle = '#e9ecef'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(wx, 12); ctx.lineTo(wx + 14, -26); ctx.stroke();
    ctx.strokeStyle = '#7f4f24'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(wx - 4, 18); ctx.lineTo(wx + 2, 8); ctx.stroke();
  } else if (unit.weapon === 'bow') {
    ctx.strokeStyle = '#7f4f24'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(wx + 2, -6, 24, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    const bx = wx + 2 + Math.cos(1.25) * 24;
    ctx.beginPath(); ctx.moveTo(bx, -6 - Math.sin(1.25) * 24); ctx.lineTo(bx, -6 + Math.sin(1.25) * 24); ctx.stroke();
    ctx.strokeStyle = '#e85d04'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(wx - 8, -6); ctx.lineTo(wx + 22, -6); ctx.stroke();
  } else if (unit.weapon === 'staff') {
    ctx.strokeStyle = '#7f4f24'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(wx, 26); ctx.lineTo(wx + 6, -30); ctx.stroke();
    ctx.fillStyle = unit.trim;
    ctx.beginPath(); ctx.arc(wx + 7, -38, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = unit.color; ctx.lineWidth = 3; ctx.stroke();
  } else if (unit.weapon === 'lance' || unit.weapon === 'spear') {
    ctx.strokeStyle = '#7f4f24'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(wx - 6, 28); ctx.lineTo(wx + 16, -34); ctx.stroke();
    ctx.fillStyle = '#e9ecef';
    ctx.beginPath(); ctx.moveTo(wx + 16, -48); ctx.lineTo(wx + 24, -30); ctx.lineTo(wx + 9, -28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = unit.color;
    ctx.beginPath(); ctx.moveTo(wx + 13, -26); ctx.lineTo(wx + 30, -18); ctx.lineTo(wx + 12, -12); ctx.closePath(); ctx.fill();
  } else if (unit.weapon === 'axe') {
    ctx.strokeStyle = '#7f4f24'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(wx, 24); ctx.lineTo(wx + 10, -24); ctx.stroke();
    ctx.fillStyle = '#ced4da';
    ctx.beginPath(); ctx.moveTo(wx + 8, -30); ctx.quadraticCurveTo(wx + 34, -22, wx + 28, 2);
    ctx.quadraticCurveTo(wx + 16, -6, wx + 10, -8); ctx.closePath(); ctx.fill();
  } else if (unit.weapon === 'bomb') {
    ctx.fillStyle = '#343a40';
    ctx.beginPath(); ctx.arc(wx + 6, 2, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(wx + 10, -11); ctx.quadraticCurveTo(wx + 20, -22, wx + 26, -18); ctx.stroke();
    text(ctx, '✦', wx + 28, -20, 20, '#ff8500', 'center');
  } else if (unit.weapon === 'mace') {
    ctx.strokeStyle = '#7f4f24'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(wx, 24); ctx.lineTo(wx + 8, -16); ctx.stroke();
    ctx.fillStyle = '#adb5bd';
    ctx.beginPath(); ctx.arc(wx + 10, -26, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#52b788';
    ctx.beginPath(); ctx.arc(wx + 10, -26, 5, 0, Math.PI * 2); ctx.fill();
  } else { // claw
    ctx.strokeStyle = '#f1fa8c'; ctx.lineWidth = 4.5;
    for (const dy of [-12, -2, 8]) {
      ctx.beginPath(); ctx.moveTo(wx, dy); ctx.quadraticCurveTo(wx + 18, dy - 4, wx + 24, dy + 6); ctx.stroke();
    }
  }
  // shield for heroes (left side)
  if (unit.side === 'hero') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-30, -14); ctx.lineTo(-16, -14); ctx.lineTo(-16, 8);
    ctx.quadraticCurveTo(-23, 20, -30, 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = unit.color; ctx.lineWidth = 3.5; ctx.stroke();
    drawSunLogo(ctx, -23, -2, 5);
  }
  ctx.restore();

  if (minimal) return;
  // HP bar + number, name pill for heroes and boss
  const w = unit.boss ? 92 : 68;
  const bx = px - w / 2, by = py + (unit.boss ? 50 : 38) * scale;
  ctx.fillStyle = 'rgba(38,34,31,.85)';
  rr(ctx, bx - 2, by - 2, w + 4, 15, 7); ctx.fill();
  ctx.fillStyle = unit.side === 'hero' ? '#06d6a0' : '#ef476f';
  rr(ctx, bx, by, w * Math.max(0, unit.hp / unit.maxHp), 11, 5); ctx.fill();
  text(ctx, `${Math.max(0, unit.hp)}/${unit.maxHp}`, px, by + 5.5, 11, '#ffffff', 'center');
  if (unit.side === 'hero' || unit.boss) {
    const label = unit.boss ? `BOSS ${unit.name}` : unit.name;
    ctx.font = '800 14px "Trebuchet MS", sans-serif';
    const tw = ctx.measureText(label).width + 18;
    const ly = Math.max(BOARD_Y + 16, py - (unit.boss ? 96 : 62) * scale);
    ctx.fillStyle = unit.boss ? '#7c2d12' : 'rgba(255,255,255,.94)';
    rr(ctx, px - tw / 2, ly - 12, tw, 24, 12); ctx.fill();
    ctx.strokeStyle = unit.boss ? '#ffd60a' : unit.color; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, label, px, ly + 1, 14, unit.boss ? '#ffe66d' : '#7c2d12', 'center');
  }
  if (unit.charge > 0) text(ctx, '★', px + 34 * scale, py - 44 * scale, 24, '#ff8500', 'center');
}

function drawPanel(ctx, state) {
  const x = 912, w = 352;
  ctx.fillStyle = '#fffaf0';
  rr(ctx, x, 84, w, 612, 18); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.stroke();
  const m = state.mission;
  text(ctx, `MISSION ${m.n} / 144 · ${m.chapterName.toUpperCase()}`, x + 18, 108, 15, '#b45309');
  text(ctx, m.name, x + 18, 134, 24, '#7c2d12');
  text(ctx, `Objective: ${m.objective}`, x + 18, 160, 16, '#9a3412', 'left', 700);
  const foesLeft = state.units.filter((u) => u.hp > 0 && u.side === 'enemy').length;
  const heroesLeft = state.units.filter((u) => u.hp > 0 && u.side === 'hero').length;
  text(ctx, `Enemies ${foesLeft}/${state.foeTotal}`, x + 18, 186, 15, '#d00000');
  ctx.fillStyle = '#ffe5d9'; rr(ctx, x + 128, 178, 120, 14, 7); ctx.fill();
  ctx.fillStyle = '#ef476f'; rr(ctx, x + 128, 178, 120 * foesLeft / state.foeTotal, 14, 7); ctx.fill();
  text(ctx, `Heroes ${heroesLeft}/6`, x + w - 18, 186, 15, '#007f6e', 'right');

  // turn order
  text(ctx, 'TURN ORDER', x + 18, 216, 15, '#b45309');
  text(ctx, state.phase === 'hero' ? `YOUR PHASE · TURN ${state.turn}` : 'ENEMY PHASE', x + w - 18, 216, 15, '#e85d04', 'right');
  const order = [...state.units].filter((u) => u.hp > 0).sort((a, b) => b.speed - a.speed).slice(0, 8);
  order.forEach((u, i) => {
    const cx = x + 18 + i * 41;
    const active = state.selected === u;
    ctx.fillStyle = active ? '#ffe66d' : u.side === 'hero' ? '#e6fff6' : '#ffe5ec';
    rr(ctx, cx, 230, 37, 52, 10); ctx.fill();
    ctx.strokeStyle = active ? '#e85d04' : u.color; ctx.lineWidth = active ? 4 : 2.5; ctx.stroke();
    drawUnit(ctx, { ...u, boss: false, acted: false }, cx + 18, 254, 0.42, true);
    text(ctx, `spd ${u.speed}`, cx + 18, 275, 10, '#7c2d12', 'center');
  });

  // selected hero card
  const sel = state.selected;
  if (sel) {
    ctx.fillStyle = '#ffffff';
    rr(ctx, x + 14, 294, w - 28, 132, 14); ctx.fill();
    ctx.strokeStyle = sel.color; ctx.lineWidth = 3; ctx.stroke();
    drawUnit(ctx, { ...sel, boss: false }, x + 62, 362, 0.95, true);
    text(ctx, `${sel.name} · ${sel.className || ''}`, x + 112, 316, 20, '#7c2d12');
    text(ctx, `HP ${Math.max(0, sel.hp)}/${sel.maxHp}   ATK ${sel.atk}   DEF ${sel.def}`, x + 112, 342, 16, '#44403c', 'left', 700);
    text(ctx, `MOVE ${sel.move}   RANGE ${sel.range[0]}–${sel.range[1]}   SPD ${sel.speed}`, x + 112, 364, 16, '#44403c', 'left', 700);
    text(ctx, `★ ${sel.ability}${sel.charge ? ' · CHARGED +4' : ''}`, x + 112, 390, 15, '#e85d04', 'left', 800);
    const words = (sel.abilityText || '').split(' ');
    let line = '', ly2 = 404;
    for (const word of words) {
      if ((line + ' ' + word).length > 44) { text(ctx, line, x + 18, ly2, 12.5, '#78716c', 'left', 600); line = word; ly2 += 14; }
      else line = line ? line + ' ' + word : word;
    }
    if (line) text(ctx, line, x + 18, ly2, 12.5, '#78716c', 'left', 600);
  }

  // damage preview / hint card
  ctx.fillStyle = '#fff1e6';
  rr(ctx, x + 14, 432, w - 28, 96, 14); ctx.fill();
  ctx.strokeStyle = '#ff8500'; ctx.lineWidth = 2.5; ctx.stroke();
  const target = state.hoverTarget;
  if (sel && target && target.hp > 0) {
    const p = damagePreview(state, sel, target);
    text(ctx, `${sel.name} attacks ${target.name}`, x + 28, 454, 18, '#7c2d12');
    text(ctx, `${p.hit}% hit · ${p.damage} DMG · ${p.crit}% crit`, x + 28, 482, 21, '#d00000');
    const bits = [];
    if (p.chargeBonus) bits.push('Charge +4');
    if (p.chainBonus) bits.push(`Chain +${p.chainBonus}`);
    if (p.hillBonus) bits.push('High ground +2');
    if (p.terrainDef) bits.push(`Cover −${p.terrainDef}`);
    bits.push(p.kills ? 'LETHAL!' : `leaves ${p.leaves}`);
    if (p.counter) bits.push(`counter ${p.counter}`);
    text(ctx, bits.join(' · '), x + 28, 508, 13.5, '#9a3412', 'left', 700);
  } else {
    text(ctx, 'HOW TO PLAY', x + 28, 454, 17, '#7c2d12');
    text(ctx, 'Click a hero → cyan tiles move, red corners attack.', x + 28, 480, 14.5, '#57534e', 'left', 700);
    text(ctx, 'Tab next hero · A ability · Space wait · Enter end', x + 28, 504, 14.5, '#57534e', 'left', 700);
  }
  if (state.chain > 1) text(ctx, `CHAIN x${state.chain}`, x + w - 28, 454, 17, '#e85d04', 'right');

  // forecast strip
  ctx.fillStyle = '#e65100';
  rr(ctx, x + 14, 538, w - 28, 48, 14); ctx.fill();
  text(ctx, `SUNWALL advances in ${state.wall.turnsLeft} turn${state.wall.turnsLeft > 1 ? 's' : ''}!`, x + w / 2, 554, 18, '#ffffff', 'center');
  text(ctx, 'Striped column burns — heroes there gain Charge', x + w / 2, 576, 13, '#ffe66d', 'center', 700);

  for (const [id, b] of Object.entries(BUTTONS)) {
    ctx.fillStyle = id === 'endTurn' ? '#06d6a0' : '#ffd60a';
    rr(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
    ctx.strokeStyle = id === 'endTurn' ? '#007f6e' : '#e85d04'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 18, id === 'endTurn' ? '#ffffff' : '#7c2d12', 'center');
  }
  text(ctx, 'C campaign · X codex · R restart', x + w / 2, 676, 13, '#a8a29e', 'center', 600);
}

export function drawBattle(ctx, state) {
  const bg = ctx.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, '#caf0f8'); bg.addColorStop(0.5, '#fef9e7'); bg.addColorStop(1, '#ffe5d9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);
  drawTopBar(ctx, state);
  drawBoard(ctx, state);
  // units sorted by row so lower rows overlap upper ones
  const units = state.units.filter((u) => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const u of units) {
    const { px, py } = tileCenter(u.x, u.y);
    drawUnit(ctx, u, px, py + 4, 1);
  }
  // target ring + floating preview bubble
  const target = state.hoverTarget;
  if (target && target.hp > 0 && state.selected) {
    const { px, py } = tileCenter(target.x, target.y);
    ctx.strokeStyle = '#d00000'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(px, py + 34, 38, 14, 0, 0, Math.PI * 2); ctx.stroke();
    const p = damagePreview(state, state.selected, target);
    const label = `${p.damage} DMG · ${p.hit}%`;
    ctx.font = '800 17px "Trebuchet MS", sans-serif';
    const tw = ctx.measureText(label).width + 24;
    const bx = Math.min(880 - tw, Math.max(24, px - tw / 2));
    ctx.fillStyle = '#d00000';
    rr(ctx, bx, py - 134, tw, 34, 17); ctx.fill();
    text(ctx, label, bx + tw / 2, py - 116, 17, '#ffffff', 'center');
  }
  // floating combat text
  for (const f of state.floaters) {
    const { px, py } = tileCenter(f.unit.x, f.unit.y);
    ctx.globalAlpha = Math.max(0, 1 - f.age / 90);
    text(ctx, f.text, px, py - 78 - f.age * 0.55, 21, f.color, 'center');
    ctx.globalAlpha = 1;
  }
  drawPanel(ctx, state);
  if (state.banner) {
    ctx.fillStyle = 'rgba(124,45,18,.88)';
    rr(ctx, 240, 300, 560, 92, 24); ctx.fill();
    ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, state.banner, 520, 346, 40, '#ffe66d', 'center');
  }
}
