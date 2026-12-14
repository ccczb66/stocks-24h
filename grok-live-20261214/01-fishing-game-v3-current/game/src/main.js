// GRANDMA'S POND PANIC — The Fish Steal Your Hats!  (v4 improved)
// 120 Depths · 72 Species · 12 Hat Barons · 8 Modes · 60 Medals
// Improvements: localStorage persistence, functional modes & shop items,
// medal tracking, better reeling feedback, rod progression.

import { PONDS, TOTAL_DEPTHS, SPECIES, BOSSES, MODES, MEDALS, SHOP,
  speciesAtDepth, bossAtDepth } from './data.js';
import { W, H, drawPond, drawGranny, drawFish, drawHat, splash, flyingHat,
  pill, text, rr, ellipse, INK } from './art.js';
import { sfx } from './audio.js';

const cv = document.getElementById('game');
const c = cv.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = parseInt(params.get('seed') || '7', 10) || 7;
function rng() {
  seed |= 0; seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}

const SAVE_KEY = 'grandma-pond-panic-v4';
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return null;
}
function saveGame() {
  const data = {
    score: G.score, coins: G.coins, depth: G.depth, mode: G.mode,
    hats: G.hats, caught: G.caught, combo: G.combo, bestCombo: G.bestCombo,
    day: G.day, log: G.log.slice(0, 20), medalsWon: G.medalsWon,
    rod: G.rod, insurance: G.insurance, bait: G.bait, owned: G.owned
  };
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
}

const G = {
  scene: 'title', t: 0, score: 0, coins: 100, depth: 1, mode: 0,
  hats: 0, caught: 0, combo: 0, bestCombo: 0, day: 1,
  log: [], medalsWon: 0, rod: 1, insurance: 0, bait: 0, owned: [0],
  castPower: 0, bobber: null, biteAt: 0, fish: null, tension: 0.45,
  reel: 0, stealT: 0, banner: '', bannerT: 0, shopSel: 0, msg: '',
  rushTime: 0, modeActive: false
};
const saved = loadSave();
if (saved) Object.assign(G, saved);

const keys = {};
addEventListener('keydown', e => {
  if (e.repeat) return;
  keys[e.code] = true;
  press(e.code);
});
addEventListener('keyup', e => { keys[e.code] = false; });
cv.addEventListener('pointerdown', () => press('Space'));

function banner(s, secs = 2.2) { G.banner = s; G.bannerT = secs; }

function checkMedals() {
  const won = [];
  MEDALS.forEach((m, i) => {
    if (G.medalsWon > i) return;
    let ok = false;
    if (m.name.includes('First Cast') && G.caught >= m.need) ok = true;
    else if (m.name.includes('Hat Trick') && G.hats >= m.need) ok = true;
    else if (m.name.includes('Combo Keeper') && G.bestCombo >= m.need) ok = true;
    else if (m.name.includes('Baron') && G.log.some(l => l.hat.includes('Stack'))) ok = true;
    else if (m.name.includes('Deep') && G.depth >= m.need) ok = true;
    if (ok) {
      G.medalsWon = i + 1;
      won.push(m.name);
    }
  });
  if (won.length) {
    banner(`MEDAL: ${won[0]}!`, 2.5);
    sfx('fanfare');
  }
}

