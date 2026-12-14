// Lanternfall Abyss — renderer. Canvas 1280x720, everything procedural:
// gradient abyss, moonlit boat, glowing lantern lure, hand-shaped fish.
'use strict';
const W = 1280, H = 720, SURFACE = 118;
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function drawFishShape(c, x, y, len, hue, flip, glowHex, t, big) {
  const h = len * 0.34, wag = Math.sin(t * 6 + x * 0.01) * len * 0.05;
  c.save(); c.translate(x, y); c.scale(flip ? -1 : 1, 1);
  const grad = c.createLinearGradient(-len / 2, 0, len / 2, 0);
  grad.addColorStop(0, '#04182b'); grad.addColorStop(0.72, hue); grad.addColorStop(1, hue);
  c.globalAlpha = big ? 0.82 : 0.95;
  c.fillStyle = grad;
  c.beginPath(); // body
  c.moveTo(len / 2, 0);
  c.quadraticCurveTo(len * 0.1, -h, -len * 0.32, -h * 0.35);
  c.quadraticCurveTo(-len * 0.1, 0, -len * 0.32, h * 0.35);
  c.quadraticCurveTo(len * 0.1, h, len / 2, 0);
  c.fill();
  c.beginPath(); // tail
  c.moveTo(-len * 0.3, 0);
  c.quadraticCurveTo(-len * 0.5, -h * 0.8 + wag, -len * 0.56, -h * 0.62 + wag);
  c.quadraticCurveTo(-len * 0.46, 0, -len * 0.56, h * 0.62 + wag);
  c.quadraticCurveTo(-len * 0.5, h * 0.8 + wag, -len * 0.3, 0);
  c.fill(); c.globalAlpha = 1;
  c.beginPath(); // dorsal fin
  c.moveTo(-len * 0.05, -h * 0.72);
  c.quadraticCurveTo(len * 0.08, -h * 1.45, len * 0.24, -h * 0.6);
  c.quadraticCurveTo(len * 0.05, -h * 0.45, -len * 0.05, -h * 0.72);
  c.fill();
  // glowing lantern spots along the flank
  c.fillStyle = glowHex;
  for (let i = 0; i < (big ? 9 : 5); i++) {
    const sx = len * 0.34 - i * len * 0.085;
    const sy = Math.sin(i * 1.7) * h * 0.28;
    c.beginPath(); c.arc(sx, sy, big ? 5 : 3, 0, 7); c.fill();
  }
  c.fillStyle = '#fff'; c.beginPath(); c.arc(len * 0.36, -h * 0.18, big ? 7 : 4, 0, 7); c.fill();
  c.fillStyle = '#04101f'; c.beginPath(); c.arc(len * 0.38, -h * 0.18, big ? 3.5 : 2, 0, 7); c.fill();
  if (big) { // leviathan teeth
    c.fillStyle = '#eaf6ff';
    for (let i = 0; i < 7; i++) {
      const tx = len * 0.5 - i * len * 0.035;
      c.beginPath(); c.moveTo(tx, h * 0.12); c.lineTo(tx - 6, h * 0.12); c.lineTo(tx - 3, h * 0.34); c.fill();
    }
  }
  c.restore();
}

