// SignalMaze UI shell — thin canvas renderer over the engine.
import { createGame, step } from './engine.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? new Date().toISOString().slice(0, 10);
const game = createGame(seed);

const label = document.getElementById('seed-label');
if (label) label.textContent = `Daily seed: ${game.seed}`;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const stepsEl = document.getElementById('steps');
const timerEl = document.getElementById('timer');

const startTime = performance.now();
let elapsed = 0;

function fmtTime(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function render() {
  const size = game.size;
  const cell = Math.floor(canvas.width / size);
  ctx.fillStyle = '#161b22';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // walls
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = game.grid[y][x];
      const px = x * cell, py = y * cell;
      if (c.n) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + cell, py); ctx.stroke(); }
      if (c.w) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + cell); ctx.stroke(); }
      if (c.s && y === size - 1) { ctx.beginPath(); ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); ctx.stroke(); }
      if (c.e && x === size - 1) { ctx.beginPath(); ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); ctx.stroke(); }
    }
  }
  // exit
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(game.exit.x * cell + 4, game.exit.y * cell + 4, cell - 8, cell - 8);
  // trail
  if (game.trail) {
    ctx.fillStyle = 'rgba(251,191,36,0.5)';
    for (const p of game.trail) ctx.fillRect(p.x * cell + cell / 2 - 2, p.y * cell + cell / 2 - 2, 4, 4);
  }
  // player
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(game.player.x * cell + cell / 2, game.player.y * cell + cell / 2, cell / 3, 0, Math.PI * 2);
  ctx.fill();
  if (stepsEl) stepsEl.textContent = `Steps: ${game.steps}`;
  if (timerEl) timerEl.textContent = `Time: ${fmtTime(elapsed)}`;
}

function move(dir) {
  const t = (performance.now() - startTime) / 1000;
  const res = step(game, dir, t);
  if (res.moved) render();
}

const keyMap = { ArrowUp: 'n', w: 'n', W: 'n', ArrowDown: 's', s: 's', S: 's', ArrowLeft: 'w', a: 'w', A: 'w', ArrowRight: 'e', d: 'e', D: 'e' };
window.addEventListener('keydown', (e) => {
  const dir = keyMap[e.key];
  if (!dir) return;
  e.preventDefault();
  move(dir);
});

// touch swipe
let touchStart = null;
canvas.addEventListener('touchstart', (e) => {
  const t = e.changedTouches[0];
  touchStart = { x: t.clientX, y: t.clientY };
}, { passive: true });
canvas.addEventListener('touchend', (e) => {
  if (!touchStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.clientX;
  const dy = t.clientY - touchStart.clientY;
  touchStart = null;
  if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n'));
}, { passive: true });

// click/tap on canvas: move toward tap direction
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const cell = rect.width / game.size;
  const cx = (e.clientX - rect.left) / cell;
  const cy = (e.clientY - rect.top) / cell;
  const dx = cx - (game.player.x + 0.5);
  const dy = cy - (game.player.y + 0.5);
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n'));
});

function loop() {
  if (game.status === 'playing') elapsed = performance.now() - startTime;
  render();
  requestAnimationFrame(loop);
}
render();
loop();