function press(code) {
  if (SHOT) return;
  if (code >= 'Digit1' && code <= 'Digit8') {
    G.mode = Number(code.slice(5)) - 1;
    G.modeActive = true;
    if (G.mode === 1) G.rushTime = 90;
    banner(`${MODES[G.mode].name.toUpperCase()}!`, 1.6);
    sfx('pop');
    return;
  }
  if (code === 'KeyM') { G.scene = G.scene === 'map' ? 'pond' : 'map'; sfx('pop'); return; }
  if (code === 'KeyS') { G.scene = G.scene === 'shop' ? 'pond' : 'shop'; sfx('pop'); return; }
  if (code === 'KeyL') { G.scene = G.scene === 'log' ? 'pond' : 'log'; sfx('pop'); return; }
  if (G.scene === 'title' && (code === 'Space' || code === 'Enter')) {
    G.scene = 'pond';
    banner('THE FISH STOLE YOUR HATS, MABEL!', 2.6);
    sfx('fanfare');
    return;
  }
  if (G.scene === 'shop') {
    if (code === 'ArrowDown') G.shopSel = (G.shopSel + 1) % SHOP.length;
    if (code === 'ArrowUp') G.shopSel = (G.shopSel + SHOP.length - 1) % SHOP.length;
    if (code === 'Enter') {
      const it = SHOP[G.shopSel];
      if (G.owned.includes(G.shopSel) && it.price > 0) {
        G.msg = 'Already owned!';
        sfx('nope');
        return;
      }
      if (G.coins >= it.price) {
        G.coins -= it.price;
        G.owned.push(G.shopSel);
        if (it.name.includes('Rod')) G.rod = Math.max(G.rod, G.shopSel);
        if (it.name.includes('Insurance')) G.insurance = 1;
        if (it.name.includes('Bait')) G.bait += 5;
        G.msg = `Bought ${it.name}!`;
        sfx('coin');
        saveGame();
      } else {
        G.msg = 'Not enough coins, love.';
        sfx('nope');
      }
    }
    return;
  }
  if (G.scene === 'map') {
    if (code === 'ArrowRight') G.depth = Math.min(TOTAL_DEPTHS, G.depth + 1);
    if (code === 'ArrowLeft') G.depth = Math.max(1, G.depth - 1);
    if (code === 'ArrowDown') G.depth = Math.min(TOTAL_DEPTHS, G.depth + 10);
    if (code === 'ArrowUp') G.depth = Math.max(1, G.depth - 10);
    return;
  }
  if (G.scene !== 'pond' || code !== 'Space') return;
  if (!G.bobber && !G.fish) {
    G.castPower = 0.5 + 0.5 * Math.sin(G.t * 3.4);
    let x = 470 + G.castPower * 560;
    if (G.mode === 4) x += (rng() - 0.5) * 200;
    G.bobber = { x, y: 470 + G.castPower * 90, dip: 0 };
    G.biteAt = G.t + 1.1 + rng() * 2.2 - (G.bait > 0 ? 0.4 : 0);
    if (G.bait > 0) G.bait--;
    sfx('cast');
  } else if (G.bobber && G.t >= G.biteAt - 0.35 && G.t <= G.biteAt + 0.8) {
    hookFish();
  } else if (G.bobber) {
    G.bobber = null;
    banner('TOO SOON! THE FISH GIGGLES.', 1.4);
    sfx('nope');
  }
}

function hookFish() {
  let boss = bossAtDepth(G.depth);
  if (G.mode === 2) boss = BOSSES[Math.floor(rng() * BOSSES.length)];
  const forceBoss = G.mode === 2 || (boss && rng() < 0.85);
  const sp = forceBoss ? { ...boss, id: 3 + (boss?.id || 0), size: 1.5 }
    : speciesAtDepth(G.depth, rng);
  const fightMul = G.mode === 3 ? 1.6 : 1;
  G.fish = {
    sp, boss: !!forceBoss, x: G.bobber.x, leap: 0,
    hp: (40 + sp.fight * 9) * fightMul,
    maxHp: (40 + sp.fight * 9) * fightMul
  };
  G.bobber = null; G.tension = 0.45; G.reel = 0;
  banner(forceBoss ? `${sp.name.toUpperCase()} HAS YOUR HATS!` : `A ${sp.name.toUpperCase()} IN A ${sp.hat?.toUpperCase() || 'HAT'}!`, 2);
  sfx('hook');
}

function landFish() {
  const sp = G.fish.sp;
  G.caught++; G.hats++; G.combo++; G.bestCombo = Math.max(G.bestCombo, G.combo);
  const gain = Math.floor(sp.coins * (1 + Math.floor(G.combo / 5)) * (G.mode === 7 ? 2 : 1));
  G.coins += gain; G.score += gain * 10 + (G.fish.boss ? 5000 : 0);
  G.log.unshift({ name: sp.name, hat: sp.hat || 'Stack of Hats', coins: gain, depth: G.depth });
  G.lastCatch = { sp, gain, boss: G.fish.boss };
  G.fish = null; G.scene = 'catch';
  banner('HAT RECOVERED!', 2);
  sfx('fanfare');
  checkMedals();
  saveGame();
}

