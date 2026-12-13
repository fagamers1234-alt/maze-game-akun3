// input.js — keyboard (WASD / arrows) and mouse click-to-move input.
// Keyboard state is polled each frame; a click asks the maze for a path and
// hands the game a queue of cells to walk through. The on-screen D-pad
// (touch) drives the same held-direction set through setDirection().

import { findPath } from './maze.js';

export function createInput(canvas, onCanvasClick) {
  const keys = new Set();
  const keyMap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };

  function onKeyDown(event) {
    const dir = keyMap[event.code];
    if (dir) {
      keys.add(dir);
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    const dir = keyMap[event.code];
    if (dir) keys.delete(dir);
  }
  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * (canvas.width / rect.width);
    const py = (event.clientY - rect.top) * (canvas.height / rect.height);
    onCanvasClick(px, py);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  return {
    // Current held direction, or null. Vertical wins when both are held.
    heldDirection() {
      if (keys.has('up')) return 'up';
      if (keys.has('down')) return 'down';
      if (keys.has('left')) return 'left';
      if (keys.has('right')) return 'right';
      return null;
    },
    clear() { keys.clear(); },
    // Hold or release a direction from the on-screen D-pad (same set the
    // keyboard writes, so both controls can never fight each other).
    setDirection(dir, on) {
      if (!['up', 'down', 'left', 'right'].includes(dir)) return;
      if (on) keys.add(dir);
      else keys.delete(dir);
    },
  };
}

// Turn a click point (canvas pixels) into a walkable cell path for the player.
export function pathForClick(maze, cellSize, px, py, playerCell) {
  const target = [
    Math.max(0, Math.min(maze.cols - 1, Math.floor(px / cellSize))),
    Math.max(0, Math.min(maze.rows - 1, Math.floor(py / cellSize))),
  ];
  const path = findPath(maze, playerCell, target);
  return path.length > 1 ? path.slice(1) : [];
}
