import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, mulberry32, hashSeed } from '../src/engine.js';

test('createGame returns a game object with the seed', () => {
  const g = createGame('2025-01-01');
  assert.equal(g.seed, '2025-01-01');
  assert.equal(g.status, 'playing');
});

test('mulberry32 is deterministic', () => {
  const a = mulberry32(42), b = mulberry32(42);
  for (let i = 0; i < 10; i++) assert.equal(a(), b());
});

test('hashSeed is deterministic and differs across strings', () => {
  assert.equal(hashSeed('a'), hashSeed('a'));
  assert.notEqual(hashSeed('a'), hashSeed('b'));
});

test('same seed yields identical maze', () => {
  const a = createGame('2026-12-01');
  const b = createGame('2026-12-01');
  assert.deepEqual(a.grid, b.grid);
});

test('different seeds yield different mazes', () => {
  const a = createGame('seed-a');
  const b = createGame('seed-b');
  assert.notDeepEqual(a.grid, b.grid);
});

test('maze has a connected path from start to exit (BFS)', () => {
  const g = createGame('2026-12-01', { size: 15 });
  const seen = new Set(['0,0']);
  const q = [[0, 0]];
  while (q.length) {
    const [x, y] = q.shift();
    if (x === g.exit.x && y === g.exit.y) return;
    const cell = g.grid[y][x];
    const dirs = [];
    if (!cell.n) dirs.push([x, y - 1]);
    if (!cell.e) dirs.push([x + 1, y]);
    if (!cell.s) dirs.push([x, y + 1]);
    if (!cell.w) dirs.push([x - 1, y]);
    for (const [nx, ny] of dirs) {
      if (nx < 0 || ny < 0 || nx >= g.size || ny >= g.size) continue;
      const k = nx + ',' + ny;
      if (!seen.has(k)) { seen.add(k); q.push([nx, ny]); }
    }
  }
  assert.fail('exit unreachable');
});
