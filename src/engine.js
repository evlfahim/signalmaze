// SignalMaze core engine — dependency-free, renderer-agnostic.
// API: createGame(seed), step(game, dir, t), interferenceAt(game, t)
// NOTE: all time arguments (t) are in SECONDS, not milliseconds.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Recursive backtracker (iterative to avoid stack overflow).
// Grid is `size` x `size` cells; each cell tracks its own walls.
export function generateMaze(size, rng) {
  const cells = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      row.push({ x, y, visited: false, n: true, e: true, s: true, w: true });
    }
    cells.push(row);
  }
  const stack = [cells[0][0]];
  cells[0][0].visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const neighbors = [];
    if (cur.y > 0 && !cells[cur.y - 1][cur.x].visited) neighbors.push({ nx: cur.x, ny: cur.y - 1, dir: 'n' });
    if (cur.x < size - 1 && !cells[cur.y][cur.x + 1].visited) neighbors.push({ nx: cur.x + 1, ny: cur.y, dir: 'e' });
    if (cur.y < size - 1 && !cells[cur.y + 1][cur.x].visited) neighbors.push({ nx: cur.x, ny: cur.y + 1, dir: 's' });
    if (cur.x > 0 && !cells[cur.y][cur.x - 1].visited) neighbors.push({ nx: cur.x - 1, ny: cur.y, dir: 'w' });
    if (!neighbors.length) { stack.pop(); continue; }
    const pick = neighbors[Math.floor(rng() * neighbors.length)];
    const next = cells[pick.ny][pick.nx];
    if (pick.dir === 'n') { cur.n = false; next.s = false; }
    if (pick.dir === 'e') { cur.e = false; next.w = false; }
    if (pick.dir === 's') { cur.s = false; next.n = false; }
    if (pick.dir === 'w') { cur.w = false; next.e = false; }
    next.visited = true;
    stack.push(next);
  }
  // Strip visited flags for a clean, serializable grid.
  return cells.map(row => row.map(({ visited, ...cell }) => cell));
}

export function createGame(seed, opts = {}) {
  const size = opts.size ?? 21;
  const rng = mulberry32(typeof seed === 'number' ? seed : hashSeed(String(seed)));
  const grid = generateMaze(size, rng);
  return {
    seed: String(seed),
    size,
    rng,
    grid,
    player: { x: 0, y: 0 },
    exit: { x: size - 1, y: size - 1 },
    steps: 0,
    status: 'playing',
  };
}

