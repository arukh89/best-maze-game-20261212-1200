// Run state and rules: timed and counted movement, lantern oil, keys and
// gates, chalk marks, the backtrack thread, flare reveals, and scoring.
// A wrong turn costs time and steps; a sentry catch costs both plus oil.
import { LEVELS, PLAYER_SPEED, SPRINT_SPEED, FLARE_OIL, CATCH_PENALTY } from './config.js';
import { generateMaze, bfsPath, blockedCells, cellIndex, openNeighbours, DIRS } from './maze-gen.js';
import { spawnSentries, updateSentries } from './sentries.js';
import { makeRng } from './rng.js';
import { sfx } from './audio.js';

export function createRun(seedBase = 20261213) {
  return {
    seedBase, levelIndex: 0, phase: 'menu', // menu | playing | levelClear | crown | paused
    totalTime: 0, totalSteps: 0, catches: 0, flares: 0,
    level: null, maze: null, player: null, sentries: [],
    explored: new Set(), chalk: new Set(), thread: [],
    time: 0, steps: 0, oil: 100, keysHeld: 0, flareTimer: 0,
    message: '', messageTimer: 0, shake: 0, particles: [],
    autoPath: null, checkpoint: null, lastCell: null, deadEndCool: 0,
    results: [],
  };
}

export function startLevel(state, levelIndex) {
  const level = LEVELS[levelIndex];
  const seed = state.seedBase + levelIndex * 7919;
  state.levelIndex = levelIndex;
  state.level = level;
  state.maze = generateMaze(level, seed);
  state.player = {
    x: state.maze.start.x + 0.5, y: state.maze.start.y + 0.5,
    vx: 0, vy: 0, facing: 1, bob: 0, moving: false,
  };
  state.sentries = spawnSentries(state.maze, level.sentries, makeRng(seed + 13));
  state.explored = new Set();
  state.chalk = new Set();
  state.thread = [{ x: state.maze.start.x, y: state.maze.start.y }];
  state.checkpoint = { ...state.maze.start };
  state.lastCell = { ...state.maze.start };
  state.time = 0; state.steps = 0; state.oil = level.oil; state.keysHeld = 0;
  state.flareTimer = 0; state.autoPath = null; state.particles = [];
  state.phase = 'playing';
  revealAround(state, level.view);
  say(state, level.objective, 4.5);
  return state;
}

export function say(state, text, seconds = 3) {
  state.message = text;
  state.messageTimer = seconds;
}

export function playerCell(state) {
  return { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
}

export function revealAround(state, radius) {
  const cell = playerCell(state);
  const r = Math.ceil(radius);
  for (let y = cell.y - r; y <= cell.y + r; y++) {
    for (let x = cell.x - r; x <= cell.x + r; x++) {
      if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
      const dx = x - cell.x, dy = y - cell.y;
      if (dx * dx + dy * dy <= radius * radius) state.explored.add(cellIndex(state.maze, x, y));
    }
  }
}

function wallBlocks(state, fromX, fromY, dir) {
  const maze = state.maze;
  if (maze.walls[cellIndex(maze, fromX, fromY)] & dir.wall) return true;
  const nx = fromX + dir.dx, ny = fromY + dir.dy;
  if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) return true;
  const gate = maze.gates.find((g) => g.x === nx && g.y === ny && !g.open);
  if (gate) {
    if (state.keysHeld > gate.id) {
      gate.open = true;
      state.checkpoint = { x: nx, y: ny };
      say(state, 'The brass key turns. Gate open — checkpoint set.', 3.5);
      sfx.gate();
      burst(state, nx + 0.5, ny + 0.5, '#ffd166', 26);
      return false;
    }
    return 'locked';
  }
  return false;
}