function stealHat() {
  if (G.insurance > 0) {
    G.insurance--;
    banner('HAT INSURANCE SAVED YOU!', 2);
    sfx('coin');
    G.fish = null;
    return;
  }
  G.hats = Math.max(0, G.hats - 1); G.combo = 0; G.stealT = 1.6;
  banner('IT STOLE ANOTHER HAT!!', 2.2);
  sfx('steal');
  G.fish = null;
  if (G.mode === 6 && G.hats <= 0) {
    banner('DAY OVER — NO HATS LEFT!', 3);
    G.scene = 'title';
  }
  saveGame();
}

function update(dt) {
  G.t += dt;
  if (G.bannerT > 0) G.bannerT -= dt;
  if (G.stealT > 0) G.stealT -= dt;
  if (G.mode === 1 && G.rushTime > 0) {
    G.rushTime -= dt;
    if (G.rushTime <= 0) {
      banner('RUSH OVER!', 2);
      G.mode = 0;
    }
  }
  if (G.scene === 'catch' && (keys.Space || keys.Enter)) {
    G.scene = 'pond';
    keys.Space = false;
  }
  if (G.fish) {
    const f = G.fish;
    f.leap = Math.min(1, f.leap + dt * 1.4);
    const reeling = keys.Space;
    const rodBonus = 1 + (G.rod - 1) * 0.25;
    G.tension += (reeling ? 0.34 * rodBonus : -0.30) * dt
      + Math.sin(G.t * (2.1 + f.sp.fight * 0.22)) * 0.16 * dt;
    G.tension = Math.max(0, Math.min(1.15, G.tension));
    if (reeling && G.tension > 0.28 && G.tension < 0.85) {
      f.hp -= dt * (13 + G.rod * 4) * rodBonus;
      G.reel += dt;
      if (Math.random() < dt * 6) sfx('reel');
    }
    f.x += Math.sin(G.t * 1.7) * 46 * dt - (reeling ? 26 * dt : -8 * dt);
    if (G.tension >= 1.12) stealHat();
    else if (f.hp <= 0) landFish();
  }
}

function hud() {
  pill(c, 18, 14, 300, 58, '#ff4757');
  text(c, `SCORE ${G.score.toLocaleString()}`, 168, 44, 31);
  pill(c, 332, 14, 252, 58, '#ffa502');
  text(c, `DEPTH ${G.depth}/${TOTAL_DEPTHS}`, 458, 44, 29);
  pill(c, 598, 14, 238, 58, '#2ed573');
  text(c, `HATS ${G.hats}/72`, 717, 44, 31);
  pill(c, 850, 14, 196, 58, '#9b6bff');
  text(c, `COMBO x${G.combo}`, 948, 44, 29);
  pill(c, 1060, 14, 202, 58, '#1e90ff');
  text(c, `DAY ${G.day} · ${G.coins}c`, 1161, 44, 28);
  if (G.mode === 1 && G.rushTime > 0) {
    pill(c, 18, 80, 200, 40, '#ff4757');
    text(c, `RUSH ${Math.ceil(G.rushTime)}s`, 118, 100, 24);
  }
  if (G.bannerT > 0) {
    const s = 1 + Math.max(0, G.bannerT - 1.9) * 0.7;
    c.save(); c.translate(W / 2, 110); c.scale(s, s);
    text(c, G.banner, 0, 0, 41, '#ffe14d');
    c.restore();
  }
}

function tensionMeter() {
  const x = 400, y = 612, w = 480, h = 32;
  pill(c, x - 16, y - 14, w + 32, h + 62, 'rgba(38,50,74,.88)');
  text(c, `HOLD SPACE TO REEL — RED = STEAL!  (Rod Lv${G.rod})`, W / 2, y + h + 24, 20, '#ffe14d');
  rr(c, x, y, w, h, 16); c.fillStyle = '#3d4a63'; c.fill();
  c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  const grad = c.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#2ed573'); grad.addColorStop(0.62, '#ffe14d');
  grad.addColorStop(0.84, '#ff8a3d'); grad.addColorStop(1, '#ff4757');
  rr(c, x + 3, y + 3, (w - 6) * Math.min(1, G.tension), h - 6, 13);
  c.fillStyle = grad; c.fill();
  c.fillStyle = '#fff';
  c.fillRect(x + w * 0.28 - 3, y - 7, 6, h + 14);
  c.fillRect(x + w * 0.85 - 3, y - 7, 6, h + 14);
  drawHat(c, 3, x + w + 46, y + 18, 0.62, 0.2);
}

