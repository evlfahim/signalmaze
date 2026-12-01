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

export function createGame(seed, opts = {}) {
  const size = opts.size ?? 21;
  const rng = mulberry32(typeof seed === 'number' ? seed : hashSeed(String(seed)));
  return {
    seed: String(seed),
    size,
    rng,
    // maze grid filled in step 2
    grid: null,
    player: { x: 0, y: 0 },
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
