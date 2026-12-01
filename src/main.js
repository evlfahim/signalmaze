// SignalMaze UI shell — thin canvas renderer over the engine.
import { createGame, step, interferenceAt, zoneActive, wallOpen, blockedCells, resolveSeed, formatTime, bestTimeKey, shareUrl } from './engine.js';

const params = new URLSearchParams(location.search);
const seed = resolveSeed(params.get('seed'));
const game = createGame(seed);

const label = document.getElementById('seed-label');
if (label) label.textContent = `Daily seed: ${game.seed}`;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const stepsEl = document.getElementById('steps');
const timerEl = document.getElementById('timer');
const zoneEl = document.getElementById('zones');
const bestEl = document.getElementById('best');
const overlay = document.getElementById('win-overlay');
const winStats = document.getElementById('win-stats');
const restartBtn = document.getElementById('restart');
const shareBtn = document.getElementById('share');
const confettiCanvas = document.getElementById('confetti');
const confettiCtx = confettiCanvas ? confettiCanvas.getContext('2d') : null;

function loadBest() {
  try { const v = localStorage.getItem(bestTimeKey(game.seed)); return v ? Number(v) : null; } catch { return null; }
}
function saveBest(ms) {
  try { localStorage.setItem(bestTimeKey(game.seed), String(ms)); } catch {}
}
let best = loadBest();
let won = false;
let confetti = [];

function fmt(ms) { return formatTime(ms); }

function showWin() {
  if (won) return;
  won = true;
  const isRecord = best === null || elapsed < best;
  if (isRecord) { best = elapsed; saveBest(elapsed); }
  if (winStats) winStats.textContent = `${fmt(elapsed)} · ${game.steps} steps${isRecord ? ' · New best!' : ''}`;
  if (overlay) overlay.classList.add('show');
  spawnConfetti();
}

function spawnConfetti() {
  if (!confettiCtx) return;
  const dpr = window.devicePixelRatio || 1;
  confettiCanvas.width = confettiCanvas.clientWidth * dpr;
  confettiCanvas.height = confettiCanvas.clientHeight * dpr;
  confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const w = confettiCanvas.clientWidth, h = confettiCanvas.clientHeight;
  const colors = ['#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ef4444', '#facc15'];
  confetti = Array.from({ length: 120 }, () => ({
    x: Math.random() * w, y: -10 - Math.random() * h * 0.3,
    vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3,
    size: 4 + Math.random() * 5, color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
  }));
  requestAnimationFrame(drawConfetti);
}
function drawConfetti() {
  if (!confettiCtx || !confetti.length) return;
  const w = confettiCanvas.clientWidth, h = confettiCanvas.clientHeight;
  confettiCtx.clearRect(0, 0, w, h);
  confetti = confetti.filter(p => p.y < h + 20);
  for (const p of confetti) {
    p.x += p.vx; p.y += p.vy; p.rot += p.vr;
    confettiCtx.save();
    confettiCtx.translate(p.x, p.y);
    confettiCtx.rotate(p.rot);
    confettiCtx.fillStyle = p.color;
    confettiCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
    confettiCtx.restore();
  }
  if (confetti.length) requestAnimationFrame(drawConfetti);
}

function restart() {
  location.reload();
}
if (restartBtn) restartBtn.addEventListener('click', restart);

function shareLink() {
  const url = shareUrl(game.seed, location.origin + location.pathname);
  const done = () => {
    if (shareBtn) { shareBtn.textContent = 'Copied!'; setTimeout(() => { shareBtn.textContent = 'Share link'; }, 1500); }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
  } else {
    fallbackCopy(url, done);
  }
}
function fallbackCopy(text, done) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); done(); } catch {}
  document.body.removeChild(ta);
}
if (shareBtn) shareBtn.addEventListener('click', shareLink);

const startTime = performance.now();
let elapsed = 0;

