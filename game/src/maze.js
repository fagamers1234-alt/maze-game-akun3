// maze.js — procedural maze generation (recursive backtracker) and grid helpers.
// A maze is a grid of cells; each cell keeps which of its four walls stand.
// 0 = north, 1 = east, 2 = south, 3 = west.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    // Mulberry32: small, fast, deterministic for a given seed.
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const OPPOSITE = [2, 3, 0, 1];

export function generateMaze(cols, rows, rng) {
  const walls = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) row.push([true, true, true, true]);
    walls.push(row);
  }
  const visited = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const stack = [[0, 0]];
  visited[0][0] = true;
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const openDirs = [];
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d];
      const ny = cy + DY[d];
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && !visited[ny][nx]) {
        openDirs.push(d);
      }
    }
    if (openDirs.length === 0) {
      stack.pop();
      continue;
    }
    const dir = openDirs[Math.floor(rng() * openDirs.length)];
    const nx = cx + DX[dir];
    const ny = cy + DY[dir];
    walls[cy][cx][dir] = false;
    walls[ny][nx][OPPOSITE[dir]] = false;
    visited[ny][nx] = true;
    stack.push([nx, ny]);
  }
  return { cols, rows, walls };
}

// Is there an open passage from (x, y) toward direction d?
export function canStep(maze, x, y, d) {
  if (x < 0 || x >= maze.cols || y < 0 || y >= maze.rows) return false;
  return !maze.walls[y][x][d];
}

// Breadth-first shortest path between two cells, as a list of [x, y] cells.
// Returns [] when no route exists (never happens in a backtracker maze).
export function findPath(maze, from, to) {
  const key = (x, y) => y * maze.cols + x;
  const prev = new Map();
  const queue = [from];
  prev.set(key(from[0], from[1]), null);
  while (queue.length > 0) {
    const [cx, cy] = queue.shift();
    if (cx === to[0] && cy === to[1]) break;
    for (let d = 0; d < 4; d++) {
      if (!canStep(maze, cx, cy, d)) continue;
      const nx = cx + DX[d];
      const ny = cy + DY[d];
      if (prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), [cx, cy]);
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(key(to[0], to[1]))) return [];
  const path = [];
  let cur = to;
  while (cur) {
    path.unshift(cur);
    cur = prev.get(key(cur[0], cur[1]));
  }
  return path;
}

// Manhattan distance through the maze (BFS length), used to place keys far apart.
export function mazeDistance(maze, from, to) {
  return Math.max(0, findPath(maze, from, to).length - 1);
}

// Pick a random open cell at least `minSteps` away from `origin`, avoiding `banned` cells.
export function pickFarCell(maze, rng, origin, minSteps, banned) {
  const bannedKeys = new Set(banned.map(([x, y]) => `${x},${y}`));
  for (let tries = 0; tries < 400; tries++) {
    const x = Math.floor(rng() * maze.cols);
    const y = Math.floor(rng() * maze.rows);
    if (bannedKeys.has(`${x},${y}`)) continue;
    if (mazeDistance(maze, origin, [x, y]) >= minSteps) return [x, y];
  }
  return [maze.cols - 1, maze.rows - 1];
}
