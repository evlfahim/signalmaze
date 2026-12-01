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
