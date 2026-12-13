// guards.js — patrolling guards that wander the corridors and cost the player
// a life and time on contact. Each guard walks a loop of cells it picked by
// random walk, turning around at the ends.
//
// Level 3 also fields a CHASER: a guard that re-paths toward the player with
// BFS every half second and hunts along the shortest corridor route, so the
// last maze feels genuinely dangerous instead of just faster.

import { canStep, findPath } from './maze.js';

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function createGuard(maze, rng, startCell, speedCellsPerSecond, loopLength) {
  const path = [startCell];
  let [cx, cy] = startCell;
  for (let i = 0; i < loopLength; i++) {
    const open = [];
    for (let d = 0; d < 4; d++) {
      if (canStep(maze, cx, cy, d)) open.push(d);
    }
    if (open.length === 0) break;
    const d = open[Math.floor(rng() * open.length)];
    cx += DIRS[d][0];
    cy += DIRS[d][1];
    path.push([cx, cy]);
  }
  return {
    path,
    index: 0,
    forward: true,
    // Pixel position is derived from the cell the guard is heading through.
    x: startCell[0],
    y: startCell[1],
    progress: 0, // 0..1 along the current leg
    speed: speedCellsPerSecond,
    chase: false,
  };
}

// A chaser hunts the player: it re-computes the shortest corridor path to
// the player's cell every 0.5 s and walks it. It never retreats head-on —
// the player must break line of sight or outrun it around a corner.
export function createChaser(maze, rng, startCell, speedCellsPerSecond) {
  return {
    maze, // chaser re-paths with BFS, so it keeps its maze
    path: [startCell],
    index: 0,
    forward: true,
    x: startCell[0],
    y: startCell[1],
    progress: 0,
    speed: speedCellsPerSecond,
    chase: true,
    chaseTimer: 0,
  };
}

// Advance every guard one frame; positions stay in cell units (render scales them).
// A guard that spots the player coming straight at it turns around and walks
// away: a head-on meeting in a one-cell corridor would otherwise be a catch
// the player could never dodge, and a guard that retreats still threatens
// anyone it surprises from behind or around a corner.
export function updateGuards(guards, dtSeconds, player) {
  for (const g of guards) {
    if (g.chase) {
      updateChaser(g, dtSeconds, player);
      continue;
    }
    if (g.path.length < 2) continue;
    if (player) {
      const dx = player.x - g.x;
      const dy = player.y - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.01 && dist < 1.5) {
        const to = g.path[g.index + (g.forward ? 1 : -1)] ?? g.path[g.index];
        const from = g.path[g.index];
        const dirX = to[0] - from[0];
        const dirY = to[1] - from[1];
        const approaching = dirX * dx + dirY * dy > 0;
        if (approaching) {
          // Turn around mid-leg: head back toward the cell we came from.
          g.index = g.index + (g.forward ? 1 : -1);
          g.forward = !g.forward;
          g.progress = 1 - g.progress;
        }
      }
    }
    g.progress += (g.speed * dtSeconds) / 1;
    while (g.progress >= 1) {
      g.progress -= 1;
      g.index += g.forward ? 1 : -1;
      if (g.index >= g.path.length - 1) { g.index = g.path.length - 1; g.forward = false; }
      if (g.index <= 0) { g.index = 0; g.forward = true; }
    }
    const from = g.path[g.index];
    const to = g.path[g.index + (g.forward ? 1 : -1)] ?? from;
    g.x = from[0] + (to[0] - from[0]) * g.progress;
    g.y = from[1] + (to[1] - from[1]) * g.progress;
  }
}

// Chaser movement: walk the current hunt path; re-path to the player's cell
// every 0.5 s (or when the path runs out). The guard's maze is recovered
// from the path's endpoints via the stored maze reference.
function updateChaser(g, dtSeconds, player) {
  g.chaseTimer -= dtSeconds;
  const curCell = [Math.round(g.x), Math.round(g.y)];
  if (g.chaseTimer <= 0 || g.index >= g.path.length - 1) {
    g.chaseTimer = 0.5;
    const target = player ? [player.cellX, player.cellY] : curCell;
    const path = findPath(g.maze, curCell, target);
    if (path.length >= 2) {
      g.path = path;
      g.index = 0;
      g.progress = 0;
    } else if (path.length === 1) {
      g.path = [curCell, curCell];
      g.index = 0;
      g.progress = 0;
    }
  }
  if (g.path.length < 2) return;
  g.progress += g.speed * dtSeconds;
  while (g.progress >= 1) {
    g.progress -= 1;
    g.index += 1;
    if (g.index >= g.path.length - 1) { g.index = g.path.length - 1; break; }
  }
  const from = g.path[g.index];
  const to = g.path[Math.min(g.index + 1, g.path.length - 1)];
  g.x = from[0] + (to[0] - from[0]) * g.progress;
  g.y = from[1] + (to[1] - from[1]) * g.progress;
}

// True when any guard is close enough to touch the player (cell units).
export function guardTouchesPlayer(guards, playerCellX, playerCellY) {
  for (const g of guards) {
    const dx = g.x + 0.5 - (playerCellX + 0.5);
    const dy = g.y + 0.5 - (playerCellY + 0.5);
    if (dx * dx + dy * dy < 0.16) return g;
  }
  return null;
}

// After a catch, move the guard far away from the player and give it a fresh
// patrol loop, so one guard cannot camp the same corridor forever. A chaser
// stays a chaser: it is rebuilt as a hunter, not demoted to patrol.
export function relocateGuard(maze, rng, guard, awayFromCell, speedCellsPerSecond) {
  const far = pickFarCellFrom(maze, rng, awayFromCell, 8);
  const rebuilt = guard.chase
    ? createChaser(maze, rng, far, speedCellsPerSecond)
    : createGuard(maze, rng, far, speedCellsPerSecond, 6);
  guard.path = rebuilt.path;
  guard.index = 0;
  guard.forward = true;
  guard.progress = 0;
  guard.x = far[0];
  guard.y = far[1];
  guard.speed = speedCellsPerSecond;
  if (guard.chase) { guard.maze = maze; guard.chaseTimer = 0; }
}

function pickFarCellFrom(maze, rng, origin, minSteps) {
  for (let tries = 0; tries < 200; tries++) {
    const x = Math.floor(rng() * maze.cols);
    const y = Math.floor(rng() * maze.rows);
    let d = 0;
    // Cheap Manhattan estimate first; the maze distance only refines it.
    const manhattan = Math.abs(x - origin[0]) + Math.abs(y - origin[1]);
    if (manhattan >= minSteps) return [x, y];
  }
  return [maze.cols - 1, maze.rows - 1];
}