// Crisp rendering on high-DPI displays.
function fitCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const cssSize = Math.min(canvas.clientWidth || 640, 640);
  canvas.width = Math.round(cssSize * dpr);
  canvas.height = Math.round(cssSize * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function render() {
  const t = (performance.now() - startTime) / 1000;
  const size = game.size;
  const cssW = canvas.width / (window.devicePixelRatio || 1);
  const cell = cssW / size;

  // background
  ctx.fillStyle = '#161b22';
  ctx.fillRect(0, 0, cssW, cssW);

  // interference zones (under walls)
  const zones = interferenceAt(game, t);
  const allZones = game.zones ?? interferenceAt(game, t);
  // draw all zones faintly, active ones strongly
  const zonesAll = game.zones || [];
  for (const z of zonesAll) {
    const active = zoneActive(z, t);
    ctx.fillStyle = z.type === 'block'
      ? (active ? 'rgba(239,68,68,0.28)' : 'rgba(239,68,68,0.08)')
      : (active ? 'rgba(168,85,247,0.28)' : 'rgba(168,85,247,0.08)');
    ctx.fillRect(z.x * cell, z.y * cell, z.w * cell, z.h * cell);
    ctx.strokeStyle = z.type === 'block'
      ? (active ? 'rgba(239,68,68,0.8)' : 'rgba(239,68,68,0.25)')
      : (active ? 'rgba(168,85,247,0.8)' : 'rgba(168,85,247,0.25)');
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(z.x * cell + 1, z.y * cell + 1, z.w * cell - 2, z.h * cell - 2);
    ctx.setLineDash([]);
  }

  // walls (honoring shift zones)
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x * cell, py = y * cell;
      if (!wallOpen(game, x, y, 'n', t)) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + cell, py); ctx.stroke(); }
      if (!wallOpen(game, x, y, 'w', t)) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + cell); ctx.stroke(); }
      if (y === size - 1 && !wallOpen(game, x, y, 's', t)) { ctx.beginPath(); ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); ctx.stroke(); }
      if (x === size - 1 && !wallOpen(game, x, y, 'e', t)) { ctx.beginPath(); ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); ctx.stroke(); }
    }
  }
  // draw interior south/east walls once (from neighbor's perspective)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x * cell, py = y * cell;
      if (y < size - 1 && !wallOpen(game, x, y, 's', t)) { ctx.beginPath(); ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); ctx.stroke(); }
      if (x < size - 1 && !wallOpen(game, x, y, 'e', t)) { ctx.beginPath(); ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); ctx.stroke(); }
    }
  }

  // blocked cells hatch
  const blocked = blockedCells(game, t);
  ctx.fillStyle = 'rgba(239,68,68,0.35)';
  for (const key of blocked) {
    const [bx, by] = key.split(',').map(Number);
    ctx.fillRect(bx * cell + 2, by * cell + 2, cell - 4, cell - 4);
  }

  // exit
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(game.exit.x * cell + cell / 2, game.exit.y * cell + cell / 2, cell / 3, 0, Math.PI * 2);
  ctx.fill();

  // trail
  if (game.trail) {
    ctx.fillStyle = 'rgba(251,191,36,0.55)';
    for (const p of game.trail) {
      ctx.beginPath();
      ctx.arc(p.x * cell + cell / 2, p.y * cell + cell / 2, cell / 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // player
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(game.player.x * cell + cell / 2, game.player.y * cell + cell / 2, cell / 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff7ed';
  ctx.lineWidth = 2;
  ctx.stroke();

  // HUD
  if (stepsEl) stepsEl.textContent = `Steps: ${game.steps}`;
  if (timerEl) timerEl.textContent = `Time: ${fmt(elapsed)}`;
  if (zoneEl) zoneEl.textContent = `Zones active: ${zones.length}`;
  if (bestEl) bestEl.textContent = best !== null ? `Best: ${fmt(best)}` : 'Best: —';
}

function move(dir) {
  const t = (performance.now() - startTime) / 1000;
  const res = step(game, dir, t);
  if (res.moved) {
    if (game.status === 'won') showWin();
    render();
  }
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

window.addEventListener('resize', () => { fitCanvas(); render(); });
fitCanvas();
render();
loop();
