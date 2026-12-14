// render-screens.js — the screens around the battle: the 144-mission
// campaign map (12 chapters, stars, boss finales), the codex of all 72 enemy
// types + 12 bosses, and the victory screen with medals. Same bright palette
// and big type as the battle so every screenshot reads at a glance.

import { CHAPTERS, MEDALS, MISSIONS, MODES } from './data-campaign.js';
import { BOSSES, ENEMY_TYPES } from './data-units.js';
import { drawTopBar, drawUnit, rr, text } from './render-battle.js';

function screenBg(ctx, state) {
  const bg = ctx.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, '#caf0f8'); bg.addColorStop(0.55, '#fef9e7'); bg.addColorStop(1, '#ffe5d9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);
  drawTopBar(ctx, state);
}

export function drawCampaign(ctx, state) {
  screenBg(ctx, state);
  text(ctx, 'CAMPAIGN — 144 MISSIONS · 12 CHAPTERS · A BOSS EVERY FINALE', 40, 104, 27, '#7c2d12');
  text(ctx, 'Click a mission to play it.  ★★★ = cleared at par.  The Sunwall gets faster every chapter.', 42, 132, 16, '#9a3412', 'left', 700);

  // chapter rows: 12 chapters, each a winding path of 12 mission nodes
  CHAPTERS.forEach(([name, color], ci) => {
    const y = 168 + ci * 40;
    ctx.fillStyle = '#ffffff';
    rr(ctx, 36, y - 17, 1208, 36, 14); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, `${ci + 1}. ${name}`, 52, y + 1, 16, '#7c2d12');
    const missions = MISSIONS.filter((m) => m.chapter === ci + 1);
    // path line
    ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    missions.forEach((m, i) => {
      const x = 330 + i * 72;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y + (i % 2 ? -6 : 6));
    });
    ctx.stroke();
    missions.forEach((m, i) => {
      const x = 330 + i * 72, ny = y + (i % 2 ? -6 : 6);
      const finale = m.boss !== null;
      const current = m.n === state.mission.n;
      ctx.fillStyle = finale ? '#d00000' : m.stars ? '#06d6a0' : '#e7e5e4';
      ctx.beginPath(); ctx.arc(x, ny, finale ? 16 : 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = current ? '#e85d04' : '#ffffff';
      ctx.lineWidth = current ? 5 : 3; ctx.stroke();
      text(ctx, finale ? '👑' : String(m.n), x, ny + 1, finale ? 15 : 12, finale || m.stars ? '#ffffff' : '#78716c', 'center');
      if (m.stars) text(ctx, '★'.repeat(m.stars), x, ny + 24, 11, '#ffb703', 'center');
    });
  });

  // modes strip
  MODES.forEach((mode, i) => {
    const x = 36 + i * 204;
    ctx.fillStyle = i === 0 ? '#ffd60a' : '#ffffff';
    rr(ctx, x, 652, 192, 52, 14); ctx.fill();
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, mode.name, x + 96, 670, 17, '#7c2d12', 'center');
    text(ctx, mode.id === 'campaign' ? '144 missions' : mode.id === 'puzzle' ? '36 puzzles' : mode.id === 'boss-rush' ? '12 bosses' : 'seeded maps',
      x + 96, 691, 12.5, '#9a3412', 'center', 700);
  });
}

