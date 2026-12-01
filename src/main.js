// SignalMaze UI shell — thin canvas renderer over the engine.
import { createGame } from './engine.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? new Date().toISOString().slice(0, 10);
const game = createGame(seed);

const label = document.getElementById('seed-label');
if (label) label.textContent = `Daily seed: ${game.seed}`;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#161b22';
ctx.fillRect(0, 0, canvas.width, canvas.height);
