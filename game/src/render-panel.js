// Header, the map that fills as you go, run counters, tool buttons, and
// overlays. TIME and STEPS never leave the screen: every run is timed and
// counted, in play and in every screenshot.
import { PALETTE, VIEW, LEVELS } from './config.js';
import { cellIndex } from './maze-gen.js';
import { formatTime, playerCell } from './state.js';

export const BUTTONS = [
  { id: 'flare', label: 'Flare (Space)', x: VIEW.panelX + 16, y: 556, w: 158, h: 40 },
  { id: 'chalk', label: 'Chalk (C)', x: VIEW.panelX + 186, y: 556, w: 158, h: 40 },
  { id: 'thread', label: 'Thread home (T)', x: VIEW.panelX + 16, y: 606, w: 158, h: 40 },
  { id: 'restart', label: 'Restart (R)', x: VIEW.panelX + 186, y: 606, w: 158, h: 40 },
];

function panelBox(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
}

export function drawHeader(ctx, state) {
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const grad = ctx.createLinearGradient(0, 0, VIEW.width, 0);
  grad.addColorStop(0, '#141d2e'); grad.addColorStop(0.6, '#101623'); grad.addColorStop(1, '#0d2a26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, 72);
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath(); ctx.arc(44, 36, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,84,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(44, 36, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('EMBERLINE', 68, 45);
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = PALETTE.dim;
  ctx.fillText('a lantern maze — map it, key it, outrun the sentries', 292, 44);
  ctx.textAlign = 'right';
  ctx.font = 'bold 19px Georgia, serif'; ctx.fillStyle = PALETTE.teal;
  ctx.fillText(`Level ${state.levelIndex + 1}/${LEVELS.length} · ${state.level.name}`, VIEW.width - 28, 34);
  ctx.font = '14px Georgia, serif'; ctx.fillStyle = PALETTE.dim;
  ctx.fillText(state.level.objective, VIEW.width - 28, 57);
}

function drawMap(ctx, state, now) {
  const maze = state.maze;
  const boxX = VIEW.panelX, boxY = VIEW.worldY, boxW = VIEW.panelW, boxH = 330;
  panelBox(ctx, boxX, boxY, boxW, boxH);
  ctx.textAlign = 'left';
  ctx.font = 'bold 16px Georgia, serif'; ctx.fillStyle = PALETTE.parchment;
  ctx.fillText('MAP — fills as you explore', boxX + 16, boxY + 28);
  const exploredShare = Math.round((state.explored.size / (maze.cols * maze.rows)) * 100);
  ctx.textAlign = 'right'; ctx.fillStyle = PALETTE.teal; ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(`${exploredShare}%`, boxX + boxW - 16, boxY + 28);

  const mapX = boxX + 16, mapY = boxY + 42, mapW = boxW - 32, mapH = boxH - 58;
  const cell = Math.min(mapW / maze.cols, mapH / maze.rows);
  const ox = mapX + (mapW - cell * maze.cols) / 2;
  const oy = mapY + (mapH - cell * maze.rows) / 2;
  ctx.fillStyle = '#0a0f18';
  ctx.fillRect(ox - 4, oy - 4, cell * maze.cols + 8, cell * maze.rows + 8);

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const idx = cellIndex(maze, x, y);
      if (!state.explored.has(idx)) continue;
      const px = ox + x * cell, py = oy + y * cell;
      ctx.fillStyle = (x + y) % 2 ? '#2b3a57' : '#24334d';
      ctx.fillRect(px, py, cell, cell);
      const walls = maze.walls[idx];
      ctx.strokeStyle = '#8fa5c9'; ctx.lineWidth = Math.max(1.4, cell * 0.16);
      ctx.beginPath();
      if (walls & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (walls & 2) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      if (walls & 4) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      if (walls & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      ctx.stroke();
      if (state.chalk.has(idx)) {
        ctx.strokeStyle = PALETTE.chalk; ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(px + 2, py + 2); ctx.lineTo(px + cell - 2, py + cell - 2);
        ctx.moveTo(px + cell - 2, py + 2); ctx.lineTo(px + 2, py + cell - 2);
        ctx.stroke();
      }
    }
  }
  // Thread on the map.
  if (state.thread.length > 1) {
    ctx.strokeStyle = 'rgba(255,180,84,0.65)'; ctx.lineWidth = 1.8; ctx.setLineDash([2, 3]);
    ctx.beginPath();
    state.thread.forEach((c, i) => {
      const px = ox + (c.x + 0.5) * cell, py = oy + (c.y + 0.5) * cell;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  const mark = (x, y, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const key of state.maze.keys) if (!key.taken && state.explored.has(cellIndex(maze, key.x, key.y))) mark(key.x, key.y, PALETTE.key, Math.max(3, cell * 0.3));
  for (const gate of state.maze.gates) if (state.explored.has(cellIndex(maze, gate.x, gate.y))) mark(gate.x, gate.y, gate.open ? PALETTE.dim : '#c98a3d', Math.max(3, cell * 0.32));
  for (const sentry of state.sentries) {
    if (state.explored.has(cellIndex(maze, sentry.cellX, sentry.cellY))) mark(sentry.cellX, sentry.cellY, PALETTE.danger, Math.max(3, cell * 0.3));
  }
  // Exit is marked on the map from the start; the route is what you earn.
  const ex = ox + (maze.exit.x + 0.5) * cell, ey = oy + (maze.exit.y + 0.5) * cell;
  ctx.save(); ctx.shadowColor = PALETTE.teal; ctx.shadowBlur = 12;
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(4, cell * 0.38), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#b8fff2';
  ctx.fillText('EXIT', ex, ey - Math.max(8, cell * 0.55));
  const cellNow = playerCell(state);
  const px = ox + (cellNow.x + 0.5) * cell, py = oy + (cellNow.y + 0.5) * cell;
  ctx.save(); ctx.shadowColor = PALETTE.ember; ctx.shadowBlur = 12 + Math.sin(now * 4) * 4;
  ctx.fillStyle = PALETTE.emberHot;
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.6, cell * 0.34), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(px, py, Math.max(5.4, cell * 0.5), 0, Math.PI * 2); ctx.stroke();
}

function drawStats(ctx, state) {
  const boxX = VIEW.panelX, boxY = 426, boxW = VIEW.panelW, boxH = 118;
  panelBox(ctx, boxX, boxY, boxW, boxH);
  const stats = [
    ['TIME', formatTime(state.time)],
    ['STEPS', String(state.steps)],
    ['KEYS', `${state.keysHeld}/${state.maze.keys.length}`],
    ['CAUGHT', String(state.catches)],
  ];
  stats.forEach(([label, value], i) => {
    const x = boxX + 18 + i * 86;
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px Georgia, serif'; ctx.fillStyle = PALETTE.faint;
    ctx.fillText(label, x, boxY + 28);
    ctx.font = 'bold 26px Georgia, serif'; ctx.fillStyle = PALETTE.parchment;
    ctx.fillText(value, x, boxY + 58);
  });
  // Oil bar under the counters, never overlapping them.
  const oilShare = Math.max(0, Math.min(1, state.oil / state.level.oil));
  ctx.font = 'bold 12px Georgia, serif'; ctx.fillStyle = PALETTE.faint; ctx.textAlign = 'left';
  ctx.fillText('LANTERN OIL', boxX + 18, boxY + 88);
  ctx.fillStyle = '#0a0f18';
  ctx.beginPath(); ctx.roundRect(boxX + 118, boxY + 76, boxW - 140, 14, 7); ctx.fill();
  const oilGrad = ctx.createLinearGradient(boxX + 118, 0, boxX + boxW - 22, 0);
  oilGrad.addColorStop(0, '#ff8a3d'); oilGrad.addColorStop(1, PALETTE.emberHot);
  ctx.fillStyle = state.oil < 18 ? PALETTE.danger : oilGrad;
  if (oilShare > 0) {
    ctx.beginPath(); ctx.roundRect(boxX + 118, boxY + 76, (boxW - 140) * oilShare, 14, 7); ctx.fill();
  }
}

function drawButtons(ctx, state) {
  for (const button of BUTTONS) {
    const active = button.id === 'flare' && state.flareTimer > 0;
    ctx.fillStyle = active ? '#3a2a12' : '#16203a';
    ctx.beginPath(); ctx.roundRect(button.x, button.y, button.w, button.h, 9); ctx.fill();
    ctx.strokeStyle = active ? PALETTE.ember : PALETTE.panelEdge; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = active ? PALETTE.emberHot : PALETTE.parchment;
    ctx.fillText(button.label, button.x + button.w / 2, button.y + 26);
  }
  ctx.font = '13.5px Georgia, serif'; ctx.fillStyle = PALETTE.dim; ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows move · Shift sprint · click map route to walk', VIEW.panelX + 16, 672);
  ctx.fillText('P pause · M mute · Enter next level', VIEW.panelX + 16, 692);
}

export function drawPanel(ctx, state, now) {
  drawMap(ctx, state, now);
  drawStats(ctx, state);
  drawButtons(ctx, state);
  if (state.messageTimer > 0 && state.message) {
    ctx.font = 'bold 17px Georgia, serif';
    const w = Math.min(820, ctx.measureText(state.message).width + 44);
    const x = VIEW.worldX + (VIEW.worldW - w) / 2, y = VIEW.worldY + VIEW.worldH - 54;
    ctx.fillStyle = 'rgba(8,12,20,0.86)';
    ctx.beginPath(); ctx.roundRect(x, y, w, 40, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,180,84,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = PALETTE.parchment; ctx.textAlign = 'center';
    ctx.fillText(state.message, x + w / 2, y + 26);
  }
}

function overlayCard(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(5,8,14,0.62)';
  ctx.fillRect(VIEW.worldX, VIEW.worldY, VIEW.worldW, VIEW.worldH);
  const w = 560, h = 118 + lines.length * 30;
  const x = VIEW.worldX + (VIEW.worldW - w) / 2, y = VIEW.worldY + (VIEW.worldH - h) / 2;
  ctx.fillStyle = 'rgba(13,19,32,0.96)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = PALETTE.ember; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = 'bold 36px Georgia, serif'; ctx.fillStyle = PALETTE.parchment;
  ctx.fillText(title, x + w / 2, y + 56);
  ctx.font = '18px Georgia, serif'; ctx.fillStyle = PALETTE.dim;
  lines.forEach((line, i) => ctx.fillText(line, x + w / 2, y + 96 + i * 30));
  ctx.font = 'bold 17px Georgia, serif'; ctx.fillStyle = PALETTE.teal;
  ctx.fillText(footer, x + w / 2, y + h - 26);
}

export function drawOverlay(ctx, state) {
  if (state.phase === 'menu') {
    overlayCard(ctx, 'EMBERLINE', [
      'Five lantern mazes. The exit beacon is marked —',
      'the route is not. Your map fills only where you walk.',
      'Keys open gates. Sentries send you back, +10s.',
      'Flare reads the dark, chalk remembers dead ends,',
      'and the ember thread always leads home.',
      `Run so far: TIME ${formatTime(state.totalTime)} · STEPS ${state.totalSteps}`,
    ], 'Press Enter or click to start Level 1');
  } else if (state.phase === 'paused') {
    overlayCard(ctx, 'Paused', [
      `TIME ${formatTime(state.time)} · STEPS ${state.steps} · oil ${Math.round(state.oil)}`,
    ], 'Press P to keep walking');
  } else if (state.phase === 'levelClear' || state.phase === 'crown') {
    const last = state.results[state.results.length - 1];
    const stars = '★★★'.slice(0, last.stars) + '☆☆☆'.slice(0, 3 - last.stars);
    const lines = [
      `${last.level} cleared  ${stars}`,
      `TIME ${formatTime(last.time)} · STEPS ${last.steps} (par ${last.par}) · oil left ${last.oilLeft}`,
      `Run total: TIME ${formatTime(state.totalTime)} · STEPS ${state.totalSteps} · caught ${state.catches}`,
    ];
    if (state.phase === 'crown') {
      lines.push(`Flares burned: ${state.flares}. The crown light is home.`);
      overlayCard(ctx, 'The Sunken Crown is yours', lines, 'Press Enter to run the five mazes again');
    } else {
      overlayCard(ctx, 'Exit reached', lines, `Press Enter for Level ${state.levelIndex + 2}: ${LEVELS[state.levelIndex + 1].name}`);
    }
  }
}
