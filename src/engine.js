// SignalMaze core engine — dependency-free, renderer-agnostic.
// API: createGame(seed), step(game, dir), interferenceAt(game, t)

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

export function step(game, dir) {
  // movement implemented in step 4
  return game;
}

export function interferenceAt(game, t) {
  // interference zones implemented in step 3
  return [];
}
