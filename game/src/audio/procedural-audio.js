// Procedural WebAudio: engine hum, scoop splash and warning beep. No audio files, no
// network. Everything is lazy and no-ops until the first user gesture; screenshot scenes
// never create an AudioContext.

let audioContext = null;
let engineOsc = null;
let engineGain = null;

function ensureContext() {
  if (audioContext) return audioContext;
  try {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  } catch {
    return null;
  }
  return audioContext;
}

/** Start the engine tone; call again with the throttle to change its pitch and volume. */
export function startEngineTone(throttle) {
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') void ctx.resume();
  if (!engineOsc) {
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.03;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineOsc.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
  }
  engineOsc.frequency.value = 55 + throttle * 70;
  engineGain.gain.value = 0.02 + throttle * 0.05;
}

/** A short filtered-noise splash for scooping and releasing water. */
export function playSplash() {
  const ctx = ensureContext();
  if (!ctx) return;
  const duration = 0.35;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  const gain = ctx.createGain();
  gain.gain.value = 0.18;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

/** Two-beep warning for the CROWN event and low fuel. */
export function playWarning() {
  const ctx = ensureContext();
  if (!ctx) return;
  for (let i = 0; i < 2; i += 1) {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 620;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.22);
    gain.gain.setValueAtTime(0, ctx.currentTime + i * 0.22 + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + i * 0.22);
    osc.stop(ctx.currentTime + i * 0.22 + 0.18);
  }
}
