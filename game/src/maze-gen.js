// Procedural maze generation with a solvability contract:
// recursive backtracker + braided loops, exit at the farthest cell from the start,
// keys hidden in dead ends reachable before their gate, gates seated on the
// solution path so a locked gate always changes the route you must take.
import { makeRng, shuffle } from './rng.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 1, opposite: 4, name: 'north' },
  { dx: 1, dy: 0, wall: 2, opposite: 8, name: 'east' },
  { dx: 0, dy: 1, wall: 4, opposite: 1, name: 'south' },
  { dx: -1, dy: 0, wall: 8, opposite: 2, name: 'west' },
];

export const cellIndex = (maze, x, y) => y * maze.cols + x;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;

export function openNeighbours(maze, x, y, blocked = null) {
  const walls = maze.walls[cellIndex(maze, x, y)];
  const out = [];
  for (const dir of DIRS) {
    if (walls & dir.wall) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blocked && blocked.has(cellIndex(maze, nx, ny))) continue;
    out.push({ x: nx, y: ny, dir });
  }
  return out;
}

export function bfsDistances(maze, sx, sy, blocked = null) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [cellIndex(maze, sx, sy)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % maze.cols, cy = Math.floor(cur / maze.cols);
    for (const next of openNeighbours(maze, cx, cy, blocked)) {
      const ni = cellIndex(maze, next.x, next.y);
      if (dist[ni] === -1) { dist[ni] = dist[cur] + 1; queue.push(ni); }
    }
  }
  return dist;
}

export function bfsPath(maze, sx, sy, tx, ty, blocked = null) {
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const start = cellIndex(maze, sx, sy), target = cellIndex(maze, tx, ty);
  prev[start] = -1;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === target) break;
    const cx = cur % maze.cols, cy = Math.floor(cur / maze.cols);
    for (const next of openNeighbours(maze, cx, cy, blocked)) {
      const ni = cellIndex(maze, next.x, next.y);
      if (prev[ni] === -2) { prev[ni] = cur; queue.push(ni); }
    }
  }
  if (prev[target] === -2) return null;
  const path = [];
  for (let cur = target; cur !== -1; cur = prev[cur]) {
    path.push({ x: cur % maze.cols, y: Math.floor(cur / maze.cols) });
  }
  return path.reverse();
}

function carvePassages(maze, rng) {
  const visited = new Uint8Array(maze.cols * maze.rows);
  const stack = [{ x: 0, y: maze.rows - 1 }];
  visited[cellIndex(maze, 0, maze.rows - 1)] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((dir) => {
      const nx = cur.x + dir.dx, ny = cur.y + dir.dy;
      return inBounds(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[Math.floor(rng() * options.length)];
    const nx = cur.x + dir.dx, ny = cur.y + dir.dy;
    maze.walls[cellIndex(maze, cur.x, cur.y)] &= ~dir.wall;
    maze.walls[cellIndex(maze, nx, ny)] &= ~dir.opposite;
    visited[cellIndex(maze, nx, ny)] = 1;
    stack.push({ x: nx, y: ny });
  }
}

function braidLoops(maze, rng, share) {
  // Knock out a few extra walls so wrong turns loop back instead of always
  // ending in a dead end: route choice, not just backtracking.
  let removed = 0;
  const attempts = Math.floor(maze.cols * maze.rows * share);
  for (let i = 0; i < attempts; i++) {
    const x = Math.floor(rng() * maze.cols), y = Math.floor(rng() * maze.rows);
    const dir = DIRS[Math.floor(rng() * DIRS.length)];
    const nx = x + dir.dx, ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (maze.walls[cellIndex(maze, x, y)] & dir.wall) {
      maze.walls[cellIndex(maze, x, y)] &= ~dir.wall;
      maze.walls[cellIndex(maze, nx, ny)] &= ~dir.opposite;
      removed++;
    }
  }
  return removed;
}

function deadEnds(maze, dist) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (openNeighbours(maze, x, y).length === 1 && dist[cellIndex(maze, x, y)] > 4) {
        out.push({ x, y, dist: dist[cellIndex(maze, x, y)] });
      }
    }
  }
  return out.sort((a, b) => b.dist - a.dist);
}

