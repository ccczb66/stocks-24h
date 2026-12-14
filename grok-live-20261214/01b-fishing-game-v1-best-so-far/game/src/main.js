// Lanternfall Abyss — game logic (v2).
// Twist: your lure is a living lantern. Fish are drawn to ONE light colour,
// so you hunt by switching colour — but burning light wakes leviathans.
// Descend 120 depths, log 64 species, fell 9 bosses, earn 40 medals.
'use strict';
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const params = new URLSearchParams(location.search);
const rng = mulberry(parseInt(params.get('seed') || '7', 10));
const canvas = document.getElementById('sea');

const S = {
  ctx: canvas.getContext('2d'), time: 0, state: 'idle', view: 'sea',
  boatX: 300, boatTilt: 0, lure: 1, lureX: 428, lureY: 430,
  depth: 1, coins: 0, score: 0, caught: 0, medals: 0, bossesFelled: 0,
  log: [], speciesSeen: new Set(), owned: SHOP.map(() => false),
  ambient: [], hooked: null, tension: 0, reelProgress: 0,
  message: 'SPACE — cast the lantern into the dark', banner: null, catchCard: null,
  lightBurn: 0, biteTimer: 0,
};
const keys = {};
addEventListener('keydown', (e) => {
  keys[e.key] = true;
  if (e.key === ' ') { e.preventDefault(); onSpace(); }
  if (e.key >= '1' && e.key <= '4') {
    const i = +e.key - 1;
    if (S.view === 'shop') buy(i); else setLure(i);
  }
  if (e.key === '5' || e.key === '6') { if (S.view === 'shop') buy(+e.key - 1); }
  if (e.key === 'l' || e.key === 'L') S.view = S.view === 'log' ? 'sea' : 'log';
  if (e.key === 'b' || e.key === 'B') S.view = S.view === 'shop' ? 'sea' : 'shop';
  if (e.key === 'm' || e.key === 'M') S.view = S.view === 'map' ? 'sea' : 'map';
});
addEventListener('keyup', (e) => { keys[e.key] = false; });
canvas.addEventListener('click', onSpace);

function setLure(i) {
  S.lure = i; Audio8.switchLure(i);
  S.message = LURES[i].name + ' light — ' + SPECIES.filter(s => s[1] === i).length + ' species answer it';
}
function buy(i) {
  if (S.owned[i] || S.coins < SHOP[i].cost) return;
  S.coins -= SHOP[i].cost; S.owned[i] = true; Audio8.coin();
}
function eligibleSpecies() {
  return SPECIES.map((s, i) => i).filter(i =>
    SPECIES[i][1] === S.lure && SPECIES[i][2] <= S.depth + 6);
}
function spawnAmbient() {
  S.ambient = [];
  for (let i = 0; i < 11; i++) {
    const pool = SPECIES.map((s, j) => j).filter(j => SPECIES[j][2] <= S.depth + 10);
    S.ambient.push({
      sp: pool[(rng() * pool.length) | 0],
      x: 60 + rng() * 900, y: 190 + rng() * 440,
      vx: (rng() < 0.5 ? -1 : 1) * (14 + rng() * 30), phase: rng() * 9,
    });
  }
}
function onSpace() {
  if (S.view !== 'sea') { S.view = 'sea'; return; }
  S.catchCard = null;
  if (S.state === 'idle') {
    S.state = 'sinking'; S.lureX = S.boatX + 128; S.lureY = SURFACE + 30;
    S.biteTimer = 2.5 + rng() * 4; S.message = 'The lantern sinks… switch colour to call your fish';
    Audio8.cast();
  } else if (S.state === 'hooked') {
    // reel: green zone pulls progress, red zone spikes tension
    if (S.tension >= 0.45 && S.tension <= 0.8) S.reelProgress += 0.16;
    else if (S.tension > 0.85) S.tension += 0.09;
    else S.reelProgress += 0.05;
    if (S.reelProgress >= 1) landFish();
  }
}
function hookFish() {
  const bossWakes = S.lightBurn > 26 && S.depth >= 12;
  if (bossWakes) {
    const idx = Math.min(8, (S.depth / 13) | 0);
    S.hooked = { sp: 46, boss: true, bossIdx: idx, kg: 180 + S.depth * 6 };
    S.banner = '⚠ YOUR LIGHT WOKE ' + BOSSES[idx] + ' ⚠';
    Audio8.boss(); S.lightBurn = 0;
  } else {
    const pool = eligibleSpecies();
    const sp = pool.length ? pool[(rng() * pool.length) | 0] : (rng() * 8) | 0;
    S.hooked = { sp, boss: false, kg: SPECIES[sp][3] * (1.5 + rng() * 4) };
    S.banner = null; Audio8.bite();
  }
  S.state = 'hooked'; S.tension = 0.3; S.reelProgress = 0;
  S.message = 'HOOKED! Reel with SPACE when tension is green';
}
function landFish() {
  const h = S.hooked, sp = SPECIES[h.sp];
  const coins = h.boss ? 400 + S.depth * 10 : sp[4];
  const entry = {
    name: h.boss ? BOSSES[h.bossIdx] : sp[0], kg: h.kg, coins,
    lure: h.boss ? S.lure : sp[1], boss: h.boss,
  };
  S.log.push(entry); S.caught++; S.coins += coins;
  S.score += coins * 10 + (h.boss ? 5000 : 0);
  if (!h.boss) S.speciesSeen.add(h.sp); else S.bossesFelled++;
  S.medals = Math.min(40, (S.caught / 4 | 0) + S.bossesFelled * 2 + (S.speciesSeen.size / 8 | 0));
  S.catchCard = entry; S.hooked = null; S.state = 'idle'; S.banner = null;
  S.depth = Math.min(120, S.depth + (h.boss ? 4 : 1 + (rng() * 2 | 0)));
  S.message = 'Depth ' + S.depth + ' — ' + ZONES[Math.min(11, (S.depth - 1) / 10 | 0)] +
    '. SPACE to cast again';
  Audio8.catchFish(); setTimeout(() => Audio8.coin(), 350);
  spawnAmbient();
}
function snapLine() {
  S.hooked = null; S.state = 'idle'; S.banner = null;
  S.message = 'The line snapped! Ease off when tension runs red.';
  Audio8.snap();
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  S.time += dt;
  if (keys['ArrowLeft']) S.boatX = Math.max(150, S.boatX - 160 * dt);
  if (keys['ArrowRight']) S.boatX = Math.min(760, S.boatX + 160 * dt);
  if (S.state === 'sinking' || S.state === 'waiting') {
    S.lightBurn += dt;
    if (keys['ArrowDown']) S.lureY = Math.min(660, S.lureY + 150 * dt);
    if (keys['ArrowUp']) S.lureY = Math.max(SURFACE + 40, S.lureY - 150 * dt);
    S.lureX += ((S.boatX + 128) - S.lureX) * dt * 1.5;
    if (S.lureY < 400) S.lureY += 55 * dt; else S.state = 'waiting';
    // matching-colour fish drift toward the light
    for (const f of S.ambient) {
      if (SPECIES[f.sp][1] === S.lure) {
        f.x += clamp(S.lureX - f.x, -1, 1) * 26 * dt;
        f.y += clamp(S.lureY - f.y, -1, 1) * 18 * dt;
      }
    }
    S.biteTimer -= dt;
    if (S.biteTimer <= 0) hookFish();
  }
  if (S.state === 'hooked' && S.hooked) {
    const fight = S.hooked.boss ? 2.6 : SPECIES[S.hooked.sp][5];
    S.tension += Math.sin(S.time * fight * 2.2) * dt * 0.55;
    S.tension = clamp(S.tension, 0.05, 1.05);
    S.boatTilt = Math.sin(S.time * 3) * 0.03 * fight;
    if (S.tension >= 1) snapLine();
  } else S.boatTilt *= 0.95;
  for (const f of S.ambient) {
    f.x += f.vx * dt;
    if (f.x < -80) f.x = 1060; if (f.x > 1100) f.x = -60;
  }
  render(S);
  requestAnimationFrame(frame);
}

