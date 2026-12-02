// Synthesized sound effects with WebAudio. No audio files, no network.
// Safe to import in Node: every method no-ops without a window.
let ctx = null;
let muted = false;
let rainNode = null;

function ac() {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type = 'sine', vol = 0.12, when = 0, slideTo = null) {
  const c = ac();
  if (!c || muted) return;
  const t0 = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(dur, vol = 0.1, filterFreq = 1200, when = 0) {
  const c = ac();
  if (!c || muted) return;
  const t0 = c.currentTime + when;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filterFreq;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
}

export const sfx = {
  unlock() {
    ac();
  },
  toggleMute() {
    muted = !muted;
    if (muted) this.stopRain();
    return muted;
  },
  isMuted() {
    return muted;
  },
  dig() {
    noise(0.14, 0.16, 500);
    tone(90, 0.12, 'triangle', 0.1, 0, 55);
  },
  plant() {
    tone(520, 0.09, 'sine', 0.1);
    tone(780, 0.12, 'sine', 0.09, 0.07);
  },
  water() {
    noise(0.35, 0.08, 2400);
    tone(900, 0.3, 'sine', 0.03, 0, 500);
  },
  harvest() {
    tone(660, 0.09, 'sine', 0.11);
    tone(880, 0.09, 'sine', 0.11, 0.08);
    tone(1320, 0.16, 'sine', 0.1, 0.16);
  },
  coin() {
    tone(1180, 0.08, 'square', 0.05);
    tone(1560, 0.14, 'square', 0.045, 0.07);
  },
  weed() {
    noise(0.16, 0.14, 900);
    tone(300, 0.14, 'sawtooth', 0.05, 0, 140);
  },
  snail() {
    tone(220, 0.18, 'sine', 0.11, 0, 520);
  },
  error() {
    tone(160, 0.16, 'square', 0.07);
    tone(120, 0.2, 'square', 0.06, 0.1);
  },
  refill() {
    tone(420, 0.1, 'sine', 0.09);
    tone(640, 0.1, 'sine', 0.09, 0.09);
    tone(880, 0.16, 'sine', 0.09, 0.18);
  },
  fertilize() {
    tone(500, 0.1, 'triangle', 0.1);
    tone(750, 0.14, 'triangle', 0.1, 0.08);
  },
  dayEnd() {
    [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, i * 0.12));
  },
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, i * 0.13));
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, i * 0.16));
  },
  startRain() {
    const c = ac();
    if (!c || muted || rainNode) return;
    const len = c.sampleRate * 2;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1600;
    const g = c.createGain();
    g.gain.value = 0.035;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
    rainNode = { src, g };
  },
  stopRain() {
    if (!rainNode) return;
    try {
      rainNode.g.gain.setTargetAtTime(0.0001, ac().currentTime, 0.2);
      rainNode.src.stop(ac().currentTime + 0.8);
    } catch {
      /* already stopped */
    }
    rainNode = null;
  },
};
