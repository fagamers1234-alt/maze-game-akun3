// main.js — bootstrap: wire the page elements into the game and expose a small
// read-only debug handle so automated playtests can see the game state.

import { createGame } from './game.js';

const game = createGame({
  canvas: document.getElementById('game'),
  minimap: document.getElementById('minimap'),
  hud: {
    level: document.getElementById('hud-level'),
    time: document.getElementById('hud-time'),
    score: document.getElementById('hud-score'),
    keys: document.getElementById('hud-keys'),
    lives: document.getElementById('hud-lives'),
  },
  overlay: {
    root: document.getElementById('overlay'),
    title: document.getElementById('overlay-title'),
    text: document.getElementById('overlay-text'),
    stats: document.getElementById('overlay-stats'),
    button: document.getElementById('overlay-button'),
  },
  status: document.getElementById('status'),
  srStatus: document.getElementById('sr-status'),
  objKeys: document.getElementById('obj-keys'),
  objGoal: document.getElementById('obj-goal'),
});

// ?stage=<name> stages a mid-game moment for a screenshot; the game keeps
// running and stays playable from there. Without it the title screen shows.
const stageParam = new URLSearchParams(location.search).get('stage');
if (stageParam) game.stage(stageParam);

// Read-only state for playtesting and screenshots (never changes the game).
window.__labirin = {
  get phase() { return game.state.phase; },
  get level() { return game.state.levelIndex + 1; },
  get score() { return game.state.score; },
  get keys() { return game.state.keysCollected; },
  get lives() { return game.state.lives; },
  get timeLeft() { return Math.ceil(game.state.timeLeft); },
  get playerCell() { return [game.state.player.cellX, game.state.player.cellY]; },
  get keyCells() { return game.state.keys.filter((k) => !k.taken).map((k) => k.cell); },
  get exitCell() { return game.state.exitCell; },
  get cellSize() { return game.state.cell; },
  get exploredCount() { return game.state.explored.size; },
  get stage() { return new URLSearchParams(location.search).get('stage'); },
};
