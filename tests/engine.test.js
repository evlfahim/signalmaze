import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, mulberry32, hashSeed, formatTime, bestTimeKey } from '../src/engine.js';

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

import { interferenceAt, blockedCells, solvePath, zoneActive } from '../src/engine.js';

test('interference zones are seeded and stable', () => {
  const a = createGame('2026-12-01');
  const b = createGame('2026-12-01');
  const za = interferenceAt(a, 0);
  const zb = interferenceAt(b, 0);
  assert.deepEqual(a.zones, b.zones);
  assert.deepEqual(za, zb);
});

test('interference changes the solvable path over time', () => {
  const g = createGame('2026-12-01', { size: 15 });
  const paths = new Set();
  for (let t = 0; t < 20; t += 0.5) {
    const p = solvePath(g, t);
    paths.add(p ? p.map(c => c.x + ',' + c.y).join('|') : 'null');
  }
  assert.ok(paths.size > 1, 'expected interference to change the path over time');
});

test('blocked cells are inside block zones', () => {
  const g = createGame('2026-12-01', { size: 15 });
  for (let t = 0; t < 20; t += 0.5) {
    const blocked = blockedCells(g, t);
    for (const key of blocked) {
      const [x, y] = key.split(',').map(Number);
      const inZone = g.zones.some(z => z.type === 'block' && zoneActive(z, t) && x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h);
      assert.ok(inZone);
    }
  }
});

import { step, DIRS } from '../src/engine.js';

test('step moves player and increments steps', () => {
  const g = createGame('2026-12-01', { size: 15 });
  const start = { ...g.player };
  const res = step(g, 'e', 0);
  // either moved or blocked by wall; if moved, position changed
  if (res.moved) {
    assert.equal(g.player.x, start.x + 1);
    assert.equal(g.steps, 1);
  } else {
    assert.ok(['wall', 'blocked'].includes(res.reason));
  }
});

test('solution exists and is reachable via BFS path', () => {
  const g = createGame('2026-12-01', { size: 15 });
  const path = solvePath(g, 0);
  assert.ok(path, 'expected a path');
  const last = path[path.length - 1];
  assert.equal(last.x, g.exit.x);
  assert.equal(last.y, g.exit.y);
  // walk the path with step()
  const g2 = createGame('2026-12-01', { size: 15 });
  for (let i = 1; i < path.length; i++) {
    const dx = path[i].x - path[i - 1].x;
    const dy = path[i].y - path[i - 1].y;
    const dir = dx === 1 ? 'e' : dx === -1 ? 'w' : dy === 1 ? 's' : 'n';
    const r = step(g2, dir, 0);
    assert.ok(r.moved, `step ${i} failed: ${r.reason}`);
  }
  assert.equal(g2.player.x, g2.exit.x);
  assert.equal(g2.player.y, g2.exit.y);
  assert.equal(g2.status, 'won');
});

test('step rejects invalid direction and finished game', () => {
  const g = createGame('2026-12-01', { size: 15 });
  assert.equal(step(g, 'x', 0).reason, 'bad-dir');
  g.status = 'won';
  assert.equal(step(g, 'e', 0).reason, 'finished');
});

import { todaySeed, resolveSeed, shareUrl } from '../src/engine.js';

test("today's seed is stable for a given date", () => {
  const d = new Date(2026, 11, 1); // local date
  assert.equal(todaySeed(d), '2026-12-01');
  assert.equal(todaySeed(d), todaySeed(new Date(2026, 11, 1)));
});

test('resolveSeed uses ?seed= override when present', () => {
  assert.equal(resolveSeed('custom-seed', new Date(2026, 11, 1)), 'custom-seed');
});

test('resolveSeed falls back to today date string', () => {
  const d = new Date(2026, 11, 1);
  assert.equal(resolveSeed(null, d), '2026-12-01');
  assert.equal(resolveSeed('', d), '2026-12-01');
  assert.equal(resolveSeed('   ', d), '2026-12-01');
});

test('createGame with today seed is deterministic', () => {
  const a = createGame(todaySeed(new Date(2026, 11, 1)));
  const b = createGame(todaySeed(new Date(2026, 11, 1)));
  assert.deepEqual(a.grid, b.grid);
});

test('formatTime renders m:ss', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(61000), '1:01');
  assert.equal(formatTime(-5), '0:00');
});

test('bestTimeKey is seed-scoped', () => {
  assert.equal(bestTimeKey('2026-12-01'), 'signalmaze:best:2026-12-01');
  assert.notEqual(bestTimeKey('a'), bestTimeKey('b'));
});

test('shareUrl builds a seed-bearing URL', () => {
  assert.equal(shareUrl('2026-12-01', 'https://example.com/'), 'https://example.com/?seed=2026-12-01');
  assert.equal(shareUrl('a b', 'https://example.com/?x=1'), 'https://example.com/?x=1&seed=a%20b');
});

test('share link round-trips through resolveSeed', () => {
  const url = shareUrl('2026-12-01', 'https://example.com/index.html');
  const params = new URLSearchParams(url.split('?')[1]);
  assert.equal(resolveSeed(params.get('seed')), '2026-12-01');
});
