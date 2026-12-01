# Changelog

All notable changes to SignalMaze are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-12-01

First release.

### Added
- Daily seeded maze generation (mulberry32 RNG + recursive backtracker); same seed = same maze for everyone.
- Interference zones: seeded block zones (red) that temporarily block cells and shift zones (purple) that toggle a wall, on a timer.
- BFS pathfinding and player movement (arrow keys / WASD / touch swipe / click-tap), with path trail and step counter.
- Canvas renderer: walls, interference zones, player, trail, exit, daily seed and timer HUD.
- Daily seed logic: seed from the date by default, `?seed=` override.
- Scoring: steps, timer, best time per seed in `localStorage`, win overlay with confetti and "New best!" badge.
- Share link: copy a URL with `?seed=` to the clipboard; opening it reloads the same maze.
- Dependency-free engine (`src/engine.js`) separate from the UI shell, plugin-ready.
- Responsive canvas rendering, no build step required.
- Unit tests (`node --test`) and a headless-browser e2e smoke test (Playwright).
