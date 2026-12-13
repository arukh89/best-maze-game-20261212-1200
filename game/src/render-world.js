// The 2.5D world view: raised stone walls with lit top faces, a lantern glow
// that answers movement at once, an ember thread behind you, and the exit's
// beacon pillar + EXIT label always findable through the dark.
import { PALETTE, VIEW, TILE } from './config.js';
import { cellIndex } from './maze-gen.js';
import { hash2 } from './rng.js';

export function cameraFor(state) {
  const maze = state.maze;
  const worldW = maze.cols * TILE, worldH = maze.rows * TILE;
  let camX = state.player.x * TILE - VIEW.worldW / 2;
  let camY = state.player.y * TILE - VIEW.worldH / 2;
  camX = worldW <= VIEW.worldW ? (worldW - VIEW.worldW) / 2 : Math.max(0, Math.min(worldW - VIEW.worldW, camX));
  camY = worldH <= VIEW.worldH ? (worldH - VIEW.worldH) / 2 : Math.max(0, Math.min(worldH - VIEW.worldH, camY));
  if (state.shake > 0) {
    camX += (Math.random() - 0.5) * state.shake * 22;
    camY += (Math.random() - 0.5) * state.shake * 22;
  }
  return { camX, camY };
}

const sx = (cam, wx) => VIEW.worldX + wx * TILE - cam.camX;
const sy = (cam, wy) => VIEW.worldY + wy * TILE - cam.camY;