function rodAndLine(fishX, fishY, bend) {
  const handX = 322, handY = 322;
  const tipX = 520 + bend * 90, tipY = 176 + bend * 96;
  c.beginPath(); c.moveTo(handX - 34, handY + 26);
  c.quadraticCurveTo(452, 238 + bend * 84, tipX, tipY);
  c.lineWidth = 9; c.strokeStyle = '#7a4a21'; c.lineCap = 'round'; c.stroke();
  c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke();
  ellipse(c, handX, handY, 15, 15, '#ffd9b3');
  c.beginPath(); c.moveTo(tipX, tipY);
  c.quadraticCurveTo((tipX + fishX) / 2, Math.min(tipY, fishY) - 30, fishX, fishY);
  c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.95)'; c.stroke();
  c.lineWidth = 1.4; c.strokeStyle = 'rgba(38,50,74,.6)'; c.stroke();
}

function scenePond(fightPose) {
  drawPond(c, G.t, G.mode);
  const f = G.fish;
  if (f) {
    const leapY = 468 - Math.sin(Math.min(1, f.leap) * Math.PI * 0.62) * 190;
    const fx = fightPose ? 918 : f.x, fy = fightPose ? 368 : leapY;
    const fs = f.boss ? 1.5 : 0.62 + f.sp.size * 0.55;
    splash(c, fx - 40, 500, f.boss ? 1.5 : 1, G.t);
    drawFish(c, 596, 548 + Math.sin(G.t * 3.1) * 10, 0.33, SPECIES[11],
      { flip: -1, rot: -0.5, hatStack: 1, mouth: 0.9 });
    drawFish(c, 1186, 470 + Math.cos(G.t * 2.7) * 9, 0.36, SPECIES[40],
      { flip: -1, rot: 0.42, hatStack: 2, mouth: 0.9 });
    flyingHat(c, 716, 226 + Math.sin(G.t * 2.2) * 12, 4, 0.95, 0.5);
    flyingHat(c, 1128, 196 + Math.cos(G.t * 1.9) * 14, 1, 0.85, -0.42);
    flyingHat(c, 548, 356 + Math.sin(G.t * 2.6 + 2) * 10, 2, 0.68, 0.9);
    drawFish(c, fx, fy, fs, f.sp,
      { flip: -1, rot: -0.3 + Math.sin(G.t * 2.4) * 0.05,
        hatStack: f.boss ? 5 : 2, mouth: 0.95, hook: true });
    rodAndLine(fx - 172 * fs, fy + 34 * fs, 1);
    drawGranny(c, 196, 356, 1.06, -0.13, 'fight');
    text(c, 'MY HAT!!', 186, 176, 38, '#ffffff');
    tensionMeter();
    pill(c, 936, 600, 326, 46, 'rgba(38,50,74,.88)');
    text(c, `${f.sp.name}  ${Math.max(0, Math.ceil(f.hp))} HP`, 1099, 624, 22, '#ffe14d');
  } else {
    drawGranny(c, 196, 356, 1.06, 0.03, 'happy');
    rodAndLine(G.bobber ? G.bobber.x : 760, G.bobber ? G.bobber.y : 486, 0.25);
    if (G.bobber) {
      const bite = G.t >= G.biteAt;
      const dip = bite ? Math.sin(G.t * 22) * 7 : Math.sin(G.t * 2.4) * 3;
      ellipse(c, G.bobber.x, G.bobber.y + dip, 15, 15, '#ff4757');
      ellipse(c, G.bobber.x, G.bobber.y + dip - 6, 15, 8, '#ffffff');
      if (bite) text(c, '!!', G.bobber.x, G.bobber.y - 56, 52, '#ffe14d');
      for (let i = 0; i < 3; i++) {
        const a = G.t * 0.9 + i * 2.1;
        c.save(); c.globalAlpha = 0.4;
        drawFish(c, G.bobber.x + Math.cos(a) * 120, G.bobber.y + 44 + Math.sin(a) * 16,
          0.34, SPECIES[i * 17], { flip: Math.cos(a) > 0 ? 1 : -1, hatStack: 1 });
        c.restore();
      }
    } else if (G.stealT > 0) {
      drawFish(c, 880, 400, 1.15, SPECIES[3], { flip: 1, rot: 0.3, hatStack: 4, mouth: 1 });
      flyingHat(c, 700, 250, 0, 1, 0.7);
    } else {
      pill(c, 452, 622, 560, 54, 'rgba(38,50,74,.88)');
      text(c, 'SPACE: CAST!   S: HAT SHOP   M: 120-DEPTH MAP   L: LOG', W / 2 + 90, 650, 23, '#fff');
    }
  }
  hud();
}

