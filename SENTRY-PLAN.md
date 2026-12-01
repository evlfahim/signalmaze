# SignalMaze

> A browser maze where signal interference zones scramble walls and paths each day, forcing the player to reroute from a daily seed.

Task: SignalMaze: browser maze where signal interference forces rerouting; better than generic mazes by adding interference and daily seeds #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Astray: adds interference zones and daily seeds instead of a single static WebGL maze
- richenyunqi/Maze-game: single-page web app with no install, instead of a Java/Eclipse desktop app
- knightyun/maze-game: adds interference mechanics and daily seed sharing instead of a plain online maze
- pblinux/maze: full game loop with interference and scoring instead of a static painter widget

## Features
- Daily seeded maze generation (same seed = same maze for everyone)
- Interference zones that temporarily block/shift walls, forcing rerouting
- Keyboard/touch/click controls with path trail and step counter
- Timer, best-time tracking via localStorage, and shareable daily seed link
- Pluggable core engine separate from UI for plugin wrapping
- Responsive canvas rendering, no build step required

## Stack
Plain TypeScript/JavaScript + HTML5 Canvas, no dependencies, served via any static server (python -m http.server)

## Becoming a plugin
Core logic (maze generation, interference, pathfinding) lives in a dependency-free engine module (src/engine.js) with a small API (createGame(seed), step(), interferenceAt(t)); the browser UI is a thin shell, so it can be wrapped as a browser extension, a VS Code webview, or a Node CLI by importing the engine and swapping the renderer.

## Steps
- [x] 1. Set up project: mkdir signalmaze, add package.json, index.html, src/engine.js, src/main.js, tests/ with a tiny test runner (node --test)
- [x] 2. Implement seeded RNG (mulberry32) and maze generation (recursive backtracker) in engine.js; test that same seed yields identical maze
- [x] 3. Implement interference zones: seeded placement of zones that block/shift walls on a timer; test that interference changes the solvable path
- [x] 4. Implement BFS pathfinding and player movement (arrow keys/WASD/touch swipe); test that a solution exists and is reachable
- [x] 5. Build canvas renderer: walls, interference zones, player, trail, exit; render daily seed and timer
- [x] 6. Add daily seed logic: seed from date string by default, allow ?seed= override; test that today's seed is stable
- [x] 7. Add scoring: steps, timer, best time in localStorage, win state with confetti/overlay
- [x] 8. Add share link: copy URL with seed to clipboard; verify link reloads the same maze
- [x] 9. Write README: how to run (python -m http.server), how to play, and how to wrap the engine as a plugin (import engine.js, swap renderer)
- [x] 10. Fix README example to pass seconds (or document ms) for step()/interferenceAt() and align the API
- [x] 11. Run the app in a real browser and verify canvas render, confetti, share/clipboard, and win overlay
- [x] 12. Add a small browser/e2e smoke test (e.g. Playwright or a headless check) for the UI shell
- [ ] 13. Document solvePath null-return behavior more prominently in the README/API docs
