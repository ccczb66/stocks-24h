// board.js — terrain, elevation, the rising tide, and movement.
// The twist lives here: every tile has an elevation, the waterline rises
// one step per turn, and the forecast stripes exactly what floods next.
(function () {
  'use strict';
  var W = 12, H = 9;

  var TERRAIN = {
    plain:  { name: 'Plain',   move: 1, cover: 0,  def: 0, glyph: '' },
    forest: { name: 'Forest',  move: 2, cover: 20, def: 1, glyph: '🌲' },
    hill:   { name: 'Hill',    move: 2, cover: 10, def: 2, glyph: '⛰', high: true },
    shrine: { name: 'Shrine',  move: 1, cover: 0,  def: 1, glyph: '⛩', heal: 4 },
    bridge: { name: 'Bridge',  move: 1, cover: 0,  def: 0, glyph: '🌉' },
    wall:   { name: 'Ruined wall', move: 99, cover: 30, def: 3, glyph: '🧱', blocked: true },
    beacon: { name: 'Beacon',  move: 1, cover: 0,  def: 1, glyph: '🔥', high: true },
    water:  { name: 'Floodwater', move: 99, cover: 0, def: 0, glyph: '🌊', blocked: true }
  };

  function key(x, y) { return x + ',' + y; }
  function inBounds(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }
  function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }

  // Elevation rises toward the top of the map (the last dry ground),
  // with seeded noise so every mission floods in a different pattern.
  function generateMap(rng, theme) {
    var tiles = [];
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var elevation = Math.round((H - 1 - y) * 0.85 + rng.next() * 2.2 - 0.6);
        elevation = Math.max(0, Math.min(9, elevation));
        var roll = rng.next();
        var terrain = 'plain';
        if (roll < 0.13) terrain = 'forest';
        else if (roll < 0.22 && elevation >= 3) terrain = 'hill';
        else if (roll < 0.255) terrain = 'wall';
        else if (roll < 0.285) terrain = 'shrine';
        tiles.push({ x: x, y: y, elevation: elevation, terrain: terrain });
      }
    }
    // A causeway of bridges snakes up the middle so low maps stay crossable.
    var cx = rng.int(4, 7);
    for (var yy = H - 1; yy >= 0; yy--) {
      var t = tiles[yy * W + cx];
      if (t.terrain === 'wall') t.terrain = 'bridge';
      if (rng.chance(0.45)) cx = Math.max(1, Math.min(W - 2, cx + rng.pick([-1, 1])));
    }
    // Beacon on high ground for seize missions; shrines heal whoever holds them.
    var beacon = tiles.filter(function (t) { return t.elevation >= 6 && t.terrain !== 'wall'; })[0]
      || tiles[2 * W + 6];
    beacon.terrain = 'beacon';
    if (theme === 'forest') {
      tiles.forEach(function (t) { if (t.terrain === 'plain' && rng.chance(0.18)) t.terrain = 'forest'; });
    }
    return { tiles: tiles, beacon: { x: beacon.x, y: beacon.y } };
  }

  function tileAt(map, x, y) { return inBounds(x, y) ? map.tiles[y * W + x] : null; }
  function isFlooded(tile, waterline) { return tile.elevation < waterline; }
  function floodsNextTurn(tile, waterline) { return tile.elevation === waterline; }

  function passable(map, waterline, x, y, unit) {
    var t = tileAt(map, x, y);
    if (!t) return false;
    if (TERRAIN[t.terrain].blocked && t.terrain !== 'water') return false;
    if (isFlooded(t, waterline)) {
      // Drowned and Void units swim; everyone else needs dry ground.
      return unit && (unit.faction === 'drowned' || unit.faction === 'void');
    }
    return true;
  }

  // Dijkstra over movement costs: forest and hills cost 2, water is a wall
  // (unless you are Drowned). Returns map key -> {cost, from}.
  function movementRange(map, waterline, unit, units) {
    var occupied = {};
    units.forEach(function (u) { if (u.hp > 0 && u !== unit) occupied[key(u.x, u.y)] = u; });
    var best = {};
    var start = key(unit.x, unit.y);
    best[start] = { x: unit.x, y: unit.y, cost: 0, from: null };
    var frontier = [best[start]];
    while (frontier.length) {
      frontier.sort(function (a, b) { return a.cost - b.cost; });
      var cur = frontier.shift();
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var i = 0; i < dirs.length; i++) {
        var nx = cur.x + dirs[i][0], ny = cur.y + dirs[i][1];
        if (!inBounds(nx, ny)) continue;
        var occ = occupied[key(nx, ny)];
        if (occ && occ.side !== unit.side) continue; // cannot pass through enemies
        if (!passable(map, waterline, nx, ny, unit)) continue;
        var step = TERRAIN[tileAt(map, nx, ny).terrain].move;
        if (step >= 99) step = 2; // swimmers pay 2 in floodwater
        var cost = cur.cost + step;
        if (cost > unit.move) continue;
        var k = key(nx, ny);
        if (!best[k] || cost < best[k].cost) {
          best[k] = { x: nx, y: ny, cost: cost, from: key(cur.x, cur.y) };
          frontier.push(best[k]);
        }
      }
    }
    // Final tiles must be unoccupied.
    Object.keys(best).forEach(function (k) {
      if (occupied[k] && k !== start) delete best[k];
    });
    return best;
  }

  function pathTo(range, x, y) {
    var path = [], k = key(x, y);
    while (k && range[k]) {
      path.unshift({ x: range[k].x, y: range[k].y });
      k = range[k].from;
    }
    return path;
  }

  // Tiles a unit could attack from (x, y): Manhattan band, +1 max range
  // from high ground (hill / beacon) for ranged roles.
  function attackTiles(map, unit, x, y) {
    var here = tileAt(map, x, y);
    var maxR = unit.maxR + (here && TERRAIN[here.terrain].high && unit.maxR > 1 ? 1 : 0);
    var out = [];
    for (var ty = 0; ty < H; ty++) {
      for (var tx = 0; tx < W; tx++) {
        var d = Math.abs(tx - x) + Math.abs(ty - y);
        if (d >= unit.minR && d <= maxR) out.push({ x: tx, y: ty });
      }
    }
    return out;
  }

  function canAttackFrom(map, unit, x, y, target) {
    var d = Math.abs(target.x - x) + Math.abs(target.y - y);
    var here = tileAt(map, x, y);
    var maxR = unit.maxR + (here && TERRAIN[here.terrain].high && unit.maxR > 1 ? 1 : 0);
    return d >= unit.minR && d <= maxR;
  }

  window.TB = window.TB || {};
  window.TB.board = {
    W: W, H: H, TERRAIN: TERRAIN, key: key, inBounds: inBounds, dist: dist,
    generateMap: generateMap, tileAt: tileAt, isFlooded: isFlooded,
    floodsNextTurn: floodsNextTurn, passable: passable,
    movementRange: movementRange, pathTo: pathTo,
    attackTiles: attackTiles, canAttackFrom: canAttackFrom
  };
})();
