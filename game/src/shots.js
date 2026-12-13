// Staged screenshot states (?shot=cover|key|sentry|finish): the game's own
// render code, posed mid-run so each shot shows a maze, the marked exit,
// a half-filled map, and the TIME / STEPS counters at a glance.
import { startLevel, revealAround, finishLevel } from './state.js';
import { bfsPath, cellIndex } from './maze-gen.js';

function walkSolution(state, share) {
  const path = state.maze.solution;
  const at = Math.max(1, Math.floor(path.length * share));
  for (let i = 0; i <= at; i++) {
    state.player.x = path[i].x + 0.5;
    state.player.y = path[i].y + 0.5;
    state.thread.push({ ...path[i] });
    revealAround(state, state.level.view);
  }
  state.steps = at + Math.floor(at * 0.35);
  state.time = at * 2.7;
  state.lastCell = { ...path[at] };
  // A couple of explored side corridors make the filled map read as earned.
  for (const cell of path.slice(0, at)) {
    const side = bfsPath(state.maze, cell.x, cell.y, cell.x, Math.min(state.maze.rows - 1, cell.y + 2));
    if (side) for (const c of side) state.explored.add(cellIndex(state.maze, c.x, c.y));
  }
  return path[at];
}

export function stageShot(state, shot) {
  if (shot === 'cover') {
    startLevel(state, 1); // Flooded Stacks: key, gate, beacon, half map
    walkSolution(state, 0.52);
    state.keysHeld = 1;
    if (state.maze.keys[0]) state.maze.keys[0].taken = true;
    state.oil = 74;
    state.message = 'Brass key found. Now the gate.';
    state.messageTimer = 99;
  } else if (shot === 'key') {
    startLevel(state, 4); // Sunken Crown, posed at the first gate
    const gate = state.maze.gates[0];
    const before = state.maze.solution[Math.max(0, state.maze.solution.findIndex((c) => c.x === gate.x && c.y === gate.y) - 2)];
    walkSolution(state, 0.42);
    state.player.x = before.x + 0.5;
    state.player.y = before.y + 0.5;
    revealAround(state, state.level.view + 1.5);
    state.keysHeld = 1;
    if (state.maze.keys[0]) state.maze.keys[0].taken = true;
    gate.open = true;
    state.oil = 82;
    state.message = 'The brass key turns. Gate open — checkpoint set.';
    state.messageTimer = 99;
  } else if (shot === 'sentry') {
    startLevel(state, 2);
    const at = walkSolution(state, 0.62);
    if (state.sentries[0]) {
      const s = state.sentries[0];
      s.cellX = Math.min(state.maze.cols - 1, at.x + 2);
      s.cellY = at.y;
      s.x = s.cellX + 0.5; s.y = s.cellY + 0.5; s.alert = 1;
      state.explored.add(cellIndex(state.maze, s.cellX, s.cellY));
    }
    state.flareTimer = 2.2;
    revealAround(state, state.level.view + 3);
    state.oil = 58;
    state.message = 'Sentry in the row — flare lit, map filling.';
    state.messageTimer = 99;
  } else if (shot === 'finish') {
    startLevel(state, 0);
    walkSolution(state, 0.97);
    state.player.x = state.maze.exit.x + 0.5;
    state.player.y = state.maze.exit.y + 0.5;
    revealAround(state, state.level.view + 2);
    state.steps = state.maze.solution.length + 9;
    state.time = 96;
    state.oil = 64;
    finishLevel(state);
    state.messageTimer = 0;
  }
  return state;
}