function drawFloor(ctx, state, cam) {
  const maze = state.maze;
  const x0 = Math.max(0, Math.floor(cam.camX / TILE)), x1 = Math.min(maze.cols - 1, Math.ceil((cam.camX + VIEW.worldW) / TILE));
  const y0 = Math.max(0, Math.floor(cam.camY / TILE)), y1 = Math.min(maze.rows - 1, Math.ceil((cam.camY + VIEW.worldH) / TILE));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = sx(cam, x), py = sy(cam, y);
      ctx.fillStyle = (x + y) % 2 ? PALETTE.floorA : PALETTE.floorB;
      ctx.fillRect(px, py, TILE + 1, TILE + 1);
      const h = hash2(x, y, state.levelIndex + 3);
      if (h > 0.78) { // worn crack
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px + 8 + h * 20, py + TILE - 10);
        ctx.lineTo(px + TILE * 0.5, py + TILE * 0.55);
        ctx.lineTo(px + TILE - 12, py + 14 + h * 16);
        ctx.stroke();
      }
      if (h < 0.10) { // moss in the joints
        ctx.fillStyle = 'rgba(46,107,87,0.5)';
        ctx.beginPath(); ctx.ellipse(px + TILE * (0.25 + h * 4), py + TILE * 0.8, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      }
      if (state.levelIndex === 1 && h > 0.55 && h < 0.72) { // flooded sheen
        ctx.fillStyle = 'rgba(63,224,197,0.10)';
        ctx.beginPath(); ctx.ellipse(px + TILE / 2, py + TILE / 2, TILE * 0.36, TILE * 0.2, 0.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawThreadAndChalk(ctx, state, cam) {
  if (state.thread.length > 1) {
    ctx.strokeStyle = 'rgba(255,180,84,0.55)';
    ctx.lineWidth = 3; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
    ctx.beginPath();
    state.thread.forEach((cell, i) => {
      const px = sx(cam, cell.x + 0.5), py = sy(cam, cell.y + 0.5);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.strokeStyle = PALETTE.chalk; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (const idx of state.chalk) {
    const x = idx % state.maze.cols, y = Math.floor(idx / state.maze.cols);
    const px = sx(cam, x + 0.5), py = sy(cam, y + 0.5);
    ctx.beginPath();
    ctx.moveTo(px - 10, py - 10); ctx.lineTo(px + 10, py + 10);
    ctx.moveTo(px + 10, py - 10); ctx.lineTo(px - 10, py + 10);
    ctx.stroke();
  }
}

function drawExit(ctx, state, cam, now) {
  const { exit } = state.maze;
  const px = sx(cam, exit.x + 0.5), py = sy(cam, exit.y + 0.5);
  // Beacon pillar: the way out is marked and worth finding from anywhere.
  const beam = ctx.createLinearGradient(0, py - 190, 0, py + 26);
  beam.addColorStop(0, 'rgba(63,224,197,0)');
  beam.addColorStop(0.75, 'rgba(63,224,197,0.20)');
  beam.addColorStop(1, 'rgba(63,224,197,0.42)');
  ctx.fillStyle = beam;
  ctx.fillRect(px - 17, py - 190, 34, 216);
  // Glowing arch door.
  const pulse = 0.75 + Math.sin(now * 2.6) * 0.25;
  ctx.save();
  ctx.shadowColor = PALETTE.teal; ctx.shadowBlur = 26 * pulse;
  ctx.fillStyle = '#0d3d36';
  ctx.beginPath();
  ctx.moveTo(px - 20, py + 24); ctx.lineTo(px - 20, py - 8);
  ctx.quadraticCurveTo(px, py - 34, px + 20, py - 8);
  ctx.lineTo(px + 20, py + 24); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(63,224,197,0.30)';
  ctx.beginPath(); ctx.ellipse(px, py + 24, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
  // EXIT label rides above the fog so the goal always reads.
  ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(6,20,18,0.78)';
  const labelW = 62;
  ctx.beginPath(); ctx.roundRect(px - labelW / 2, py - 66, labelW, 24, 6); ctx.fill();
  ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#b8fff2';
  ctx.fillText('EXIT', px, py - 49);
}

function drawItems(ctx, state, cam, now) {
  for (const flask of state.maze.flasks) {
    if (flask.taken) continue;
    const px = sx(cam, flask.x + 0.5), py = sy(cam, flask.y + 0.5) + Math.sin(now * 2 + flask.x) * 2;
    ctx.save(); ctx.shadowColor = PALETTE.ember; ctx.shadowBlur = 14;
    ctx.fillStyle = '#7a4a16';
    ctx.beginPath(); ctx.roundRect(px - 7, py - 12, 14, 22, 5); ctx.fill();
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath(); ctx.roundRect(px - 5, py - 2, 10, 10, 3); ctx.fill();
    ctx.restore();
  }
  for (const key of state.maze.keys) {
    if (key.taken) continue;
    const px = sx(cam, key.x + 0.5), py = sy(cam, key.y + 0.5) + Math.sin(now * 2.4 + key.y) * 3;
    ctx.save(); ctx.shadowColor = PALETTE.key; ctx.shadowBlur = 18;
    ctx.strokeStyle = PALETTE.key; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(px - 8, py, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px - 1, py); ctx.lineTo(px + 17, py);
    ctx.moveTo(px + 11, py); ctx.lineTo(px + 11, py + 8);
    ctx.moveTo(px + 17, py); ctx.lineTo(px + 17, py + 10); ctx.stroke();
    ctx.restore();
    ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = PALETTE.key;
    ctx.fillText('KEY', px, py - 18);
  }
  for (const gate of state.maze.gates) {
    const px = sx(cam, gate.x), py = sy(cam, gate.y);
    ctx.fillStyle = gate.open ? 'rgba(38,51,77,0.35)' : 'rgba(24,16,10,0.55)';
    ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = gate.open ? 'rgba(154,167,189,0.5)' : '#c98a3d';
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const bx = px + 12 + i * ((TILE - 24) / 3);
      ctx.beginPath(); ctx.moveTo(bx, py + (gate.open ? 6 : 10)); ctx.lineTo(bx, py + TILE - 8); ctx.stroke();
    }
    if (!gate.open) {
      ctx.fillStyle = PALETTE.key;
      ctx.beginPath(); ctx.roundRect(px + TILE / 2 - 10, py + TILE / 2 - 8, 20, 17, 4); ctx.fill();
      ctx.fillStyle = '#4a2f08';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = PALETTE.key;
      ctx.fillText('LOCKED', px + TILE / 2, py + 16);
    }
  }
}

function drawWallSlab(ctx, x, y, w, h, vertical) {
  // Raised slab: dark front face, lit top face, brick ticks, mossy foot.
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(x + 3, y + h - 3, w, 7);
  ctx.fillStyle = PALETTE.wallFace;
  ctx.fillRect(x, y + 9, w, h - 9);
  ctx.fillStyle = PALETTE.wallTop;
  ctx.fillRect(x, y, w, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, w, 3);
  ctx.strokeStyle = 'rgba(10,14,22,0.55)'; ctx.lineWidth = 1.3;
  const step = 21;
  if (vertical) {
    for (let yy = y + 16; yy < y + h - 4; yy += step) {
      ctx.beginPath(); ctx.moveTo(x + 2, yy); ctx.lineTo(x + w - 2, yy); ctx.stroke();
    }
  } else {
    for (let xx = x + 14; xx < x + w - 4; xx += step) {
      ctx.beginPath(); ctx.moveTo(xx, y + 12); ctx.lineTo(xx, y + h - 3); ctx.stroke();
    }
  }
}

function drawWalls(ctx, state, cam) {
  const maze = state.maze;
  const thick = 15;
  const x0 = Math.max(0, Math.floor(cam.camX / TILE) - 1), x1 = Math.min(maze.cols - 1, Math.ceil((cam.camX + VIEW.worldW) / TILE));
  const y0 = Math.max(0, Math.floor(cam.camY / TILE) - 1), y1 = Math.min(maze.rows - 1, Math.ceil((cam.camY + VIEW.worldH) / TILE));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const walls = maze.walls[cellIndex(maze, x, y)];
      const px = sx(cam, x), py = sy(cam, y);
      if (walls & 1) drawWallSlab(ctx, px - 2, py - thick / 2 - 7, TILE + 4, thick + 8, false);
      if (walls & 8) drawWallSlab(ctx, px - thick / 2 - 1, py - 8, thick, TILE + 10, true);
      if (y === maze.rows - 1 && (walls & 4)) drawWallSlab(ctx, px - 2, py + TILE - thick / 2 - 7, TILE + 4, thick + 8, false);
      if (x === maze.cols - 1 && (walls & 2)) drawWallSlab(ctx, px + TILE - thick / 2 - 1, py - 8, thick, TILE + 10, true);
    }
  }
}

function drawSentry(ctx, state, cam, sentry, now) {
  const px = sx(cam, sentry.x), py = sy(cam, sentry.y) + Math.sin(now * 5 + sentry.at) * 1.6;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(px, py + 20, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#23202e';
  ctx.beginPath();
  ctx.moveTo(px - 13, py + 20); ctx.quadraticCurveTo(px - 15, py - 16, px, py - 24);
  ctx.quadraticCurveTo(px + 15, py - 16, px + 13, py + 20); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,93,93,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#0c0a12';
  ctx.beginPath(); ctx.ellipse(px, py - 13, 8.5, 9.5, 0, 0, Math.PI * 2); ctx.fill();
  const glow = 0.55 + sentry.alert * 0.45;
  ctx.save(); ctx.shadowColor = PALETTE.danger; ctx.shadowBlur = 10 * glow;
  ctx.fillStyle = PALETTE.danger;
  ctx.beginPath(); ctx.arc(px - 3.6, py - 13, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(px + 3.6, py - 13, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (sentry.alert > 0.35) {
    ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = PALETTE.danger;
    ctx.fillText('!', px, py - 32);
  }
}

function drawPlayer(ctx, state, cam, now) {
  const p = state.player;
  const bob = p.moving ? Math.abs(Math.sin(p.bob)) * 3.4 : Math.sin(now * 2) * 1.1;
  const px = sx(cam, p.x), py = sy(cam, p.y) - bob;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(px, sy(cam, p.y) + 21, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak body.
  const cloak = ctx.createLinearGradient(px, py - 26, px, py + 22);
  cloak.addColorStop(0, '#7a3b2e'); cloak.addColorStop(1, '#4a2119');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(px - 14, py + 21); ctx.quadraticCurveTo(px - 16, py - 14, px, py - 25);
  ctx.quadraticCurveTo(px + 16, py - 14, px + 14, py + 21); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#5d2b20';
  ctx.beginPath(); ctx.ellipse(px, py - 17, 10, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.ellipse(px + p.facing * 2, py - 15, 6.4, 7.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a1a12';
  ctx.beginPath(); ctx.arc(px + p.facing * 4.4, py - 16, 1.4, 0, Math.PI * 2); ctx.fill();
  // Lantern in hand, swinging with the bob.
  const lx = px + p.facing * 17, ly = py + 4 + Math.sin(p.bob * 0.9) * 2.4;
  ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(px + p.facing * 9, py - 2); ctx.lineTo(lx, ly - 9); ctx.stroke();
  ctx.save(); ctx.shadowColor = PALETTE.ember; ctx.shadowBlur = 24;
  ctx.fillStyle = '#3a2a12';
  ctx.beginPath(); ctx.roundRect(lx - 6.5, ly - 9, 13, 17, 3); ctx.fill();
  ctx.fillStyle = PALETTE.emberHot;
  ctx.beginPath(); ctx.ellipse(lx, ly, 3.6, 5.4 + Math.sin(now * 9) * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFogAndGlow(ctx, state, cam, now) {
  const px = sx(cam, state.player.x), py = sy(cam, state.player.y);
  const view = (state.level.view + (state.flareTimer > 0 ? 2.6 : 0)) * TILE;
  const fog = ctx.createRadialGradient(px, py, view * 0.34, px, py, view * 1.22);
  fog.addColorStop(0, 'rgba(4,6,12,0)');
  fog.addColorStop(0.62, 'rgba(4,6,12,0.34)');
  fog.addColorStop(1, 'rgba(4,6,12,0.93)');
  ctx.fillStyle = fog;
  ctx.fillRect(VIEW.worldX, VIEW.worldY, VIEW.worldW, VIEW.worldH);
  const oilDim = state.oil < 18 ? 0.55 + Math.sin(now * 7) * 0.14 : 1;
  const glow = ctx.createRadialGradient(px, py, 8, px, py, view * 0.78);
  glow.addColorStop(0, `rgba(255,180,84,${0.30 * oilDim})`);
  glow.addColorStop(0.55, `rgba(255,150,60,${0.11 * oilDim})`);
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(VIEW.worldX, VIEW.worldY, VIEW.worldW, VIEW.worldH);
}

export function drawWorld(ctx, state, now) {
  const cam = cameraFor(state);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(VIEW.worldX, VIEW.worldY, VIEW.worldW, VIEW.worldH, 12); ctx.clip();
  ctx.fillStyle = '#0d1420';
  ctx.fillRect(VIEW.worldX, VIEW.worldY, VIEW.worldW, VIEW.worldH);
  drawFloor(ctx, state, cam);
  drawThreadAndChalk(ctx, state, cam);
  drawItems(ctx, state, cam, now);
  drawWalls(ctx, state, cam);
  for (const sentry of state.sentries) drawSentry(ctx, state, cam, sentry, now);
  drawPlayer(ctx, state, cam, now);
  drawFogAndGlow(ctx, state, cam, now);
  drawExit(ctx, state, cam, now); // beacon + label pierce the fog, by design
  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(sx(cam, particle.x), sy(cam, particle.y), particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(VIEW.worldX, VIEW.worldY, VIEW.worldW, VIEW.worldH, 12); ctx.stroke();
  return cam;
}