export const DIRS = {
  n: { dx: 0, dy: -1, wall: 'n', opp: 's' },
  e: { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  s: { dx: 0, dy: 1, wall: 's', opp: 'n' },
  w: { dx: -1, dy: 0, wall: 'w', opp: 'e' },
};

export function step(game, dir, t = 0) {
  if (game.status !== 'playing') return { moved: false, reason: 'finished' };
  const d = DIRS[dir];
  if (!d) return { moved: false, reason: 'bad-dir' };
  const nx = game.player.x + d.dx;
  const ny = game.player.y + d.dy;
  if (nx < 0 || ny < 0 || nx >= game.size || ny >= game.size) return { moved: false, reason: 'bounds' };
  if (blockedCells(game, t).has(nx + ',' + ny)) return { moved: false, reason: 'blocked' };
  if (!wallOpen(game, game.player.x, game.player.y, d.wall, t)) return { moved: false, reason: 'wall' };
  if (!wallOpen(game, nx, ny, d.opp, t)) return { moved: false, reason: 'wall' };
  game.player.x = nx;
  game.player.y = ny;
  game.steps += 1;
  if (!game.trail) game.trail = [{ x: 0, y: 0 }];
  game.trail.push({ x: nx, y: ny });
  if (nx === game.exit.x && ny === game.exit.y) game.status = 'won';
  return { moved: true, x: nx, y: ny };
}

// --- Interference zones ---
// Zones are seeded from the game RNG (after maze gen) so they are stable per seed.
// Each zone is either 'block' (cells inside are blocked while active) or
// 'shift' (walls inside the rect are toggled while active).
// A zone is active when ((t + phase) % period) < period * duty.

export function generateZones(game, count = 3) {
  const rng = mulberry32(hashSeed(game.seed + ':zones'));
  const zones = [];
  const size = game.size;
  for (let i = 0; i < count; i++) {
    const w = 2 + Math.floor(rng() * 3);
    const h = 2 + Math.floor(rng() * 3);
    const x = 1 + Math.floor(rng() * (size - w - 2));
    const y = 1 + Math.floor(rng() * (size - h - 2));
    const type = rng() < 0.5 ? 'block' : 'shift';
    const period = 6 + Math.floor(rng() * 8); // seconds
    const phase = Math.floor(rng() * period);
    const duty = 0.5;
    const zone = { x, y, w, h, type, period, phase, duty };
    if (type === 'shift') {
      const wx = x + Math.floor(rng() * w);
      const wy = y + Math.floor(rng() * h);
      const wd = ['n', 'e', 's', 'w'][Math.floor(rng() * 4)];
      zone.wallKey = wx + ',' + wy + ',' + wd;
    }
    zones.push(zone);
  }
  return zones;
}

export function zoneActive(zone, t) {
  const local = ((t + zone.phase) % zone.period + zone.period) % zone.period;
  return local < zone.period * zone.duty;
}

export function interferenceAt(game, t) {
  if (!game.zones) game.zones = generateZones(game);
  return game.zones.filter(z => zoneActive(z, t));
}

export function blockedCells(game, t) {
  const blocked = new Set();
  for (const z of interferenceAt(game, t)) {
    if (z.type !== 'block') continue;
    for (let y = z.y; y < z.y + z.h; y++) {
      for (let x = z.x; x < z.x + z.w; x++) blocked.add(x + ',' + y);
    }
  }
  return blocked;
}

// Wall key: 'x,y,dir' where dir is one of n/e/s/w (wall on that side of cell).
export function shiftedWalls(game, t) {
  const shifted = new Set();
  for (const z of interferenceAt(game, t)) {
    if (z.type !== 'shift') continue;
    shifted.add(z.wallKey);
  }
  return shifted;
}

// Effective wall state for a cell at time t (shift zones toggle walls).
export function wallOpen(game, x, y, dir, t) {
  const cell = game.grid[y][x];
  const key = x + ',' + y + ',' + dir;
  const base = !cell[dir];
  const shifted = shiftedWalls(game, t).has(key);
  return shifted ? !base : base;
}

// BFS path from player to exit, honoring interference at time t.
// Returns an array of {x, y} cells (player -> exit), or null if the exit is
// unreachable at time t (blocked cells or shifted walls seal every route).
export function solvePath(game, t = 0) {
  const blocked = blockedCells(game, t);
  const start = { x: game.player.x, y: game.player.y };
  const exit = game.exit;
  const seen = new Set([start.x + ',' + start.y]);
  const q = [{ x: start.x, y: start.y, path: [{ x: start.x, y: start.y }] }];
  while (q.length) {
    const cur = q.shift();
    if (cur.x === exit.x && cur.y === exit.y) return cur.path;
    const cell = game.grid[cur.y][cur.x];
    const dirs = [];
    if (wallOpen(game, cur.x, cur.y, 'n', t)) dirs.push([cur.x, cur.y - 1]);
    if (wallOpen(game, cur.x, cur.y, 'e', t)) dirs.push([cur.x + 1, cur.y]);
    if (wallOpen(game, cur.x, cur.y, 's', t)) dirs.push([cur.x, cur.y + 1]);
    if (wallOpen(game, cur.x, cur.y, 'w', t)) dirs.push([cur.x - 1, cur.y]);
    for (const [nx, ny] of dirs) {
      if (nx < 0 || ny < 0 || nx >= game.size || ny >= game.size) continue;
      const k = nx + ',' + ny;
      if (seen.has(k) || blocked.has(k)) continue;
      // also require the neighbor's opposite wall open
      const opp = { n: 's', e: 'w', s: 'n', w: 'e' };
      const dir = nx === cur.x + 1 ? 'e' : nx === cur.x - 1 ? 'w' : ny === cur.y + 1 ? 's' : 'n';
      if (!wallOpen(game, nx, ny, opp[dir], t)) continue;
      seen.add(k);
      q.push({ x: nx, y: ny, path: [...cur.path, { x: nx, y: ny }] });
    }
  }
  return null;
}

// --- Daily seed logic ---
// Default seed is the local date string (YYYY-MM-DD). ?seed= overrides it.

export function todaySeed(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function resolveSeed(param, date = new Date()) {
  if (param && String(param).trim()) return String(param).trim();
  return todaySeed(date);
}

// --- Scoring helpers ---

export function formatTime(ms) {
  const s = Math.floor(Math.max(0, ms) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function bestTimeKey(seed) {
  return `signalmaze:best:${seed}`;
}

// --- Share link ---

export function shareUrl(seed, base = '') {
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}seed=${encodeURIComponent(seed)}`;
}
