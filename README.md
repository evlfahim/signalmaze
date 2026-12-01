# SignalMaze

A browser maze where signal interference zones scramble walls and paths each day, forcing the player to reroute from a daily seed.

Same seed = same maze for everyone. By default the seed is today's date, so everyone gets the same maze each day; you can override it with `?seed=`.

## How to run

No build step, no dependencies. Any static server works:

```sh
python3 -m http.server 8080
# then open http://localhost:8080
```

Or just open `index.html` in a browser (some browsers restrict ES modules over `file://`, so the server is recommended).

## How to play

- Reach the exit (bottom-right) from the start (top-left).
- Move with **arrow keys / WASD**, **touch swipe**, or **click/tap a direction**.
- **Interference zones** appear on a timer:
  - **Block zones** (red) temporarily block cells — you cannot enter them while active.
  - **Shift zones** (purple) toggle a wall while active — walls move, so paths change.
- The HUD shows your step count, timer, active zone count, and your best time for this seed (stored in `localStorage`).
- When you win, a confetti burst and overlay show your final time and steps, with a "New best!" badge if you beat your previous record.
- Use **Share link** to copy a URL with `?seed=` — opening it reloads the same maze.

## Development

```sh
npm test          # unit tests (node --test tests/*.test.js)
npm run test:e2e  # browser smoke test (Playwright; needs `npx playwright install chromium` once)
npm run test:all  # both
```

The e2e smoke test (`scripts/browser-check.mjs`) serves the app locally, loads it in headless Chromium, and verifies: canvas renders, the share button copies the `?seed=` URL, the maze is solvable via keyboard input, the win overlay appears, and confetti draws.

## Wrapping the engine as a plugin

All game logic lives in a dependency-free engine module, `src/engine.js`. The browser UI (`src/main.js`) is a thin shell around it, so you can wrap the engine as a browser extension, a VS Code webview, or a Node CLI by importing the engine and swapping the renderer.

```js
import {
  createGame, step, interferenceAt, solvePath,
  todaySeed, resolveSeed, formatTime, bestTimeKey, shareUrl,
  blockedCells, shiftedWalls, wallOpen,
} from './src/engine.js';

const seed = resolveSeed(new URLSearchParams(location.search).get('seed'));
const game = createGame(seed);
const startTime = performance.now();

// advance the game — t is in SECONDS (e.g. (performance.now() - startTime) / 1000)
const t = (performance.now() - startTime) / 1000;
step(game, 'right', t);

// inspect interference at time t (seconds)
const activeZones = interferenceAt(game, t);
const blocked = blockedCells(game, t);
const shifted = shiftedWalls(game, t);

// find a solution honoring interference
const path = solvePath(game, t);
```

Key API:

- `createGame(seed, opts?)` — build a game (maze + zones) from a seed string.
- `step(game, dir, t)` — move the player; `t` is in **seconds** (e.g. `(performance.now() - startTime) / 1000`); returns the result and updates trail/steps/win state.
- `interferenceAt(game, t)` — zones active at time `t` (**seconds**); use `blockedCells(game, t)` and `shiftedWalls(game, t)` for the resulting blocked cells and toggled walls.
- `solvePath(game, t)` — BFS solution path honoring interference at `t` (**seconds**), or `null` if the exit is blocked at that time.
- `todaySeed()` / `resolveSeed(param)` — daily seed logic with `?seed=` override.
- `formatTime(ms)` / `bestTimeKey(seed)` — scoring helpers.
- `shareUrl(seed, base)` — shareable URL with the seed encoded.

To build a plugin: import `src/engine.js`, keep your own renderer (canvas, DOM, terminal, etc.), and drive `step()`/`interferenceAt()` from your UI's input and timer loop. The engine has no DOM or browser dependencies, so it runs in Node as well.
