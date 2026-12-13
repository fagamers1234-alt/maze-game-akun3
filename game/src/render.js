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

  // Player light trail: fading dots along the last ~0.6 s of movement, so
  // the first seconds of play already read as motion, not a still picture.
  for (const t of state.trail || []) {
    const age = Math.min(1, (nowMs - t.at) / 600);
    ctx.save();
    ctx.globalAlpha = (1 - age) * 0.35;
    ctx.fillStyle = theme.player;
    ctx.beginPath();
    ctx.arc(t.x * cell, t.y * cell, cell * 0.16 * (1 - age * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Exit portal: a big marked door, pulsing, always visible. Gold and open
  // once every key is taken; while keys remain it is locked — dim grey with
  // a padlock, so the goal's state reads at a glance.
  const [ex, ey] = state.exitCell;
  const exitOpen = state.keysCollected >= state.keysTotal;
  const exCx = (ex + 0.5) * cell;
  const exCy = (ey + 0.5) * cell;
  ctx.save();
  ctx.shadowColor = exitOpen ? '#ffd23f' : '#5b6b7c';
  ctx.shadowBlur = exitOpen ? 26 : 8;
  ctx.fillStyle = exitOpen ? '#ffd23f' : `rgba(91, 107, 124, ${0.55 + 0.2 * pulse})`;
  ctx.beginPath();
  ctx.arc(exCx, exCy, cell * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Outer ring so the portal reads even at small size.
  ctx.save();
  ctx.strokeStyle = exitOpen ? '#ffe98a' : '#8b9aa8';
  ctx.lineWidth = Math.max(2, cell * 0.06);
  ctx.globalAlpha = exitOpen ? 0.65 + 0.35 * Math.sin(nowMs / 240) : 0.8;
  ctx.beginPath();
  ctx.arc(exCx, exCy, cell * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (exitOpen) {
    ctx.fillStyle = '#04121a';
    ctx.font = `bold ${Math.round(cell * 0.5)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('→', exCx, exCy + 1);
    ctx.fillStyle = '#ffd23f';
    ctx.font = `bold ${Math.max(11, Math.round(cell * 0.3))}px sans-serif`;
    ctx.fillText('KELUAR', exCx, exCy - cell * 0.72);
  } else {
    // Padlock drawn by hand (rect body + shackle arc) so it renders the
    // same in every browser, with TERKUNCI under it while keys remain.
    const lw = cell * 0.30;
    const lh = cell * 0.24;
    const lx = exCx - lw / 2;
    const ly = exCy - lh / 2 + cell * 0.03;
    ctx.save();
    ctx.strokeStyle = '#dfe9f2';
    ctx.lineWidth = Math.max(2, cell * 0.07);
    ctx.beginPath();
    ctx.arc(exCx, ly - cell * 0.02, lw * 0.32, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#dfe9f2';
    ctx.fillRect(lx, ly, lw, lh);
    ctx.restore();
    ctx.fillStyle = '#8b9aa8';
    ctx.font = `bold ${Math.max(10, Math.round(cell * 0.26))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TERKUNCI', exCx, exCy + cell * 0.78);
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

  // Guards: big red watchers with a danger halo and white eyes. A chaser
  // (level 3) is orange with a "!" — it hunts, it does not patrol.
  for (const g of state.guards) {
    const gx = (g.x + 0.5) * cell;
    const gy = (g.y + 0.5) * cell;
    const body = g.chase ? '#ff9f1c' : '#ff4d6d';
    const halo = g.chase ? 'rgba(255, 159, 28, 0.55)' : 'rgba(255, 77, 109, 0.55)';
    ctx.save();
    ctx.shadowColor = body;
    ctx.shadowBlur = 20;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(gx, gy, cell * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = halo;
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
    if (g.chase) {
      ctx.fillStyle = '#ff9f1c';
      ctx.font = `bold ${Math.round(cell * 0.5)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', gx, gy - cell * 0.62);
    }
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

  // Click feedback: an expanding ring where the player clicked, plus dots
  // along the path the player is about to walk, so a click never feels dead.
  if (state.clickMark && nowMs - state.clickMark.at < 700) {
    const age = (nowMs - state.clickMark.at) / 700;
    ctx.save();
    ctx.globalAlpha = (1 - age) * 0.9;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = Math.max(2, cell * 0.07);
    ctx.beginPath();
    ctx.arc(state.clickMark.x, state.clickMark.y, cell * (0.2 + age * 0.5), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (state.pathQueue && state.pathQueue.length > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 210, 63, 0.55)';
    for (const [cx, cy] of state.pathQueue.slice(0, 12)) {
      ctx.beginPath();
      ctx.arc((cx + 0.5) * cell, (cy + 0.5) * cell, Math.max(2, cell * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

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

  // Goal banner: one line at the top of the maze for the first seconds of a
  // level (until the first key is taken), so a new player reads the goal
  // without opening the README.
  if (state.phase === 'playing' && state.keysCollected === 0
    && nowMs < (state.bannerUntil || 0)) {
    const text = 'Kumpulkan 3 kunci, lalu capai portal emas!';
    ctx.save();
    ctx.font = 'bold 17px sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = tw + 28;
    const bh = 32;
    const bx = (ctx.canvas.width - bw) / 2;
    const by = 10;
    ctx.fillStyle = 'rgba(4, 6, 13, 0.85)';
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, ctx.canvas.width / 2, by + bh / 2 + 1);
    ctx.restore();
  }

  // Level-start flash: a quick wash of the level colour that fades in 0.7 s,
  // so starting a new level reads as a new place.
  if (nowMs < (state.flashUntil || 0)) {
    const age = 1 - (state.flashUntil - nowMs) / 700;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 0.35 * (1 - age));
    ctx.fillStyle = theme.glow;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }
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