function drawBoat(c, x, t, tilt) {
  const bob = Math.sin(t * 1.6) * 4;
  c.save(); c.translate(x, SURFACE - 6 + bob); c.rotate(tilt || 0);
  c.fillStyle = '#3a2417';
  c.beginPath(); c.moveTo(-95, 0); c.lineTo(105, 0); c.lineTo(72, 34); c.lineTo(-62, 34); c.closePath(); c.fill();
  c.fillStyle = '#5a3a22'; c.fillRect(-95, -8, 200, 10);
  c.strokeStyle = '#2a1a0e'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(18, -6); c.lineTo(18, -92); c.stroke(); // mast
  c.fillStyle = '#f3e5c8'; // sail
  c.beginPath(); c.moveTo(22, -90); c.quadraticCurveTo(78, -55, 24, -14); c.closePath(); c.fill();
  // fisher silhouette with rod
  c.fillStyle = '#101c2c';
  c.beginPath(); c.arc(-38, -44, 11, 0, 7); c.fill();
  c.fillRect(-48, -36, 20, 34);
  c.strokeStyle = '#101c2c'; c.lineWidth = 6;
  c.beginPath(); c.moveTo(-34, -28); c.lineTo(-6, -18); c.stroke();
  c.strokeStyle = '#7a5a34'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(-6, -18); c.quadraticCurveTo(70, -70, 128, -58); c.stroke();
  // stern lantern
  const g = c.createRadialGradient(-84, -34, 2, -84, -34, 46);
  g.addColorStop(0, 'rgba(255,190,90,0.85)'); g.addColorStop(1, 'rgba(255,190,90,0)');
  c.fillStyle = g; c.beginPath(); c.arc(-84, -34, 46, 0, 7); c.fill();
  c.fillStyle = '#ffbe5a'; c.fillRect(-89, -42, 10, 15);
  c.restore();
  return { rodTipX: x + 128, rodTipY: SURFACE - 64 + bob };
}

function panel(c, x, y, w, h, title) {
  c.fillStyle = 'rgba(4,18,34,0.88)';
  c.strokeStyle = 'rgba(120,200,255,0.55)'; c.lineWidth = 2;
  c.beginPath(); c.roundRect(x, y, w, h, 12); c.fill(); c.stroke();
  c.fillStyle = '#bfe6ff'; c.font = 'bold 19px Georgia'; c.textAlign = 'left';
  c.fillText(title, x + 16, y + 30);
}