// ---- screenshot presets: real game state, staged for the dossier ----
function seedLog(entries, coins, caught, score, depth, species, medals) {
  S.log = entries; S.coins = coins; S.caught = caught; S.score = score;
  S.depth = depth; S.medals = medals;
  S.speciesSeen = new Set(Array.from({ length: species }, (_, i) => i));
}
const DEMO_LOG = [
  { name: 'Phosphor Shark', kg: 42.6, coins: 140, lure: 1 },
  { name: 'Heartlight Angler', kg: 18.2, coins: 135, lure: 3 },
  { name: 'Violet Maw', kg: 55.9, coins: 150, lure: 2 },
  { name: 'Crown Bass', kg: 31.4, coins: 120, lure: 0 },
  { name: 'Abyssal Lanternfish', kg: 9.8, coins: 48, lure: 1 },
  { name: 'Rose Leviathan Fry', kg: 22.7, coins: 95, lure: 3 },
  { name: 'Crystal Barracuda', kg: 27.3, coins: 88, lure: 1 },
];
function stage(shot) {
  spawnAmbient(); S.biteTimer = 9999; S.lightBurn = 0;
  if (shot === 'boss') {
    seedLog(DEMO_LOG, 2840, 37, 41850, 47, 29, 14);
    S.state = 'hooked'; S.lure = 1; S.lureX = 470; S.lureY = 440; S.tension = 0.62;
    S.hooked = { sp: 26, boss: true, bossIdx: 3, kg: 462.0 };
    S.banner = '⚠ YOUR LIGHT WOKE EMBERMOUTH — LEVIATHAN 4 OF 9 ⚠';
    S.boatX = 300; S.boatTilt = 0.045;
    S.ambient = S.ambient.filter(f => Math.abs(f.x - 620) > 340 || f.y < 290);
  } else if (shot === 'catch') {
    seedLog(DEMO_LOG, 2980, 38, 43250, 48, 30, 14);
    S.state = 'waiting'; S.lure = 3; S.lureX = 470; S.lureY = 420;
    S.catchCard = { name: 'Heartlight Angler', kg: 18.2, coins: 135, lure: 3, boss: false };
    S.message = 'Rose light calls the Heartlight Angler up from Depth 52';
  } else if (shot === 'shop') {
    seedLog(DEMO_LOG, 2840, 37, 41850, 47, 29, 14);
    S.state = 'waiting'; S.lure = 0; S.lureX = 470; S.lureY = 430; S.view = 'shop';
    S.owned[0] = true; S.owned[2] = true;
  } else if (shot === 'map') {
    seedLog(DEMO_LOG, 2840, 37, 41850, 47, 29, 14);
    S.state = 'waiting'; S.lure = 2; S.lureX = 470; S.lureY = 430; S.view = 'map';
  }
}
stage(params.get('shot') || 'boss');
requestAnimationFrame(frame);
