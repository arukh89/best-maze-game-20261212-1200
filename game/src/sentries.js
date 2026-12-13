// Sentry patrols: each sentry walks a fixed route between two far cells on
// the solution side of the maze, so timing a crossing is a real decision and
// a wrong turn into their row costs the run time, not just steps.
import { SENTRY_STEP } from './config.js';

export function spawnSentries(maze, count, rng) {
  const sentries = [];
  const solution = maze.solution;
  for (let i = 0; i < count; i++) {
    // Patrol a short stretch of the solution corridor (9-13 cells), so
    // crossing is a timing decision, never a whole-map camp.
    const anchorAt = Math.floor(solution.length * (0.32 + 0.22 * i));
    const length = 9 + i * 2;
    const from = Math.max(2, Math.min(solution.length - length - 2, anchorAt));
    const route = solution.slice(from, from + length);
    sentries.push({
      route, at: Math.floor(rng() * route.length), dir: 1,
      x: route[0].x + 0.5, y: route[0].y + 0.5,
      cellX: route[0].x, cellY: route[0].y,
      timer: rng() * SENTRY_STEP, alert: 0,
    });
    const s = sentries[sentries.length - 1];
    s.cellX = route[s.at].x; s.cellY = route[s.at].y;
    s.x = s.cellX + 0.5; s.y = s.cellY + 0.5;
  }
  return sentries;
}

export function updateSentries(state, dt) {
  let caught = false;
  for (const sentry of state.sentries) {
    sentry.timer += dt;
    sentry.alert = Math.max(0, sentry.alert - dt * 2);
    while (sentry.timer >= SENTRY_STEP) {
      sentry.timer -= SENTRY_STEP;
      let next = sentry.at + sentry.dir;
      if (next < 0 || next >= sentry.route.length) {
        sentry.dir *= -1;
        next = sentry.at + sentry.dir;
      }
      sentry.at = Math.max(0, Math.min(sentry.route.length - 1, next));
      sentry.cellX = sentry.route[sentry.at].x;
      sentry.cellY = sentry.route[sentry.at].y;
    }
    // Smooth glide between patrol cells.
    const tx = sentry.cellX + 0.5, ty = sentry.cellY + 0.5;
    const k = Math.min(1, dt * 7);
    sentry.x += (tx - sentry.x) * k;
    sentry.y += (ty - sentry.y) * k;
    const dx = sentry.x - state.player.x, dy = sentry.y - state.player.y;
    // A catch needs sustained contact: brushing past a sentry in a narrow
    // corridor fills its alert, but a sprint through breaks contact in time.
    if (dx * dx + dy * dy < 0.36) {
      sentry.contact = (sentry.contact || 0) + dt;
      if (sentry.contact > 0.55) caught = true;
    } else {
      sentry.contact = Math.max(0, (sentry.contact || 0) - dt * 2);
    }
    if (dx * dx + dy * dy < 9) sentry.alert = Math.min(1, sentry.alert + dt * 3);
  }
  return caught;
}