function render(S) {
  const c = S.ctx, t = S.time, lure = LURES[S.lure];
  // abyss gradient deepens with depth
  const dk = clamp(S.depth / 120, 0, 1);
  const sky = c.createLinearGradient(0, 0, 0, SURFACE);
  sky.addColorStop(0, '#0a1a3a'); sky.addColorStop(1, '#274a72');
  c.fillStyle = sky; c.fillRect(0, 0, W, SURFACE);
  c.fillStyle = '#f6ecd2'; c.beginPath(); c.arc(1140, 52, 30, 0, 7); c.fill(); // moon
  c.fillStyle = 'rgba(246,236,210,0.18)'; c.beginPath(); c.arc(1140, 52, 52, 0, 7); c.fill();
  for (let i = 0; i < 70; i++) { // stars, deterministic
    const sx = (i * 173) % W, sy = (i * 61) % 100;
    c.fillStyle = 'rgba(255,255,255,' + (0.35 + 0.4 * Math.abs(Math.sin(t + i))) + ')';
    c.fillRect(sx, sy, 2, 2);
  }
  const sea = c.createLinearGradient(0, SURFACE, 0, H);
  sea.addColorStop(0, '#16648c'); sea.addColorStop(0.35, '#0a3a5e');
  sea.addColorStop(0.75, '#041e38'); sea.addColorStop(1, dk > 0.6 ? '#010409' : '#02101f');
  c.fillStyle = sea; c.fillRect(0, SURFACE, W, H - SURFACE);
  // moonlight god-rays
  c.fillStyle = 'rgba(180,225,255,0.06)';
  for (let i = 0; i < 5; i++) {
    const rx = 180 + i * 230 + Math.sin(t * 0.4 + i) * 18;
    c.beginPath(); c.moveTo(rx, SURFACE); c.lineTo(rx + 60, SURFACE);
    c.lineTo(rx + 190, H); c.lineTo(rx + 60, H); c.closePath(); c.fill();
  }
  // kelp + coral silhouettes
  for (let i = 0; i < 14; i++) {
    const kx = 30 + i * 92, sway = Math.sin(t * 1.1 + i * 2) * 12, kh = 120 + (i * 47) % 150;
    c.strokeStyle = 'rgba(10,70,60,0.8)'; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(kx, H);
    c.quadraticCurveTo(kx + sway, H - kh * 0.6, kx + sway * 1.6, H - kh); c.stroke();
  }
  c.fillStyle = 'rgba(255,111,165,0.5)';
  for (let i = 0; i < 22; i++) { const cx = (i * 131) % W; c.beginPath(); c.arc(cx, H - 8 - (i * 29) % 26, 7 + (i % 4) * 3, 0, 7); c.fill(); }
  // plankton sparkles
  for (let i = 0; i < 90; i++) {
    const px = (i * 197 + t * 12) % W, py = SURFACE + 20 + ((i * 89) % (H - SURFACE - 40));
    c.fillStyle = 'rgba(160,230,255,' + (0.15 + 0.35 * Math.abs(Math.sin(t * 2 + i))) + ')';
    c.fillRect(px, py, 2.5, 2.5);
  }
  // ambient fish
  for (const f of S.ambient) {
    const sp = SPECIES[f.sp], fl = LURES[sp[1]];
    drawFishShape(c, f.x, f.y, 34 + sp[3] * 13, fl.hex, f.vx < 0, fl.hex, t + f.phase, false);
  }
  // boat + line + lantern lure
  const tip = drawBoat(c, S.boatX, t, S.boatTilt);
  if (S.state !== 'idle') {
    c.strokeStyle = 'rgba(240,250,255,0.9)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(tip.rodTipX, tip.rodTipY);
    const sag = S.state === 'hooked' ? 0 : 26;
    c.quadraticCurveTo((tip.rodTipX + S.lureX) / 2, (tip.rodTipY + S.lureY) / 2 + sag, S.lureX, S.lureY);
    c.stroke();
    // lantern glow — the twist, impossible to miss
    const R = 150 + Math.sin(t * 3) * 14;
    const g = c.createRadialGradient(S.lureX, S.lureY, 4, S.lureX, S.lureY, R);
    g.addColorStop(0, lure.glow + '0.75)'); g.addColorStop(0.4, lure.glow + '0.28)'); g.addColorStop(1, lure.glow + '0)');
    c.fillStyle = g; c.beginPath(); c.arc(S.lureX, S.lureY, R, 0, 7); c.fill();
    c.fillStyle = '#2a1a0e'; c.fillRect(S.lureX - 9, S.lureY - 14, 18, 5);
    c.fillStyle = lure.hex; c.beginPath(); c.arc(S.lureX, S.lureY, 11, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(S.lureX, S.lureY, 5, 0, 7); c.fill();
    c.fillStyle = lure.hex; c.font = 'bold 15px Georgia'; c.textAlign = 'center';
    c.fillText(lure.name.toUpperCase() + ' LANTERN', S.lureX, S.lureY + 36);
  }
  // hooked fish on the line
  if (S.hooked) {
    const sp = SPECIES[S.hooked.sp], fl = LURES[sp[1]];
    const big = S.hooked.boss || sp[3] >= 5;
    const len = S.hooked.boss ? 430 : 90 + sp[3] * 42;
    const hx = S.lureX + len * 0.32, hy = S.lureY + Math.sin(t * 7) * 8;
    drawFishShape(c, hx, hy, len, fl.hex, true, fl.hex, t, big);
    c.fillStyle = '#fff'; c.font = 'bold 21px Georgia'; c.textAlign = 'center';
    c.fillText((S.hooked.boss ? '⚠ ' + BOSSES[S.hooked.bossIdx] + ' ⚠' : sp[0]) +
      '  ·  ' + S.hooked.kg.toFixed(1) + ' kg', hx, hy - len * 0.24 - 14);
  }
  drawHud(S, lure);
  if (S.view === 'log') drawLog(S);
  if (S.view === 'shop') drawShop(S);
  if (S.view === 'map') drawMap(S);
  if (S.banner) {
    c.fillStyle = 'rgba(60,4,10,0.82)'; c.fillRect(150, 132, 800, 52);
    c.strokeStyle = '#ff5566'; c.lineWidth = 2; c.strokeRect(150, 132, 800, 52);
    c.fillStyle = '#ffd7dc'; c.font = 'bold 24px Georgia'; c.textAlign = 'center';
    c.fillText(S.banner, 550, 166);
  }
  if (S.catchCard) drawCatchCard(S);
}

function drawHud(S, lure) {
  const c = S.ctx;
  c.fillStyle = 'rgba(3,14,28,0.9)'; c.fillRect(0, 0, W, 46);
  c.fillStyle = '#ffe9b0'; c.font = 'bold 23px Georgia'; c.textAlign = 'left';
  c.fillText('🏮 LANTERNFALL ABYSS', 16, 31);
  c.font = 'bold 18px Georgia'; c.fillStyle = '#bfe6ff';
  c.fillText('Depth ' + S.depth + ' / 120 · ' + ZONES[Math.min(11, (S.depth - 1) / 10 | 0)], 330, 30);
  c.fillStyle = '#ffd75e'; c.fillText('🪙 ' + S.coins, 820, 30);
  c.fillStyle = '#9fe8b0'; c.fillText('🎣 Caught ' + S.caught, 940, 30);
  c.fillStyle = '#ffb0c8'; c.fillText('★ Score ' + S.score, 1090, 30);
  // catch log panel — always visible: what the day was worth
  panel(c, 1012, 58, 252, 252, '📖 Catch Log · ' + S.caught + ' fish');
  c.font = '15px Georgia';
  S.log.slice(-7).forEach((e, i) => {
    c.fillStyle = LURES[e.lure].hex;
    c.fillText('● ' + e.name, 1028, 100 + i * 27);
    c.fillStyle = '#d8ecff'; c.textAlign = 'right';
    c.fillText(e.kg.toFixed(1) + 'kg +' + e.coins, 1248, 100 + i * 27);
    c.textAlign = 'left';
  });
  c.fillStyle = '#8fc7e8'; c.font = '15px Georgia';
  c.fillText('Species ' + S.speciesSeen.size + ' / 64 · Medals ' + S.medals + ' / 40', 1028, 298);
  // lure colour wheel — the twist control
  panel(c, 16, 540, 252, 164, 'Lure-light colour [1–4]');
  LURES.forEach((l, i) => {
    const x = 52 + i * 58, y = 622;
    const g = c.createRadialGradient(x, y, 2, x, y, 30);
    g.addColorStop(0, l.glow + '0.9)'); g.addColorStop(1, l.glow + '0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, 30, 0, 7); c.fill();
    c.fillStyle = l.hex; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill();
    if (i === S.lure) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 19, 0, 7); c.stroke(); }
    c.fillStyle = '#d8ecff'; c.font = '13px Georgia'; c.textAlign = 'center';
    c.fillText(l.name, x, y + 34); c.textAlign = 'left';
  });
  c.fillStyle = '#ffd7dc'; c.font = 'italic 14px Georgia';
  c.fillText('Light draws fish — and wakes leviathans.', 30, 692);
  // tension meter
  if (S.state === 'hooked') {
    panel(c, 430, 636, 420, 68, 'Line tension — SPACE in the green!');
    c.fillStyle = '#12314a'; c.fillRect(448, 672, 384, 16);
    c.fillStyle = '#37d67a'; c.fillRect(448 + 384 * 0.45, 672, 384 * 0.35, 16);
    c.fillStyle = S.tension > 0.85 ? '#ff4455' : '#ffd75e';
    c.fillRect(448, 672, 384 * clamp(S.tension, 0, 1), 16);
  } else {
    c.fillStyle = 'rgba(3,14,28,0.85)'; c.beginPath(); c.roundRect(390, 656, 500, 44, 10); c.fill();
    c.fillStyle = '#ffe9b0'; c.font = 'bold 19px Georgia'; c.textAlign = 'center';
    c.fillText(S.message, W / 2, 685); c.textAlign = 'left';
  }
}