export function drawCodex(ctx, state) {
  screenBg(ctx, state);
  text(ctx, 'CODEX — 72 ENEMY TYPES · 6 FAMILIES · 12 BOSSES', 40, 104, 27, '#7c2d12');
  text(ctx, 'Every rank changes silhouette, stats and trait. Bosses telegraph their signature attack one turn ahead.', 42, 132, 16, '#9a3412', 'left', 700);

  // 72 enemies: 6 family rows x 12 ranks
  const families = [...new Set(ENEMY_TYPES.map((e) => e.family))];
  families.forEach((fam, fi) => {
    const y = 176 + fi * 58;
    const members = ENEMY_TYPES.filter((e) => e.family === fam);
    ctx.fillStyle = '#ffffff';
    rr(ctx, 36, y - 26, 884, 54, 14); ctx.fill();
    ctx.strokeStyle = members[0].color; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, fam.toUpperCase(), 52, y + 1, 16, members[0].color);
    members.forEach((e, i) => {
      const x = 150 + i * 64;
      drawUnit(ctx, { ...e, side: 'enemy', maxHp: e.hp, name: e.name }, x, y + 8, 0.52, true);
    });
  });

  // bosses column
  ctx.fillStyle = '#fff1e6';
  rr(ctx, 936, 150, 308, 420, 16); ctx.fill();
  ctx.strokeStyle = '#e85d04'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '★ 12 BOSSES ★', 1090, 174, 21, '#7c2d12', 'center');
  BOSSES.forEach((boss, i) => {
    const y = 206 + i * 30;
    drawUnit(ctx, { ...boss, side: 'enemy', maxHp: boss.hp, boss: false }, 972, y + 6, 0.4, true);
    text(ctx, boss.name, 1000, y, 15, '#7c2d12');
    text(ctx, `HP ${boss.hp}`, 1228, y, 13, '#d00000', 'right', 700);
  });

  // heroes strip
  text(ctx, 'YOUR 6 HEROES — abilities combo: push foes into the Sunwall, charge in the forecast, chain kills', 40, 548, 17, '#7c2d12');
  state.heroes.forEach((hero, i) => {
    const x = 40 + i * 206;
    ctx.fillStyle = '#ffffff';
    rr(ctx, x, 568, 194, 128, 16); ctx.fill();
    ctx.strokeStyle = hero.color; ctx.lineWidth = 3; ctx.stroke();
    drawUnit(ctx, { ...hero, side: 'hero', maxHp: hero.hp }, x + 42, 640, 0.9, true);
    text(ctx, hero.name, x + 84, 592, 18, '#7c2d12');
    text(ctx, hero.className, x + 84, 614, 12.5, '#9a3412', 'left', 700);
    text(ctx, `★ ${hero.ability}`, x + 84, 638, 12.5, '#e85d04', 'left', 800);
    text(ctx, `HP ${hero.hp} ATK ${hero.atk} MV ${hero.move}`, x + 82, 662, 11.5, '#57534e', 'left', 700);
  });
}

export function drawVictory(ctx, state) {
  screenBg(ctx, state);
  // sunburst rays
  ctx.save();
  ctx.translate(640, 330);
  for (let i = 0; i < 24; i++) {
    ctx.rotate(Math.PI / 12);
    ctx.fillStyle = i % 2 ? 'rgba(255,214,10,.20)' : 'rgba(255,133,0,.14)';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(760, -46); ctx.lineTo(760, 46);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  text(ctx, '★ VICTORY AT DAWN! ★', 640, 150, 58, '#e85d04', 'center');
  text(ctx, `${state.mission.name} cleared in ${state.turn} turns (par ${state.mission.par}) · all 6 heroes standing`, 640, 196, 20, '#7c2d12', 'center', 700);
  text(ctx, '★★★', 640, 248, 54, '#ffb703', 'center');

  // score card
  ctx.fillStyle = '#ffffff';
  rr(ctx, 330, 292, 620, 150, 20); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3.5; ctx.stroke();
  const rows = [
    ['Enemies defeated', `${state.foeTotal} / ${state.foeTotal}`, '+4,400'],
    ['Sunwall pushes & burns', '5 foes taken by dawn', '+2,500'],
    ['Chain combos', 'best chain ×4', '+1,800'],
    ['Solar Charge kills', '3 charged strikes', '+900'],
  ];
  rows.forEach(([label, detail, pts], i) => {
    const y = 322 + i * 30;
    text(ctx, label, 366, y, 17, '#44403c', 'left', 700);
    text(ctx, detail, 712, y, 15, '#a8a29e', 'center', 600);
    text(ctx, pts, 914, y, 17, '#007f6e', 'right');
  });
  text(ctx, `TOTAL SCORE  ${state.score.toLocaleString('en-US')}`, 640, 472, 30, '#7c2d12', 'center');

  // medals earned this battle + collection progress
  const fresh = MEDALS.filter((m) => m.earned).slice(-3);
  fresh.forEach((medal, i) => {
    const x = 250 + i * 270;
    ctx.fillStyle = '#fff7e0';
    rr(ctx, x, 508, 254, 104, 16); ctx.fill();
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, '★', x + 44, 552, 44, '#ffb703', 'center');
    text(ctx, 'NEW MEDAL!', x + 84, 534, 14, '#e85d04');
    text(ctx, medal.name, x + 84, 558, 14.5, '#7c2d12');
    text(ctx, medal.text, x + 84, 582, 12, '#78716c', 'left', 600);
  });
  ctx.fillStyle = '#ffffff';
  rr(ctx, 330, 632, 620, 54, 16); ctx.fill();
  ctx.strokeStyle = '#06d6a0'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, `Medals ${state.medals} / 48   ·   Missions cleared 41 / 144   ·   Next: Mission ${state.mission.n + 1} →`, 640, 660, 19, '#007f6e', 'center');
}
