// game.js — Labirin Cahaya: state machine, levels, timer, score, movement.
// Phases: 'title' -> 'playing' -> 'levelClear' -> 'playing' ... -> 'won' | 'lost'.

import { generateMaze, makeRng, pickFarCell, findPath } from './maze.js';
import { themeForLevel } from './themes.js';
import { createInput, pathForClick } from './input.js';
import { createGuard, createChaser, updateGuards, guardTouchesPlayer, relocateGuard } from './guards.js';
import { drawMaze, drawMinimap, fitCellSize } from './render.js';
import { sfx, unlockAudio, toggleMute } from './audio.js';

export const LEVELS = [
  // Level 1 is the tutorial: a small maze, one slow guard, a loose timer.
  { cols: 13, rows: 11, guards: 1, guardSpeed: 1.0, timeLimit: 120, chasers: 0, theme: themeForLevel(0) },
  // Level 2 steps up: a bigger maze, two guards, more dead-end traps.
  { cols: 19, rows: 15, guards: 2, guardSpeed: 1.6, timeLimit: 120, chasers: 0, theme: themeForLevel(1) },
  // Level 3 is the hunt: the biggest maze, three fast patrol guards plus one
  // chaser that re-paths toward the player (see guards.js).
  { cols: 23, rows: 17, guards: 3, guardSpeed: 1.9, timeLimit: 150, chasers: 1, chaserSpeed: 2.3, theme: themeForLevel(2) },
];
const KEYS_PER_LEVEL = 3;
const START_LIVES = 3;
const MOVE_CELLS_PER_SECOND = 7;

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export function createGame(elements) {
  const { canvas, minimap, hud, overlay, status } = elements;
  const ctx = canvas.getContext('2d');
  const mapCtx = minimap.getContext('2d');

  const seedParam = new URLSearchParams(location.search).get('seed');
  const baseSeed = seedParam ? Number(seedParam) >>> 0 : (Date.now() % 2147483647);

  const state = {
    phase: 'title', // title | playing | levelClear | won | lost
    levelIndex: 0,
    maze: null,
    cell: 28,
    player: { x: 0.5, y: 0.5, cellX: 0, cellY: 0, targetX: 0, targetY: 0 },
    pathQueue: [],
    keys: [],
    keysCollected: 0,
    keysTotal: KEYS_PER_LEVEL,
    exitCell: [0, 0],
    guards: [],
    explored: new Set(),
    lives: START_LIVES,
    score: 0,
    timeLeft: 0,
    invulnerableUntil: 0,
    levelClearAt: 0,
    runStartedAt: 0,
    totalSeconds: 0,
    trail: [], // recent player positions for the light trail ({x, y, at})
    clickMark: null, // last click point in canvas px {x, y, at} + path cells
    bannerUntil: 0, // the one-line goal banner shows until this time
    flashUntil: 0, // level-start flash fades until this time
  };

  const input = createInput(canvas, (px, py) => {
    if (state.phase !== 'playing' || !state.maze) return;
    const path = pathForClick(state.maze, state.cell, px, py,
      [state.player.cellX, state.player.cellY]);
    if (path.length > 0) {
      state.pathQueue = path;
      state.clickMark = { x: px, y: py, at: performance.now(), path };
    }
  });

  function setOverlay(title, text, button, stats) {
    overlay.title.textContent = title;
    overlay.text.textContent = text;
    overlay.button.textContent = button;
    overlay.stats.textContent = stats || '';
    overlay.root.classList.remove('hidden');
  }
  function hideOverlay() {
    overlay.root.classList.add('hidden');
  }
  function setStatus(text) {
    status.textContent = text;
    elements.srStatus.textContent = text;
  }

  function buildLevel(index) {
    const cfg = LEVELS[index];
    const rng = makeRng(baseSeed + index * 7919);
    const maze = generateMaze(cfg.cols, cfg.rows, rng);
    const start = [0, 0];
    const exit = [cfg.cols - 1, cfg.rows - 1];
    const banned = [start, exit];
    const keys = [];
    for (let i = 0; i < KEYS_PER_LEVEL; i++) {
      const cell = pickFarCell(maze, rng, start, 6 + i * 4, banned);
      banned.push(cell);
      keys.push({ cell, taken: false });
    }
    const guards = [];
    for (let i = 0; i < cfg.guards; i++) {
      const cell = pickFarCell(maze, rng, start, 5, banned);
      banned.push(cell);
      guards.push(createGuard(maze, rng, cell, cfg.guardSpeed, 6 + i * 2));
    }
    for (let i = 0; i < (cfg.chasers || 0); i++) {
      const cell = pickFarCell(maze, rng, start, 8, banned);
      banned.push(cell);
      guards.push(createChaser(maze, rng, cell, cfg.chaserSpeed || 2.2));
    }
    state.rng = rng;
    state.maze = maze;
    state.theme = cfg.theme;
    state.cell = fitCellSize(maze, canvas.width, canvas.height);
    state.player = { x: 0.5, y: 0.5, cellX: 0, cellY: 0, targetX: 0, targetY: 0 };
    state.pathQueue = [];
    state.keys = keys;
    state.keysCollected = 0;
    state.exitCell = exit;
    state.guards = guards;
    state.explored = new Set(['0,0']);
    state.timeLeft = cfg.timeLimit;
    state.lives = START_LIVES; // fresh lives each level: one bad level never ends the run
    state.invulnerableUntil = 0;
    state.trail = [];
    state.clickMark = null;
    // Goal banner for the first seconds of the level (until the first key),
    // and a quick flash so a new level reads as a new place.
    state.bannerUntil = performance.now() + 6000;
    state.flashUntil = performance.now() + 700;
    input.clear();
  }

  function revealAroundPlayer() {
    const px = Math.floor(state.player.x);
    const py = Math.floor(state.player.y);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const x = px + dx;
        const y = py + dy;
        if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
        if (Math.abs(dx) + Math.abs(dy) <= 2) state.explored.add(`${x},${y}`);
      }
    }
  }

  function startRun() {
    unlockAudio();
    state.score = 0;
    state.lives = START_LIVES;
    state.levelIndex = 0;
    state.totalSeconds = 0;
    state.runStartedAt = performance.now();
    buildLevel(0);
    state.phase = 'playing';
    hideOverlay();
    sfx.level();
    setStatus(`Level 1: ${LEVELS[0].theme.name}. Kumpulkan 3 kunci, lalu capai pintu keluar.`);
  }

  function finishLevel() {
    const bonus = 500 + Math.ceil(state.timeLeft) * 10;
    state.score += bonus;
    state.totalSeconds = (performance.now() - state.runStartedAt) / 1000;
    sfx.win();
    if (state.levelIndex + 1 >= LEVELS.length) {
      state.phase = 'won';
      setOverlay('KAMU MENANG!',
        'Semua labirin ditaklukkan. Cahaya kembali menyala di setiap sudut.',
        'MAIN LAGI',
        `Skor akhir: ${state.score}\nWaktu total: ${state.totalSeconds.toFixed(1)} detik\nNyawa tersisa: ${state.lives}`);
      setStatus(`Menang! Skor akhir ${state.score}.`);
      return;
    }
    state.phase = 'levelClear';
    state.levelClearAt = performance.now();
    setOverlay(`LEVEL ${state.levelIndex + 1} SELESAI!`,
      `Bonus level: +${bonus}. Labirin berikutnya lebih besar, penjaganya lebih cepat.`,
      'LANJUT',
      `Skor: ${state.score}`);
    setStatus(`Level ${state.levelIndex + 1} selesai, bonus +${bonus}.`);
  }

  function loseRun(reason) {
    state.phase = 'lost';
    sfx.lose();
    setOverlay('WAKTU HABIS — KAMU KALAH', reason, 'COBA LAGI',
      `Skor: ${state.score}\nLevel tercapai: ${state.levelIndex + 1} dari ${LEVELS.length}`);
    setStatus(`Kalah: ${reason}`);
  }

  function stepPlayer(dt) {
    const p = state.player;
    const atTarget = Math.abs(p.x - (p.targetX + 0.5)) < 0.001
      && Math.abs(p.y - (p.targetY + 0.5)) < 0.001;
    if (atTarget) {
      p.cellX = p.targetX;
      p.cellY = p.targetY;
      // Next step: follow the click path, else the held key.
      let next = null;
      if (state.pathQueue.length > 0) next = state.pathQueue.shift();
      else {
        const dir = input.heldDirection();
        if (dir) {
          const [dx, dy] = DIRS[dir];
          const nx = p.cellX + dx;
          const ny = p.cellY + dy;
          const wallIndex = { up: 0, right: 1, down: 2, left: 3 }[dir];
          if (nx >= 0 && nx < state.maze.cols && ny >= 0 && ny < state.maze.rows
            && !state.maze.walls[p.cellY][p.cellX][wallIndex]) {
            next = [nx, ny];
          }
        }
      }
      if (next) {
        p.targetX = next[0];
        p.targetY = next[1];
      } else {
        return; // standing still
      }
    }
    const tx = p.targetX + 0.5;
    const ty = p.targetY + 0.5;
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    const step = MOVE_CELLS_PER_SECOND * dt;
    if (dist <= step) {
      p.x = tx;
      p.y = ty;
    } else {
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
    }
    revealAroundPlayer();
  }

  function checkPickups() {
    const p = state.player;
    for (const k of state.keys) {
      if (k.taken) continue;
      if (k.cell[0] === p.cellX && k.cell[1] === p.cellY) {
        k.taken = true;
        state.keysCollected++;
        state.score += 100;
        sfx.key();
        if (state.keysCollected >= state.keysTotal) {
          sfx.unlock();
          setStatus('Semua kunci terkumpul! Pintu keluar terbuka — capai portal emas!');
        } else {
          setStatus(`Kunci ${state.keysCollected} dari ${state.keysTotal} didapat! +100 skor.`);
        }
      }
    }
    if (state.keysCollected >= state.keysTotal
      && p.cellX === state.exitCell[0] && p.cellY === state.exitCell[1]) {
      finishLevel();
    }
  }

  function checkGuards(nowMs) {
    if (nowMs < state.invulnerableUntil) return;
    const hit = guardTouchesPlayer(state.guards, state.player.x, state.player.y);
    if (!hit) return;
    state.lives--;
    state.timeLeft = Math.max(0, state.timeLeft - 5);
    sfx.guardHit();
    // The guard is sent far away and the player keeps their place, so one
    // catch costs a life and time but never the whole run's progress.
    relocateGuard(state.maze, state.rng, hit,
      [state.player.cellX, state.player.cellY], LEVELS[state.levelIndex].guardSpeed);
    state.invulnerableUntil = nowMs + 3000;
    if (state.lives <= 0) {
      loseRun('Penjaga menangkapmu untuk terakhir kalinya. Nyawamu habis.');
      return;
    }
    setStatus(`Penjaga menangkapmu! Nyawa tersisa ${state.lives}, waktu −5 detik.`);
  }

  function update(dt, nowMs) {
    if (state.phase !== 'playing') return;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      loseRun('Waktu habis sebelum kamu mencapai pintu keluar.');
      return;
    }
    stepPlayer(dt);
    updateGuards(state.guards, dt, state.player);
    recordTrail(nowMs);
    checkPickups();
    if (state.phase === 'playing') checkGuards(nowMs);
  }

  // Keep the last ~0.6 s of player positions for the light trail: one point
  // every time the player has moved a visible distance since the last point.
  function recordTrail(nowMs) {
    const p = state.player;
    const last = state.trail[state.trail.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.12) {
      state.trail.push({ x: p.x, y: p.y, at: nowMs });
    }
    while (state.trail.length > 0 && nowMs - state.trail[0].at > 600) {
      state.trail.shift();
    }
    if (state.trail.length > 40) state.trail.splice(0, state.trail.length - 40);
  }

  function render(nowMs) {
    if (!state.maze) return;
    drawMaze(ctx, state.maze, state.cell, state, nowMs);
    drawMinimap(mapCtx, state.maze, state);
    hud.level.textContent = `${state.levelIndex + 1} · ${LEVELS[state.levelIndex].theme.name}`;
    hud.time.textContent = String(Math.ceil(state.timeLeft));
    hud.score.textContent = String(state.score);
    hud.keys.textContent = `${state.keysCollected} / ${state.keysTotal}`;
    hud.lives.textContent = '♥'.repeat(Math.max(0, state.lives)) + '♡'.repeat(Math.max(0, START_LIVES - state.lives));
    if (elements.objKeys) {
      elements.objKeys.textContent = '◆'.repeat(state.keysCollected)
        + '◇'.repeat(Math.max(0, state.keysTotal - state.keysCollected));
    }
    if (elements.objGoal) {
      elements.objGoal.textContent = state.keysCollected >= state.keysTotal
        ? 'Portal terbuka — capai portal emas!'
        : `Kumpulkan kunci (${state.keysCollected}/${state.keysTotal}), lalu capai portal.`;
    }
  }

  // Reveal the corridor along a path (plus a small radius around it) on the
  // minimap, as if the player had walked it.
  function revealAlong(from, to, radius) {
    const path = findPath(state.maze, from, to);
    for (const [x, y] of path) {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (Math.abs(dx) + Math.abs(dy) > radius) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows) continue;
          state.explored.add(`${nx},${ny}`);
        }
      }
    }
    return path;
  }

  function teleport(cell) {
    state.player = {
      x: cell[0] + 0.5, y: cell[1] + 0.5,
      cellX: cell[0], cellY: cell[1], targetX: cell[0], targetY: cell[1],
    };
    state.pathQueue = [];
  }

  // Stage a mid-game moment for a screenshot (?stage=cover in the URL):
  // the game itself keeps running and stays playable from here on — only
  // the starting position is set, the way the kit starter's shots.js stages
  // its screenshots. The screenshots stay real renders of the game's code.
  function stage(name) {
    const stages = {
      cover: { level: 0, keys: 1, score: 100, timeLeft: 78, radius: 1, guardNear: false,
        status: 'Kunci 1 dari 3 didapat! +100 skor.' },
      chase: { level: 1, keys: 2, score: 240, timeLeft: 96, radius: 1, guardNear: true,
        status: 'Kunci 2 dari 3 didapat! Penjaga mendekat — hati-hati!' },
      portal: { level: 2, keys: 3, score: 3430, timeLeft: 107, radius: 2, guardNear: false,
        status: 'Semua kunci terkumpul! Pintu keluar terbuka — capai portal emas!' },
      atlas: { level: 1, keys: 1, score: 1250, timeLeft: 88, radius: 2, guardNear: false,
        status: 'Kunci 1 dari 3 didapat! Peta terus terisi saat kamu menjelajah.' },
    };
    const cfg = stages[name];
    if (!cfg) return false;
    state.levelIndex = cfg.level;
    buildLevel(cfg.level);
    state.score = cfg.score;
    state.timeLeft = cfg.timeLeft;
    for (let i = 0; i < cfg.keys && i < state.keys.length; i++) {
      state.keys[i].taken = true;
      state.keysCollected++;
    }
    const remaining = state.keys.find((k) => !k.taken);
    const target = remaining ? remaining.cell : state.exitCell;
    const path = revealAlong([0, 0], target, cfg.radius);
    const stopAt = path[Math.floor(path.length * 0.6)] ?? target;
    teleport(stopAt);
    if (cfg.guardNear && state.guards.length > 0) {
      // Put one guard two cells up the path, so the shot shows a real chase.
      const near = path[Math.max(0, Math.floor(path.length * 0.6) - 2)] ?? stopAt;
      const rebuilt = createGuard(state.maze, state.rng, near,
        LEVELS[cfg.level].guardSpeed, 6);
      Object.assign(state.guards[0], rebuilt);
    }
    state.phase = 'playing';
    hideOverlay();
    setStatus(cfg.status);
    return true;
  }

  let lastNow = performance.now();
  function frame(nowMs) {
    const dt = Math.min(0.05, (nowMs - lastNow) / 1000);
    lastNow = nowMs;
    update(dt, nowMs);
    render(nowMs);
    requestAnimationFrame(frame);
  }

  function pauseGame() {
    if (state.phase !== 'playing') return;
    state.phase = 'paused';
    setOverlay('JEDA',
      'Permainan dijeda. Istirahat sebentar — labirin menunggu.',
      'LANJUTKAN',
      `Skor: ${state.score}\nLevel ${state.levelIndex + 1} · Kunci ${state.keysCollected}/${state.keysTotal}`);
    setStatus('Dijeda — tekan P atau LANJUTKAN untuk bermain lagi.');
  }

  function resumeGame() {
    if (state.phase !== 'paused') return;
    state.phase = 'playing';
    hideOverlay();
    setStatus('Lanjut bermain.');
  }

  function restartLevel() {
    if (state.phase !== 'playing') return;
    buildLevel(state.levelIndex);
    state.phase = 'playing';
    hideOverlay();
    setStatus(`Level ${state.levelIndex + 1} diulang dari awal.`);
  }

  overlay.button.addEventListener('click', () => {
    unlockAudio();
    if (state.phase === 'title' || state.phase === 'won' || state.phase === 'lost') {
      startRun();
    } else if (state.phase === 'paused') {
      resumeGame();
    } else if (state.phase === 'levelClear') {
      state.levelIndex++;
      buildLevel(state.levelIndex);
      state.phase = 'playing';
      hideOverlay();
      sfx.level();
      setStatus(`Level ${state.levelIndex + 1}: ${LEVELS[state.levelIndex].theme.name}.`);
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' && state.phase !== 'playing') {
      overlay.button.click();
    }
    if (event.code === 'KeyM') {
      const muted = toggleMute();
      setStatus(muted ? 'Suara dimatikan (M).' : 'Suara dinyalakan (M).');
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      if (state.phase === 'playing') pauseGame();
      else if (state.phase === 'paused') resumeGame();
    }
    if (event.code === 'KeyR') restartLevel();
  });

  // Title screen shows level 1 behind the overlay so the first screenshot reads well.
  buildLevel(0);
  setOverlay('LABIRIN CAHAYA',
    'Jelajahi labirin neon. Kumpulkan 3 kunci untuk membuka pintu keluar sebelum waktu habis. ' +
    'Hindari penjaga — sentuhan mereka merenggut nyawa dan waktumu.',
    'MULAI');
  setStatus('Tekan MULAI atau Enter untuk bermain.');
  requestAnimationFrame(frame);

  return { state, startRun, buildLevel, stage, input, pauseGame, resumeGame, restartLevel };
}