function drawLog(S) {
  const c = S.ctx;
  panel(c, 290, 90, 700, 540, '📖 The Day\'s Log — ' + S.caught + ' caught · 🪙 ' + S.coins + ' earned');
  c.font = '17px Georgia';
  S.log.slice(-16).forEach((e, i) => {
    const col = i % 2, row = (i / 2) | 0, x = 320 + col * 345, y = 140 + row * 34;
    c.fillStyle = LURES[e.lure].hex; c.fillText('● ' + e.name, x, y);
    c.fillStyle = '#d8ecff'; c.fillText(e.kg.toFixed(1) + ' kg · +' + e.coins + ' 🪙', x + 190, y);
  });
  c.fillStyle = '#8fc7e8'; c.font = '16px Georgia';
  c.fillText('Species discovered ' + S.speciesSeen.size + ' / 64 · Bosses felled ' + S.bossesFelled +
    ' / 9 · Medals ' + S.medals + ' / 40 · Modes: ' + MODES.join(' · '), 320, 600);
}
function drawShop(S) {
  const c = S.ctx;
  panel(c, 290, 90, 700, 540, '🛒 Lantern Shop — 🪙 ' + S.coins + ' to spend');
  SHOP.forEach((it, i) => {
    const y = 150 + i * 72;
    c.fillStyle = S.owned[i] ? '#9fe8b0' : '#ffe9b0'; c.font = 'bold 21px Georgia';
    c.fillText((S.owned[i] ? '✓ ' : (i + 1) + '. ') + it.name, 330, y);
    c.fillStyle = '#bfe6ff'; c.font = '17px Georgia';
    c.fillText(it.desc, 330, y + 26);
    c.fillStyle = '#ffd75e'; c.textAlign = 'right';
    c.fillText(S.owned[i] ? 'OWNED' : it.cost + ' 🪙', 950, y); c.textAlign = 'left';
  });
}
function drawMap(S) {
  const c = S.ctx;
  panel(c, 240, 70, 800, 580, '🗺 120 Depths — 12 zones · 64 species · 9 leviathan bosses');
  ZONES.forEach((z, i) => {
    const y = 118 + i * 42, d0 = i * 10 + 1;
    const here = S.depth >= d0 && S.depth < d0 + 10;
    c.fillStyle = here ? '#ffe9b0' : (S.depth >= d0 + 10 ? '#9fe8b0' : '#5f87a8');
    c.font = (here ? 'bold ' : '') + '19px Georgia';
    c.fillText((here ? '▶ ' : '   ') + 'Depths ' + d0 + '–' + (d0 + 9) + '   ' + z +
      (i % 3 === 2 ? '   ⚠ ' + BOSSES[Math.min(8, i / 3 * 2 + 1 | 0)] : ''), 290, y);
    c.fillStyle = '#12314a'; c.fillRect(760, y - 14, 230, 12);
    c.fillStyle = '#37e6ff';
    c.fillRect(760, y - 14, 230 * clamp((S.depth - d0 + 1) / 10, 0, 1), 12);
  });
}
function drawCatchCard(S) {
  const c = S.ctx, e = S.catchCard;
  panel(c, 440, 210, 400, 250, e.boss ? '⚠ LEVIATHAN FELLED ⚠' : '🎣 Caught!');
  const fl = LURES[e.lure];
  drawFishShape(c, 640, 320, e.boss ? 300 : 200, fl.hex, false, fl.hex, S.time, e.boss);
  c.fillStyle = '#fff'; c.font = 'bold 24px Georgia'; c.textAlign = 'center';
  c.fillText(e.name, 640, 408);
  c.fillStyle = '#ffd75e'; c.font = '19px Georgia';
  c.fillText(e.kg.toFixed(1) + ' kg · +' + e.coins + ' 🪙 · catch #' + S.caught, 640, 438);
  c.textAlign = 'left';
}
