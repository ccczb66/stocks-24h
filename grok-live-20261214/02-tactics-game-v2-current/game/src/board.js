// board.js — the 10x7 battlefield: terrain, movement ranges (BFS with terrain
// costs), attack ranges, and the Sunwall: a wall of sunlight that eats one
// column of the map on a schedule. The next column is always forecast with
// stripes, so standing in the light is a choice: heroes there gain Solar
// Charge (+damage), but anything still there when the wall arrives burns.

export const COLS = 10;
export const ROWS = 7;
export const TILE = 88;
export const BOARD_X = 16;
export const BOARD_Y = 84;

export const TERRAIN = {
  grass:   { label: 'Meadow',    cost: 1, def: 0,  colors: ['#8ee63f', '#7ede33'] },
  sand:    { label: 'Sun Sand',  cost: 1, def: 0,  colors: ['#ffe29a', '#ffd97a'] },
  forest:  { label: 'Pinewood',  cost: 2, def: 2,  colors: ['#57cc5e', '#4abd54'] },
  hill:    { label: 'High Hill', cost: 2, def: 1,  colors: ['#f4c95d', '#eab54a'] },
  crystal: { label: 'Sun Crystal', cost: 1, def: 0, colors: ['#a0f0ff', '#7fe3ff'] },
  water:   { label: 'Bright Shallows', cost: 2, def: -1, colors: ['#4cc9f0', '#38b6e8'] },
  rock:    { label: 'Rock',      cost: 99, def: 0, colors: ['#c9c2b8', '#b5ada1'] },
};

// Hand-shaped bright maps; letters: . grass, s sand, f forest, h hill,
// c crystal, w water, # rock. Chapter picks the shape, seed shuffles extras.
const MAPS = {
  meadow: ['..f....f..', '.s..hh..f.', '..f....c..', '.w...##...', '..c..hh.f.', '.f....s...', '..s..f..w.'],
  coast:  ['ww..s...f.', 'w...s..h..', '.s..c.....', '....##..f.', '.f...s..c.', '..h...s...', 'ww..f...s.'],
  court:  ['..c....c..', '.f..hh..f.', '....##....', '.c......c.', '....##....', '.f..hh..f.', '..c....c..'],
  forest: ['.f.f..f.f.', 'f...ff...f', '..f....f..', '.f..cc..f.', '..f....f..', 'f...ff...f', '.f.f..f.f.'],
  road:   ['....ss....', '.f..ss..f.', '....ss..h.', '.h..ss....', '....ss..f.', '.f..ss....', '....ss..c.'],
  cave:   ['##..cc..##', '#...##...#', '..f....f..', '.c..hh..c.', '..f....f..', '#...##...#', '##..cc..##'],
  ruins:  ['.#..f...#.', '...##..f..', '.f....c...', '....hh....', '...c....f.', '..f..##...', '.#...f..#.'],
  valley: ['h...ww...h', '.h..ww..h.', '..f.ww.f..', '....cc....', '..f.ww.f..', '.h..ww..h.', 'h...ww...h'],
  stairs: ['ww........', 'www..f....', '.ww...h...', '..w..cc.f.', '...w...h..', '....ww....', '.f...www..'],
  throne: ['.f..##..f.', '....hh....', '.c......c.', '..f.##.f..', '.c......c.', '....hh....', '.f..##..f.'],
  legion: ['..s....s..', '.##.ff.##.', '..........', '.h..cc..h.', '..........', '.##.ff.##.', '..s....s..'],
  sun:    ['c...hh...c', '...f..f...', '.h..cc..h.', '...####...', '.h..cc..h.', '...f..f...', 'c...hh...c'],
};
const LETTER = { '.': 'grass', s: 'sand', f: 'forest', h: 'hill', c: 'crystal', w: 'water', '#': 'rock' };

export function buildBoard(mapName) {
  const rows = MAPS[mapName] || MAPS.meadow;
  return rows.map((row) => [...row].map((ch) => LETTER[ch] || 'grass'));
}

export const key = (x, y) => `${x},${y}`;
export const inBoard = (x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const tileCenter = (x, y) => ({ px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 });
export function tileAtPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  return inBoard(x, y) ? { x, y } : null;
}

// Sunwall state: columns < wall are blazing, column == wall is the striped
// forecast (next to burn), heroes standing in the forecast gain charge.
export function sunwallState(turn, every) {
  const wall = Math.min(COLS, 1 + Math.floor((turn - 1) / every));
  return { wall, forecast: wall, blazing: wall - 1, turnsLeft: every - ((turn - 1) % every) };
}
export const inForecast = (unit, wall) => unit.x === wall.forecast;
export const inBlaze = (unit, wall) => unit.x <= wall.blazing;

// BFS movement range with terrain costs; occupied tiles block, allies can be
// passed through but not stopped on. Returns Map key -> {x,y,cost,path}.
export function moveRange(board, units, unit) {
  const occupied = new Map(units.filter((u) => u.hp > 0 && u !== unit).map((u) => [key(u.x, u.y), u]));
  const seen = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [] }]]);
  const queue = [seen.get(key(unit.x, unit.y))];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const step = TERRAIN[board[y][x]].cost;
      if (step >= 99) continue;
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const occ = occupied.get(key(x, y));
      if (occ && occ.side !== unit.side) continue;
      const prev = seen.get(key(x, y));
      if (prev && prev.cost <= cost) continue;
      const node = { x, y, cost, path: [...cur.path, { x, y }] };
      seen.set(key(x, y), node);
      queue.push(node);
    }
  }
  for (const [k, node] of seen) {
    const occ = occupied.get(k);
    if (occ || (node.x === unit.x && node.y === unit.y)) seen.delete(k);
  }
  return seen;
}

// Tiles a unit could attack from where it stands (its range band), used for
// the red attack overlay; enemies standing on them are legal targets.
export function attackTiles(unit) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= unit.range[0] && d <= unit.range[1]) tiles.push({ x, y });
  }
  return tiles;
}
export const canAttack = (unit, target) => {
  const d = manhattan(unit, target);
  return d >= unit.range[0] && d <= unit.range[1];
};
