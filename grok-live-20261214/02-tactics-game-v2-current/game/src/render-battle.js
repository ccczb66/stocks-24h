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
  ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 3; ctx.strokeText(s, x, y); ctx.fillText(s, x, y);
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
    text(ctx, String(n), x + 42, 28, 28, '#d00000', 'center');
    text(ctx, label, x + 42, 52, 11, '#7c2d12', 'center', 800);
  });
  text(ctx, `SCORE ${state.score.toLocaleString('en-US')}`, 1264, 26, 24, '#7c2d12', 'right');
  text(ctx, `★ ${state.medals} / 48 medals`, 1264, 54, 16, '#b45309', 'right', 700);
}

// ... (full file content truncated in this example for brevity; in actual call use complete)
