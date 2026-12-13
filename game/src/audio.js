// Synthesized sound only: no audio files, nothing loads over the network.
// A soft stone-room drone underfoot, footsteps, wall bumps, key and gate
// chimes, a flare hiss, a sentry alarm, and a finish arpeggio that lands.
let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startDrone();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain = 0.08, freq = 900, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const amp = ctx.createGain(); amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(master);
  src.start(t0);
}

function startDrone() {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = 'triangle'; osc.frequency.value = 55;
  amp.gain.value = 0.016;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoAmp = ctx.createGain(); lfoAmp.gain.value = 0.007;
  lfo.connect(lfoAmp).connect(amp.gain);
  osc.connect(amp).connect(master);
  osc.start(); lfo.start();
}

export const sfx = {
  step() { noiseBurst(0.05, 0.035, 420); },
  bump() { tone(82, 0.12, 'sine', 0.14, 55); noiseBurst(0.06, 0.05, 240); },
  deadEnd() { tone(196, 0.22, 'triangle', 0.07, 147); },
  key() { tone(1318, 0.16, 'sine', 0.12); tone(1760, 0.24, 'sine', 0.1, null, 0.09); },
  gate() { tone(98, 0.5, 'sawtooth', 0.05, 65); noiseBurst(0.4, 0.05, 300); tone(880, 0.3, 'sine', 0.08, null, 0.32); },
  flask() { tone(659, 0.14, 'sine', 0.09, 988); },
  flare() { noiseBurst(0.45, 0.1, 2400); tone(523, 0.35, 'sine', 0.05, 784); },
  chalk() { noiseBurst(0.09, 0.06, 3200); },
  caught() { tone(392, 0.2, 'square', 0.07, 311); tone(311, 0.34, 'square', 0.07, 233, 0.16); },
  sentryNear() { tone(1175, 0.09, 'sine', 0.045); },
  levelClear() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, null, i * 0.11)); },
  crown() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, null, i * 0.13)); },
};