export function generateMaze(level, seed) {
  const rng = makeRng(seed);
  const maze = {
    cols: level.cols, rows: level.rows,
    walls: new Uint8Array(level.cols * level.rows).fill(15),
    start: { x: 0, y: level.rows - 1 },
    exit: null, keys: [], gates: [], flasks: [], solution: null, loops: 0,
  };
  carvePassages(maze, rng);
  maze.loops = braidLoops(maze, rng, level.braid);

  const dist = bfsDistances(maze, maze.start.x, maze.start.y);
  let farthest = maze.start, best = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = dist[cellIndex(maze, x, y)];
      if (d > best) { best = d; farthest = { x, y }; }
    }
  }
  maze.exit = farthest;
  maze.solution = bfsPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);

  // Gates sit on the solution path; each key waits in a dead end that is
  // reachable without crossing its gate, so the level is always solvable.
  const ends = shuffle(rng, deadEnds(maze, dist).slice(0, 14));
  const usedEnds = new Set();
  // Seat every gate first, then place keys against the full gate set:
  // key k must be reachable with gates k..end shut (earlier gates open),
  // preferring a dead end, else the farthest reachable side cell.
  const gateCells = [];
  for (let k = 0; k < level.keys; k++) {
    const share = level.keys === 1 ? 0.58 : (k === 0 ? 0.42 : 0.74);
    const at = Math.min(maze.solution.length - 2, Math.max(3, Math.floor(maze.solution.length * share)));
    gateCells.push({ x: maze.solution[at].x, y: maze.solution[at].y, id: k, open: false });
  }
  const solutionSet = new Set(maze.solution.map((c) => cellIndex(maze, c.x, c.y)));
  for (let k = 0; k < gateCells.length; k++) {
    const blocked = new Set(gateCells.slice(k).map((g) => cellIndex(maze, g.x, g.y)));
    const reachable = bfsDistances(maze, maze.start.x, maze.start.y, blocked);
    let keySpot = ends.find((end) => !usedEnds.has(cellIndex(maze, end.x, end.y))
      && reachable[cellIndex(maze, end.x, end.y)] > 3
      && !(end.x === maze.exit.x && end.y === maze.exit.y));
    if (!keySpot) {
      let bestDist = 5;
      for (let y = 0; y < maze.rows; y++) {
        for (let x = 0; x < maze.cols; x++) {
          const idx = cellIndex(maze, x, y);
          if (usedEnds.has(idx) || solutionSet.has(idx)) continue;
          if (reachable[idx] > bestDist) { bestDist = reachable[idx]; keySpot = { x, y }; }
        }
      }
    }
    if (keySpot) {
      usedEnds.add(cellIndex(maze, keySpot.x, keySpot.y));
      maze.keys.push({ x: keySpot.x, y: keySpot.y, id: k, taken: false });
      maze.gates.push(gateCells[k]);
    }
  }

  // Oil flasks reward checking dead ends instead of only rushing the beacon.
  for (const end of ends) {
    if (maze.flasks.length >= 3) break;
    const idx = cellIndex(maze, end.x, end.y);
    if (usedEnds.has(idx)) continue;
    usedEnds.add(idx);
    maze.flasks.push({ x: end.x, y: end.y, taken: false });
  }
  return maze;
}

export function blockedCells(maze, keysHeld) {
  // A gate cell blocks movement until its key is held; then it swings open.
  const blocked = new Set();
  for (const gate of maze.gates) {
    if (!gate.open && keysHeld <= gate.id) blocked.add(cellIndex(maze, gate.x, gate.y));
  }
  return blocked;
}
