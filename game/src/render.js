// render.js — everything drawn: the neon maze, player, keys, exit portal,
// patrolling guards, the objective arrow, and the minimap that fills in
// as the player explores. Every level draws in its own theme colour so the
// three mazes read as different places, and the player, keys and portal are
// big and bright enough to read at a glance when the picture is shrunk.

export function fitCellSize(maze, width, height) {
  return Math.floor(Math.min(width / maze.cols, height / maze.rows));
}

// Nearest thing the player still has to reach: an untaken key, else the exit.
function objectiveCell(state) {
  for (const k of state.keys) {
    if (!k.taken) return { cell: k.cell, kind: 'key' };
  }
  return { cell: state.exitCell, kind: 'exit' };
}

export function drawMaze(ctx, maze, cell, state, nowMs) {
  const theme = state.theme;
  const pulse = 0.55 + 0.25 * Math.sin(nowMs / 380);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  // Explored floor: a soft glow under every cell the player has visited,
  // plus a faint dot at each corridor centre so the maze reads as a place.
  for (const key of state.explored) {
    const [x, y] = key.split(',').map(Number);
    ctx.fillStyle = theme.floor;
    ctx.fillRect(x * cell, y * cell, cell, cell);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      ctx.fillRect(x * cell + cell / 2 - 1, y * cell + cell / 2 - 1, 2, 2);
    }
  }

  // Exit portal: a big marked door, pulsing, always visible. Gold and open
  // once every key is taken, locked with a cross while keys remain.
  const [ex, ey] = state.exitCell;
  const exitOpen = state.keysCollected >= state.keysTotal;
  const exCx = (ex + 0.5) * cell;
  const exCy = (ey + 0.5) * cell;
  ctx.save();
  ctx.shadowColor = exitOpen ? '#ffd23f' : theme.glow;
  ctx.shadowBlur = 26;
  ctx.fillStyle = exitOpen ? '#ffd23f' : `rgba(55, 242, 255, ${pulse})`;
  ctx.beginPath();
  ctx.arc(exCx, exCy, cell * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Outer ring so the portal reads even at small size.
  ctx.save();
  ctx.strokeStyle = exitOpen ? '#ffe98a' : theme.wall;
  ctx.lineWidth = Math.max(2, cell * 0.06);
  ctx.globalAlpha = exitOpen ? 0.65 + 0.35 * Math.sin(nowMs / 240) : 0.8;
  ctx.beginPath();
  ctx.arc(exCx, exCy, cell * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#04121a';
  ctx.font = `bold ${Math.round(cell * 0.5)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(exitOpen ? '→' : '✕', exCx, exCy + 1);
  if (exitOpen) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = `bold ${Math.max(11, Math.round(cell * 0.3))}px sans-serif`;
    ctx.fillText('KELUAR', exCx, exCy - cell * 0.72);
  }

  // Keys: big golden diamonds with a sparkle, bobbing gently.
  for (const k of state.keys) {
    if (k.taken) continue;
    const kx = (k.cell[0] + 0.5) * cell;
    const ky = (k.cell[1] + 0.5) * cell + Math.sin(nowMs / 300 + k.cell[0]) * 2;
    ctx.save();
    ctx.shadowColor = '#ffd23f';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffd23f';
    ctx.translate(kx, ky);
    ctx.rotate(Math.PI / 4);
    const r = cell * 0.26;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    // Sparkle cross.
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 240, 180, 0.9)';
    ctx.lineWidth = Math.max(1.5, cell * 0.05);
    const s = cell * 0.34;
    ctx.beginPath();
    ctx.moveTo(kx - s, ky);
    ctx.lineTo(kx + s, ky);
    ctx.moveTo(kx, ky - s);
    ctx.lineTo(kx, ky + s);
    ctx.stroke();
    ctx.restore();
  }

  // Guards: big red watchers with a danger halo and white eyes.
  for (const g of state.guards) {
    const gx = (g.x + 0.5) * cell;
    const gy = (g.y + 0.5) * cell;
    ctx.save();
    ctx.shadowColor = '#ff4d6d';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(gx, gy, cell * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 77, 109, 0.55)';
    ctx.lineWidth = Math.max(1.5, cell * 0.05);
    ctx.beginPath();
    ctx.arc(gx, gy, cell * 0.46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx - cell * 0.12, gy - cell * 0.06, cell * 0.09, 0, Math.PI * 2);
    ctx.arc(gx + cell * 0.12, gy - cell * 0.06, cell * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b000a';
    ctx.beginPath();
    ctx.arc(gx - cell * 0.12, gy - cell * 0.06, cell * 0.045, 0, Math.PI * 2);
    ctx.arc(gx + cell * 0.12, gy - cell * 0.06, cell * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player: a big bright orb of light with a halo ring and a gold arrow
  // pointing at the next objective, so the goal is visible in every shot.
  // (player.x/y already hold the centre of the current cell, so no +0.5.)
  const px = state.player.x * cell;
  const py = state.player.y * cell;
  const obj = objectiveCell(state);
  const ox = (obj.cell[0] + 0.5) * cell;
  const oy = (obj.cell[1] + 0.5) * cell;
  const ang = Math.atan2(oy - py, ox - px);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  ctx.fillStyle = '#ffd23f';
  ctx.shadowColor = '#ffd23f';
  ctx.shadowBlur = 10;
  const ax = cell * 0.62;
  ctx.beginPath();
  ctx.moveTo(ax + cell * 0.22, 0);
  ctx.lineTo(ax - cell * 0.08, -cell * 0.14);
  ctx.lineTo(ax - cell * 0.08, cell * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.shadowColor = theme.playerGlow;
  ctx.shadowBlur = 24;
  ctx.fillStyle = theme.player;
  ctx.beginPath();
  ctx.arc(px, py, cell * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = theme.playerGlow;
  ctx.lineWidth = Math.max(2, cell * 0.06);
  ctx.globalAlpha = 0.7 + 0.3 * Math.sin(nowMs / 300);
  ctx.beginPath();
  ctx.arc(px, py, cell * 0.48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Walls last, crisp neon lines on top of everything, in the level theme.
  ctx.strokeStyle = theme.wall;
  ctx.lineWidth = Math.max(2, cell * 0.09);
  ctx.lineCap = 'square';
  ctx.shadowColor = theme.glow;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const w = maze.walls[y][x];
      const x0 = x * cell;
      const y0 = y * cell;
      if (w[0]) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
      if (w[1]) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
      if (w[2]) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
      if (w[3]) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
    }
  }
  ctx.stroke();
  ctx.restore();
}

// The minimap: only explored cells are drawn, so the map fills as you go.
export function drawMinimap(ctx, maze, state) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const cell = Math.min(w / maze.cols, h / maze.rows);
  const ox = (w - cell * maze.cols) / 2;
  const oy = (h - cell * maze.rows) / 2;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, w, h);
  for (const key of state.explored) {
    const [x, y] = key.split(',').map(Number);
    ctx.fillStyle = 'rgba(55, 242, 255, 0.35)';
    ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
  }
  const [ex, ey] = state.exitCell;
  if (state.explored.has(`${ex},${ey}`)) {
    ctx.fillStyle = state.keysCollected >= state.keysTotal ? '#ffd23f' : '#37f2ff';
    ctx.fillRect(ox + ex * cell, oy + ey * cell, Math.ceil(cell), Math.ceil(cell));
  }
  for (const k of state.keys) {
    if (k.taken) continue;
    if (!state.explored.has(`${k.cell[0]},${k.cell[1]}`)) continue;
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(ox + k.cell[0] * cell, oy + k.cell[1] * cell, Math.ceil(cell), Math.ceil(cell));
  }
  ctx.fillStyle = '#c8fff0';
  ctx.beginPath();
  ctx.arc(ox + state.player.x * cell, oy + state.player.y * cell,
    Math.max(2.5, cell * 0.7), 0, Math.PI * 2);
  ctx.fill();
}
