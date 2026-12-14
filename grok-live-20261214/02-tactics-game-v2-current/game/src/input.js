// input.js — mouse + keyboard: click hero / cyan tile / red enemy, hover for
// the damage preview, Tab cycles heroes, A ability, Space wait, Enter ends
// the turn, arrows move a keyboard cursor, C/X switch screens, R restart.

import { COLS, ROWS, key, tileAtPixel } from './board.js';
import { BUTTONS } from './render-battle.js';

export function attachInput(canvas, game) {
  const toCanvas = (ev) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - r.left) * (canvas.width / r.width),
      y: (ev.clientY - r.top) * (canvas.height / r.height),
    };
  };
  const unitAt = (tile) => tile && game.state.units.find((u) => u.hp > 0 && u.x === tile.x && u.y === tile.y);

  canvas.addEventListener('mousemove', (ev) => {
    const p = toCanvas(ev);
    const tile = tileAtPixel(p.x, p.y);
    game.state.cursor = tile;
    const u = unitAt(tile);
    game.state.hoverTarget = u && u.side === 'enemy' && game.state.selected ? u : game.state.hoverTarget;
    if (tile && !u) game.state.hoverTarget = null;
  });

  canvas.addEventListener('click', (ev) => {
    const p = toCanvas(ev);
    const s = game.state;
    if (s.screen === 'campaign') {
      // mission nodes: chapter rows at y=168+ci*40, nodes x=330+i*72
      const ci = Math.round((p.y - 168) / 40);
      const i = Math.round((p.x - 330) / 72);
      if (ci >= 0 && ci < 12 && i >= 0 && i < 12 && Math.abs(p.x - (330 + i * 72)) < 26) {
        game.startMission(ci * 12 + i + 1);
      }
      return;
    }
    if (s.screen !== 'battle') { game.showBattle(); return; }
    for (const [id, b] of Object.entries(BUTTONS)) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        if (id === 'endTurn') game.endTurn();
        else game.useSelectedAbility();
        return;
      }
    }
    const tile = tileAtPixel(p.x, p.y);
    if (!tile || s.phase !== 'hero') return;
    const u = unitAt(tile);
    if (u && u.side === 'hero' && !u.acted) return game.select(u);
    if (u && u.side === 'enemy' && s.selected) return game.attackSelected(u);
    if (s.selected && s.moveTiles.has(key(tile.x, tile.y))) return game.moveSelected(tile);
  });

  window.addEventListener('keydown', (ev) => {
    const s = game.state;
    const k = ev.key.toLowerCase();
    if (k === 'c') return game.showScreen('campaign');
    if (k === 'x') return game.showScreen('codex');
    if (k === 'r') return game.startMission(s.mission.n);
    if (s.screen !== 'battle') { if (k === 'escape' || k === 'enter') game.showBattle(); return; }
    if (k === 'tab') { ev.preventDefault(); game.selectNext(); }
    else if (k === 'a') game.useSelectedAbility();
    else if (k === ' ') { ev.preventDefault(); game.waitSelected(); }
    else if (k === 'enter') {
      const u = s.cursor && unitAt(s.cursor);
      if (u && u.side === 'enemy' && s.selected) game.attackSelected(u);
      else if (s.cursor && s.selected && s.moveTiles.has(key(s.cursor.x, s.cursor.y))) game.moveSelected(s.cursor);
      else game.endTurn();
    } else if (k.startsWith('arrow')) {
      ev.preventDefault();
      const c = s.cursor || { x: s.selected?.x ?? 5, y: s.selected?.y ?? 3 };
      if (k === 'arrowleft') c.x = Math.max(0, c.x - 1);
      if (k === 'arrowright') c.x = Math.min(COLS - 1, c.x + 1);
      if (k === 'arrowup') c.y = Math.max(0, c.y - 1);
      if (k === 'arrowdown') c.y = Math.min(ROWS - 1, c.y + 1);
      s.cursor = { ...c };
      const u = unitAt(s.cursor);
      s.hoverTarget = u && u.side === 'enemy' ? u : null;
    }
  });
}