function tryMove(state, dx, dy, dt, speed) {
  const p = state.player;
  const radius = 0.30;
  // Axis-separated movement with wall checks gives clean corner sliding.
  for (const axis of ['x', 'y']) {
    const delta = (axis === 'x' ? dx : dy) * speed * dt;
    if (!delta) continue;
    const nx = axis === 'x' ? p.x + delta : p.x;
    const ny = axis === 'y' ? p.y + delta : p.y;
    const cellX = Math.floor(p.x), cellY = Math.floor(p.y);
    const dir = axis === 'x'
      ? (delta > 0 ? DIRS[1] : DIRS[3])
      : (delta > 0 ? DIRS[2] : DIRS[0]);
    const edge = axis === 'x'
      ? (delta > 0 ? cellX + 1 - radius : cellX + radius)
      : (delta > 0 ? cellY + 1 - radius : cellY + radius);
    const crossing = axis === 'x'
      ? (delta > 0 ? nx > edge : nx < edge)
      : (delta > 0 ? ny > edge : ny < edge);
    if (crossing) {
      const blocked = wallBlocks(state, cellX, cellY, dir);
      if (blocked) {
        if (axis === 'x') p.x = edge; else p.y = edge;
        if (blocked === 'locked') {
          say(state, 'Locked gate. The brass key is somewhere in a dead end.', 2.5);
          sfx.bump();
        }
        state.shake = Math.max(state.shake, 0.12);
        continue;
      }
    }
    p.x = Math.max(radius, Math.min(state.maze.cols - radius, nx));
    p.y = Math.max(radius, Math.min(state.maze.rows - radius, ny));
  }
}

export function burst(state, x, y, color, count = 18) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 1.8;
    state.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.7,
      life: 0.7 + Math.random() * 0.7, maxLife: 1.4, color, size: 2 + Math.random() * 3,
    });
  }
}

function onEnterCell(state, cell) {
  state.steps++;
  state.thread.push({ ...cell });
  if (state.thread.length > 400) state.thread.shift();
  sfx.step();
  revealAround(state, state.level.view + (state.flareTimer > 0 ? 2.4 : 0));

  for (const key of state.maze.keys) {
    if (!key.taken && key.x === cell.x && key.y === cell.y) {
      key.taken = true;
      state.keysHeld++;
      say(state, `Brass key ${state.keysHeld} of ${state.maze.keys.length} found. Now the gate.`, 3.5);
      sfx.key();
      burst(state, cell.x + 0.5, cell.y + 0.5, '#ffd166', 30);
    }
  }
  for (const flask of state.maze.flasks) {
    if (!flask.taken && flask.x === cell.x && flask.y === cell.y) {
      flask.taken = true;
      state.oil = Math.min(state.level.oil, state.oil + 30);
      say(state, 'Oil flask. Lantern topped up +30.', 2.5);
      sfx.flask();
      burst(state, cell.x + 0.5, cell.y + 0.5, '#ffb454', 18);
    }
  }
  // Dead-end cue: the corridor visibly and audibly ends, so backtracking
  // feels like information, not punishment.
  if (openNeighbours(state.maze, cell.x, cell.y).length === 1
      && !(cell.x === state.maze.exit.x && cell.y === state.maze.exit.y)
      && state.deadEndCool <= 0) {
    state.deadEndCool = 4;
    sfx.deadEnd();
    say(state, 'Dead end. Chalk it (C) so the map remembers.', 2.2);
  }
  if (cell.x === state.maze.exit.x && cell.y === state.maze.exit.y) finishLevel(state);
}

export function finishLevel(state) {
  const par = state.maze.solution.length;
  const efficiency = par / Math.max(par, state.steps);
  const stars = efficiency > 0.72 && state.catches === 0 ? 3 : efficiency > 0.45 ? 2 : 1;
  state.results.push({
    level: state.level.name, time: state.time, steps: state.steps,
    par, stars, oilLeft: Math.round(state.oil),
  });
  state.totalTime += state.time;
  state.totalSteps += state.steps;
  burst(state, state.maze.exit.x + 0.5, state.maze.exit.y + 0.5, '#3fe0c5', 60);
  burst(state, state.maze.exit.x + 0.5, state.maze.exit.y + 0.5, '#ffd98a', 40);
  if (state.levelIndex >= LEVELS.length - 1) {
    state.phase = 'crown';
    sfx.crown();
  } else {
    state.phase = 'levelClear';
    sfx.levelClear();
  }
}

export function useFlare(state) {
  if (state.phase !== 'playing') return;
  if (state.oil < FLARE_OIL) { say(state, 'Not enough oil to flare. Find a flask.', 2.5); return; }
  state.oil -= FLARE_OIL;
  state.flares++;
  state.flareTimer = 2.6;
  revealAround(state, state.level.view + 3.2);
  say(state, 'Flare! The map fills around you — oil burns faster.', 2.5);
  sfx.flare();
  burst(state, state.player.x, state.player.y, '#ffb454', 34);
}

