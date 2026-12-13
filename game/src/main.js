// Emberline entry point: wires state, input, rendering, and the staged
// screenshot poses. Everything runs offline from static files.
import { VIEW, TILE, LEVELS } from './config.js';
import { createRun, startLevel, update, useFlare, toggleChalk, followThread, walkTo, say } from './state.js';
import { createInput } from './input.js';
import { drawWorld, cameraFor } from './render-world.js';
import { drawHeader, drawPanel, drawOverlay, BUTTONS } from './render-panel.js';
import { stageShot } from './shots.js';
import { ensureAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
document.body.classList.add('playing');

const state = createRun();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(state, shot);
} else {
  startLevel(state, 0);
  state.phase = 'menu';
}

function advance() {
  ensureAudio();
  if (state.phase === 'menu') {
    startLevel(state, 0);
  } else if (state.phase === 'levelClear') {
    startLevel(state, state.levelIndex + 1);
  } else if (state.phase === 'crown') {
    const fresh = createRun(state.seedBase + 104729);
    Object.assign(state, fresh);
    startLevel(state, 0);
  }
}

const input = createInput(canvas, {
  onFlare: () => useFlare(state),
  onChalk: () => toggleChalk(state),
  onThread: () => followThread(state),
  onPause: () => {
    if (state.phase === 'playing') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'playing';
  },
  onMute: (muted) => say(state, muted ? 'Sound off.' : 'Sound on.', 1.6),
  onRestart: () => { if (state.phase !== 'menu') startLevel(state, state.levelIndex); },
  onAdvance: advance,
  onClick: (x, y) => {
    if (state.phase !== 'playing') { advance(); return; }
    for (const button of BUTTONS) {
      if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
        if (button.id === 'flare') useFlare(state);
        if (button.id === 'chalk') toggleChalk(state);
        if (button.id === 'thread') followThread(state);
        if (button.id === 'restart') startLevel(state, state.levelIndex);
        return;
      }
    }
    if (x >= VIEW.worldX && x <= VIEW.worldX + VIEW.worldW && y >= VIEW.worldY && y <= VIEW.worldY + VIEW.worldH) {
      const cam = cameraFor(state);
      const cellX = Math.floor((x - VIEW.worldX + cam.camX) / TILE);
      const cellY = Math.floor((y - VIEW.worldY + cam.camY) / TILE);
      walkTo(state, cellX, cellY);
    }
  },
});

// Deterministic handle for the probe suite and playtest bot.
window.__emberline = { state, startLevel, LEVELS };

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) update(state, input, dt);
  else {
    // Keep particles and the beacon alive in staged poses.
    for (const particle of state.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 1.6 * dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
  }
  const now = nowMs / 1000;
  drawHeader(ctx, state);
  drawWorld(ctx, state, now);
  drawPanel(ctx, state, now);
  drawOverlay(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
