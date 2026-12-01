import { chromium } from 'playwright';
import { createGame, solvePath } from '../src/engine.js';
import { spawn } from 'child_process';

const server = spawn('python3', ['-m', 'http.server', '8123'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto('http://127.0.0.1:8123/?seed=smoke-test', { waitUntil: 'networkidle' });
await page.waitForTimeout(500);

// 1. canvas renders non-background pixels
const render = await page.evaluate(() => {
  const c = document.getElementById('game');
  const ctx = c.getContext('2d');
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let nonBg = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (!(d[i] < 30 && d[i+1] < 30 && d[i+2] < 30)) nonBg++;
  }
  return { w: c.width, h: c.height, nonBg };
});
console.log('canvas:', JSON.stringify(render));

// 2. share button copies URL
await page.evaluate(() => {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__clip = t; } }, configurable: true });
});
await page.click('#share');
await page.waitForTimeout(300);
const clip = await page.evaluate(() => window.__clip);
const shareLabel = await page.textContent('#share');
console.log('clipboard:', clip, '| button:', shareLabel);

// 3. play to win via BFS path
const game = createGame('smoke-test');
const path = solvePath(game, 0);
console.log('path length:', path ? path.length : null);
const keyFor = { '0,-1': 'ArrowUp', '0,1': 'ArrowDown', '-1,0': 'ArrowLeft', '1,0': 'ArrowRight' };
for (let i = 1; i < (path || []).length; i++) {
  const dx = path[i].x - path[i-1].x, dy = path[i].y - path[i-1].y;
  await page.keyboard.press(keyFor[dx + ',' + dy]);
  await page.waitForTimeout(15);
}
await page.waitForTimeout(100);
const overlayShown = await page.evaluate(() => document.getElementById('win-overlay').classList.contains('show'));
const winStats = await page.textContent('#win-stats').catch(() => null);
const confettiDrawn = await page.evaluate(() => new Promise(res => {
  requestAnimationFrame(() => {
    const c = document.getElementById('confetti');
    const ctx = c.getContext('2d');
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i+3] > 0) n++;
    res(n);
  });
}));
console.log('win overlay:', overlayShown, '| stats:', winStats, '| confetti px:', confettiDrawn);

console.log('errors:', errors.length ? errors : 'none');
const failures = [];
if (errors.length) failures.push('page errors: ' + errors.join('; '));
if (!render.nonBg) failures.push('canvas rendered nothing');
if (!clip || !clip.includes('seed=smoke-test')) failures.push('clipboard missing seed URL: ' + clip);
if (!overlayShown) failures.push('win overlay not shown');
if (!confettiDrawn) failures.push('confetti not drawn');
await browser.close();
server.kill();
if (failures.length) { console.error('SMOKE FAIL:', failures.join(' | ')); process.exit(1); }
console.log('SMOKE PASS');
process.exit(0);