export function toggleChalk(state) {
  if (state.phase !== 'playing') return;
  const cell = playerCell(state);
  const idx = cellIndex(state.maze, cell.x, cell.y);
  if (state.chalk.has(idx)) state.chalk.delete(idx); else state.chalk.add(idx);
  sfx.chalk();
}

export function followThread(state) {
  // Walk the ember thread back to the start: safe, but time and steps count.
  if (state.phase !== 'playing') return;
  const cell = playerCell(state);
  const path = bfsPath(state.maze, cell.x, cell.y, state.maze.start.x, state.maze.start.y,
    blockedCells(state.maze, state.keysHeld));
  if (path && path.length > 1) {
    state.autoPath = path.slice(1);
    say(state, 'Following the ember thread back. Time still counts.', 2.5);
  }
}

export function walkTo(state, tx, ty) {
  if (state.phase !== 'playing') return false;
  const cell = playerCell(state);
  const path = bfsPath(state.maze, cell.x, cell.y, tx, ty, blockedCells(state.maze, state.keysHeld));
  if (!path || path.length < 2) return false;
  // Only walk routes through explored ground: the map you filled is the
  // map you can trust, which keeps discovery meaningful.
  const known = path.slice(1).every((c) => state.explored.has(cellIndex(state.maze, c.x, c.y)));
  if (!known) { say(state, 'That corridor is not on your map yet.', 2.2); return false; }
  state.autoPath = path.slice(1);
  return true;
}

function updateAutoPath(state, dt) {
  if (!state.autoPath || !state.autoPath.length) return false;
  const target = state.autoPath[0];
  const dx = target.x + 0.5 - state.player.x;
  const dy = target.y + 0.5 - state.player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.08) { state.autoPath.shift(); return state.autoPath.length > 0; }
  tryMove(state, dx / dist, dy / dist, dt, PLAYER_SPEED * 1.05);
  state.player.facing = dx >= 0 ? 1 : -1;
  return true;
}

export function update(state, input, dt) {
  state.messageTimer = Math.max(0, state.messageTimer - dt);
  state.shake = Math.max(0, state.shake - dt);
  state.deadEndCool = Math.max(0, state.deadEndCool - dt);
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 1.6 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.phase !== 'playing') return;

  state.time += dt;
  state.flareTimer = Math.max(0, state.flareTimer - dt);
  const sprinting = input.sprint && state.oil > 0;
  state.oil = Math.max(0, state.oil - dt * (sprinting ? 2.6 : 0.55) - (state.flareTimer > 0 ? dt * 1.4 : 0));

  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const manual = dx !== 0 || dy !== 0;
  if (manual) {
    state.autoPath = null;
    const len = Math.hypot(dx, dy);
    dx /= len; dy /= len;
    tryMove(state, dx, dy, dt, sprinting ? SPRINT_SPEED : PLAYER_SPEED);
    if (dx) state.player.facing = dx > 0 ? 1 : -1;
    state.player.moving = true;
  } else {
    state.player.moving = updateAutoPath(state, dt);
  }
  if (state.player.moving) state.player.bob += dt * (sprinting ? 13 : 10);

  const cell = playerCell(state);
  if (cell.x !== state.lastCell.x || cell.y !== state.lastCell.y) {
    state.lastCell = cell;
    onEnterCell(state, cell);
    if (state.phase !== 'playing') return;
  }

  if (updateSentries(state, dt)) {
    state.catches++;
    state.time += CATCH_PENALTY;
    state.oil = Math.max(0, state.oil - 12);
    state.player.x = state.checkpoint.x + 0.5;
    state.player.y = state.checkpoint.y + 0.5;
    state.lastCell = { ...state.checkpoint };
    state.autoPath = null;
    state.shake = 0.45;
    say(state, `Caught! Back to the checkpoint, +${CATCH_PENALTY}s, oil spilled.`, 3.5);
    sfx.caught();
    burst(state, state.player.x, state.player.y, '#ff5d5d', 30);
  }
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
