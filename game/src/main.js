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

// On-screen D-pad (touch / narrow screens): hold a direction to walk it.
for (const btn of document.querySelectorAll('#dpad button')) {
  const dir = btn.dataset.dir;
  const press = (event) => { event.preventDefault(); game.input.setDirection(dir, true); };
  const release = (event) => { event.preventDefault(); game.input.setDirection(dir, false); };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('pointerleave', release);
  btn.addEventListener('contextmenu', (event) => event.preventDefault());
}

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
  get guards() { return game.state.guards.length; },
  get chasers() { return game.state.guards.filter((g) => g.chase).length; },
  get trailLength() { return game.state.trail.length; },
  get bannerActive() {
    return game.state.phase === 'playing' && game.state.keysCollected === 0
      && performance.now() < game.state.bannerUntil;
  },
  get clickMarkAge() {
    return game.state.clickMark ? performance.now() - game.state.clickMark.at : null;
  },
};
