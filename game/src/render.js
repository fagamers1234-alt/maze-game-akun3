// render.js — everything drawn: the neon maze, player, keys, exit portal,
// patrolling guards, and the minimap that fills in as the player explores.

export function fitCellSize(maze, width, height) {
  return Math.floor(Math.min(width / maze.cols, height / maze.rows));
}

export function drawMaze(ctx, maze, cell, state, nowMs) {
  const pulse = 0.55 + 0.25 * Math.sin(nowMs / 380);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  // Explored floor: a soft glow under every cell the player has visited.
  for (const key of state.explored) {
    const [x, y] = key.split(',').map(Number);
    ctx.fillStyle = 'rgba(55, 242, 255, 0.05)';
    ctx.fillRect(x * cell, y * cell, cell, cell);
  }

  // Exit portal: a bright marked door, pulsing, always visible.
  const [ex, ey] = state.exitCell;
  const exitOpen = state.keysCollected >= state.keysTotal;
  const exCx = (ex + 0.5) * cell;
  const exCy = (ey + 0.5) * cell;
  ctx.save();
  ctx.shadowColor = exitOpen ? '#ffd23f' : '#37f2ff';
  ctx.shadowBlur = 22;
  ctx.fillStyle = exitOpen ? '#ffd23f' : `rgba(55, 242, 255, ${pulse})`;
  ctx.beginPath();
  ctx.arc(exCx, exCy, cell * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#04121a';
  ctx.font = `bold ${Math.round(cell * 0.42)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(exitOpen ? '→' : '✕', exCx, exCy + 1);

  // Keys: golden diamonds, bobbing gently.
  for (const k of state.keys) {
    if (k.taken) continue;
    const kx = (k.cell[0] + 0.5) * cell;
    const ky = (k.cell[1] + 0.5) * cell + Math.sin(nowMs / 300 + k.cell[0]) * 2;
    ctx.save();
    ctx.shadowColor = '#ffd23f';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffd23f';
    ctx.translate(kx, ky);
    ctx.rotate(Math.PI / 4);
    const r = cell * 0.2;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  // Guards: red watchers with a danger halo.
  for (const g of state.guards) {
    const gx = (g.x + 0.5) * cell;
    const gy = (g.y + 0.5) * cell;
    ctx.save();
    ctx.shadowColor = '#ff4d6d';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(gx, gy, cell * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#2b000a';
    ctx.beginPath();
    ctx.arc(gx - cell * 0.1, gy - cell * 0.05, cell * 0.06, 0, Math.PI * 2);
    ctx.arc(gx + cell * 0.1, gy - cell * 0.05, cell * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player: a bright orb of light with a trail glow.
  const px = (state.player.x + 0.5) * cell;
  const py = (state.player.y + 0.5) * cell;
  ctx.save();
  ctx.shadowColor = '#7dffd4';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#c8fff0';
  ctx.beginPath();
  ctx.arc(px, py, cell * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Walls last, crisp neon lines on top of everything.
  ctx.strokeStyle = '#37f2ff';
  ctx.lineWidth = Math.max(2, cell * 0.09);
  ctx.lineCap = 'square';
  ctx.shadowColor = '#37f2ff';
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
  ctx.arc(ox + (state.player.x + 0.5) * cell, oy + (state.player.y + 0.5) * cell,
    Math.max(2.5, cell * 0.7), 0, Math.PI * 2);
  ctx.fill();
}