function panel(x, y, w, h, fill = '#fff7e6') {
  rr(c, x, y, w, h, 26); c.fillStyle = fill; c.fill();
  c.lineWidth = 6; c.strokeStyle = INK; c.stroke();
}

function sceneCatch() {
  drawPond(c, G.t, G.mode);
  const { sp, gain, boss } = G.lastCatch;
  drawGranny(c, 168, 380, 1.0, 0.05, 'happy');
  panel(330, 108, 760, 500);
  text(c, boss ? 'BARON DEFEATED — HATS RECOVERED!' : 'HAT RECOVERED!', 710, 150, 40, '#e63946');
  drawFish(c, 700, 352, boss ? 1.15 : 0.95, sp,
    { flip: 1, rot: -0.08, hatStack: boss ? 5 : 1, mouth: 0.35 });
  text(c, sp.name, 710, 478, 38, INK);
  text(c, `wearing YOUR ${sp.hat || 'whole hat stack'}  ·  +${gain} coins  ·  combo x${G.combo}`,
    710, 522, 25, '#5a6a86', 'center', 700);
  text(c, `HAT RACK ${G.hats}/72`, 710, 550, 24, INK);
  for (let i = 0; i < 24; i++) {
    if (i < G.hats) drawHat(c, i, 398 + i * 27, 590, 0.34, Math.sin(i * 2.7) * 0.14);
    else { c.globalAlpha = 0.18; drawHat(c, i, 398 + i * 27, 590, 0.34, 0); c.globalAlpha = 1; }
  }
  hud();
}

function sceneShop() {
  drawPond(c, G.t, G.mode);
  drawGranny(c, 150, 392, 0.95, 0.04, 'happy');
  c.fillStyle = '#8a5a2b'; rr(c, 330, 300, 16, 300, 6); c.fill();
  c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  rr(c, 1034, 300, 16, 300, 6); c.fill(); c.stroke();
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(306 + i * 128, 300); c.lineTo(370 + i * 128, 214); c.lineTo(434 + i * 128, 300);
    c.closePath(); c.fillStyle = i % 2 ? '#ff6b9d' : '#ffffff'; c.fill(); c.stroke();
  }
  drawHat(c, 1, 690, 196, 1.15, 0.06);
  panel(336, 312, 708, 356);
  text(c, `MABEL'S HAT SHOP — ${G.coins} coins`, 690, 348, 33, '#e63946');
  SHOP.forEach((it, i) => {
    const y = 392 + i * 34;
    if (i === G.shopSel) { pill(c, 362, y - 16, 656, 32, '#ffe14d'); }
    const owned = G.owned.includes(i);
    text(c, it.name + (owned && it.price > 0 ? ' ✓' : ''), 384, y, 22, INK, 'left', 800);
    text(c, it.note, 648, y, 16, '#5a6a86', 'left', 600);
    text(c, owned && it.price > 0 ? 'owned' : (it.price ? `${it.price}c` : 'free'), 1012, y, 23, '#b5651d', 'right', 900);
  });
  if (G.msg) text(c, G.msg, 690, 660, 22, '#2ed573');
  text(c, 'UP/DOWN choose · ENTER buy · S back to the pond', 690, 692, 21, '#ffffff');
  hud();
}

function sceneMap() {
  drawPond(c, G.t, G.mode);
  panel(120, 92, 1040, 540, 'rgba(255,247,230,.97)');
  text(c, '120 DEPTHS · 12 PONDS · 12 HAT BARONS', W / 2, 132, 38, '#e63946');
  PONDS.forEach((pond, p) => {
    const y = 176 + p * 35;
    text(c, pond, 152, y, 20, INK, 'left', 800);
    for (let d = 0; d < 10; d++) {
      const depth = p * 10 + d + 1, x = 486 + d * 62;
      const boss = d === 9, here = depth === G.depth, done = depth < G.depth;
      ellipse(c, x, y, boss ? 24 : 19, boss ? 24 : 19,
        here ? '#ff4757' : boss ? '#ffc300' : done ? '#2ed573' : '#bfe9ff');
      if (boss) drawHat(c, 3, x, y - 16, 0.42, 0.1);
      else text(c, String(depth), x, y + 1, 16, INK);
    }
  });
  text(c, `You are at depth ${G.depth} — ${PONDS[Math.floor((G.depth - 1) / 10)]}. Arrows move · M back`,
    W / 2, 614, 21, '#5a6a86', 'center', 700);
  hud();
}

