// Keyboard and mouse: WASD/arrows move, Shift sprints (burns oil), Space
// flares, C chalks, T follows the thread home, P pauses, M mutes, R restarts.
// Clicking an explored corridor walks there; panel buttons mirror the keys.
import { ensureAudio, toggleMute } from './audio.js';

export function createInput(canvas, hooks) {
  const input = { up: false, down: false, left: false, right: false, sprint: false };
  const keys = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  };
  window.addEventListener('keydown', (event) => {
    ensureAudio();
    if (keys[event.code]) { input[keys[event.code]] = true; event.preventDefault(); }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.sprint = true;
    if (event.repeat) return;
    if (event.code === 'Space') { hooks.onFlare(); event.preventDefault(); }
    if (event.code === 'KeyC') hooks.onChalk();
    if (event.code === 'KeyT') hooks.onThread();
    if (event.code === 'KeyP' || event.code === 'Escape') hooks.onPause();
    if (event.code === 'KeyM') hooks.onMute(toggleMute());
    if (event.code === 'KeyR') hooks.onRestart();
    if (event.code === 'Enter') hooks.onAdvance();
  });
  window.addEventListener('keyup', (event) => {
    if (keys[event.code]) input[keys[event.code]] = false;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.sprint = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    hooks.onClick(x, y, event.button);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}
