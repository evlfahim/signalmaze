# SignalMaze

A browser maze where signal interference zones scramble walls and paths each day, forcing the player to reroute from a daily seed.

![SignalMaze desktop](docs/screenshots/desktop.png)

Same seed = same maze for everyone. By default the seed is today's date, so everyone gets the same maze each day; you can override it with `?seed=`.

## Why SignalMaze?

| | Astray | Maze-game (richenyunqi) | maze-game (knightyun) | maze (pblinux) | **SignalMaze** |
|---|---|---|---|---|---|
| Daily seeded maze | – | – | – | – | ✅ |
| Interference zones (timed block/shift) | – | – | – | – | ✅ |
| Single-page web app, no install | ✅ | ✅ | ✅ | ✅ | ✅ |
| Full game loop (steps, timer, best time, win state) | – | – | – | – | ✅ |
| Shareable daily seed link | – | – | – | – | ✅ |
| Plugin-ready engine (dependency-free core) | – | – | – | – | ✅ |

## Features

- **Daily seeded generation** — same seed = same maze for everyone; seed from the date by default, `?seed=` override.
- **Interference zones** — seeded zones that appear on a timer: red **block** zones temporarily block cells; purple **shift** zones toggle a wall, moving paths.
- **Controls** — arrow keys / WASD, touch swipe, or click/tap a direction; path trail and step counter.
- **Scoring** — timer, best time per seed in `localStorage`, win overlay with confetti and a "New best!" badge.
- **Share link** — copy a URL with `?seed=`; opening it reloads the same maze.
- **Plugin-ready core** — all logic in a dependency-free `src/engine.js`; the browser UI is a thin shell.
- **Responsive canvas** — no build step, no dependencies.

![SignalMaze mobile](docs/screenshots/mobile.png)

## Install and run

No build step, no dependencies. Any static server works:

```sh
python3 -m http.server 8080
# then open http://localhost:8080
```

Or just open `index.html` in a browser (some browsers restrict ES modules over `file://`, so the server is recommended).

## How to play

- Reach the exit (bottom-right) from the start (top-left).
- Move with **arrow keys / WASD**, **touch swipe**, or **click/tap a direction**.
- Watch the interference zones — they change on a timer, so a route that works now may not later.
- The HUD shows steps, timer, active zone count, and your best time for this seed.
- Use **Share link** to copy the URL with `?seed=`.

## Tests

```sh
npm test          # unit tests (node --test tests/*.test.js)
npm run test:e2e  # browser smoke test (Playwright; needs `npx playwright install chromium` once)
npm run test:all  # both
```

The e2e smoke test (`scripts/browser-check.mjs`) serves the app locally, loads it in headless Chromium, and verifies: canvas renders, the share button copies the `?seed=` URL, the maze is solvable via keyboard input, the win overlay appears, and confetti draws.

## Becoming a plugin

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
// path is an array of {x, y} cells, or `null` if the exit is unreachable at time t
// (e.g. a block zone covers the exit or a wall shift seals the only route).
// Always handle the null case — do not assume a path exists:
if (path) {
  // draw/follow the path
} else {
  // no solution right now — retry at a later t, or show "blocked"
}
```

> **Important:** `solvePath()` can return `null`. Interference zones are time-varying, so at some instants the exit is unreachable (blocked cells or shifted walls seal every route). Treat `null` as a valid result — retry at a later `t` or show a "blocked" state — never index into the result without checking.

Key API:

- `createGame(seed, opts?)` — build a game (maze + zones) from a seed string.
- `step(game, dir, t)` — move the player; `t` is in **seconds** (e.g. `(performance.now() - startTime) / 1000`); returns the result and updates trail/steps/win state.
- `interferenceAt(game, t)` — zones active at time `t` (**seconds**); use `blockedCells(game, t)` and `shiftedWalls(game, t)` for the resulting blocked cells and toggled walls.
- `solvePath(game, t)` — BFS solution path honoring interference at `t` (**seconds**). **Returns an array of `{x, y}` cells from the player to the exit, or `null` if the exit is unreachable at that time** (a block zone covers the exit, or a shift zone seals the only route). Always check for `null` before using the result — interference is time-varying, so a `null` at one instant usually becomes a path at another.
- `todaySeed()` / `resolveSeed(param)` — daily seed logic with `?seed=` override.
- `formatTime(ms)` / `bestTimeKey(seed)` — scoring helpers.
- `shareUrl(seed, base)` — shareable URL with the seed encoded.

To build a plugin: import `src/engine.js`, keep your own renderer (canvas, DOM, terminal, etc.), and drive `step()`/`interferenceAt()` from your UI's input and timer loop. The engine has no DOM or browser dependencies, so it runs in Node as well.