function sceneLog() {
  drawPond(c, G.t, G.mode);
  panel(300, 100, 680, 520);
  text(c, `CATCH LOG — ${G.caught} fish, ${G.hats}/72 hats, ${G.medalsWon}/60 medals`, 640, 146, 30, '#e63946');
  const rows = G.log.length ? G.log.slice(0, 9) : [
    { name: 'Bingo-Caller Babs', hat: 'Stack of 7 Hats', coins: 950, depth: 50 },
    { name: 'Sir Bubblefin', hat: 'Top Hat', coins: 64, depth: 47 },
    { name: 'Auntie Teacup Trout', hat: 'Sun Bonnet', coins: 41, depth: 46 },
    { name: 'Captain Pickle Pike', hat: 'Pirate Tricorn', coins: 88, depth: 44 },
  ];
  rows.forEach((r, i) => {
    const y = 200 + i * 44;
    drawHat(c, i + 1, 368, y + 6, 0.55, Math.sin(i * 3) * 0.12);
    text(c, r.name, 420, y, 25, INK, 'left', 800);
    text(c, `your ${r.hat} · depth ${r.depth} · +${r.coins}c`, 420, y + 24, 18, '#5a6a86', 'left', 600);
  });
  hud();
}

function sceneTitle() {
  drawPond(c, G.t, 0);
  drawFish(c, 900, 380, 1.42, { ...BOSSES[4], id: 7 }, { flip: -1, rot: -0.3, hatStack: 5, mouth: 0.95 });
  splash(c, 830, 512, 1.5, G.t);
  drawGranny(c, 200, 360, 1.1, -0.1, 'fight');
  flyingHat(c, 560, 230, 4, 1, 0.6);
  flyingHat(c, 1130, 176, 1, 0.9, -0.4);
  text(c, "GRANDMA'S POND PANIC", W / 2, 118, 72, '#ffe14d');
  text(c, 'THE FISH STEAL YOUR HATS!', W / 2, 178, 42, '#ffffff');
  pill(c, 290, 616, 700, 52, '#ff4757');
  text(c, '120 DEPTHS · 72 SPECIES · 12 HAT BARONS · 8 MODES · 60 MEDALS', W / 2, 643, 25);
  text(c, 'SPACE to start fishing  (progress saves automatically)', W / 2, 576, 26, '#ffffff');
}

function setupShot(name) {
  G.t = 2.4; G.bannerT = 2.2;
  if (name === 'fight') {
    G.scene = 'pond';
    G.fish = { sp: { ...BOSSES[4], id: 7, size: 1.5, hat: 'Stack of Hats' },
      boss: true, x: 918, leap: 1, hp: 63, maxHp: 112 };
    G.tension = 0.68;
    G.banner = 'BINGO-CALLER BABS STOLE YOUR HATS!';
  } else if (name === 'catch') {
    G.scene = 'catch';
    G.lastCatch = { sp: { ...SPECIES[23], name: 'Madame Jamjar Carp', hat: 'Chef Toque' },
      gain: 184, boss: false };
    G.banner = '';
  } else if (name === 'shop') {
    G.scene = 'shop'; G.banner = '';
  } else if (name === 'map') {
    G.scene = 'map'; G.banner = '';
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000);
  frame.last = now;
  if (!SHOT) update(dt);
  c.clearRect(0, 0, W, H);
  if (G.scene === 'title') sceneTitle();
  else if (G.scene === 'catch') sceneCatch();
  else if (G.scene === 'shop') sceneShop();
  else if (G.scene === 'map') sceneMap();
  else if (G.scene === 'log') sceneLog();
  else scenePond(SHOT === 'fight');
  if (!SHOT) requestAnimationFrame(frame);
}

if (SHOT) { setupShot(SHOT); frame(performance.now()); }
else requestAnimationFrame(frame);
