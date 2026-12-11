let ctx: AudioContext | null = null;
let master: AudioNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted: boolean | null = null;
const listeners = new Set<() => void>();

const KEY = "chess-muted";

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C =
      window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

// Shared output: gentle compression so stacked sounds (captures, castles) don't clip.
function out(c: AudioContext): AudioNode {
  if (!master) {
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    const g = c.createGain();
    g.gain.value = 0.9;
    comp.connect(g).connect(c.destination);
    master = comp;
  }
  return master;
}

function noise(c: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.05), c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function isMuted() {
  if (muted === null) {
    try {
      muted = localStorage.getItem(KEY) === "1";
    } catch {
      muted = false;
    }
  }
  return muted;
}

// Inharmonic partial ratios of a struck wooden bar: this is what makes it sound like wood, not a bell.
const MODES = [
  { ratio: 1, gain: 1, decay: 1 },
  { ratio: 2.76, gain: 0.45, decay: 0.55 },
  { ratio: 5.4, gain: 0.2, decay: 0.3 },
];

// freq = pitch of the wood, gain = loudness, dur = main decay (s), delay = start offset (s)
function knock(freq: number, gain: number, dur: number, delay = 0) {
  const c = ac();
  if (!c || isMuted()) return;
  const t = c.currentTime + delay;
  const dest = out(c);
  const f = freq * (1 + (Math.random() - 0.5) * 0.06); // slight variation so repeats don't sound identical

  // 1. Contact click: a few ms of filtered noise
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = Math.min(f * 4, 6000);
  bp.Q.value = 0.9;
  const ng = c.createGain();
  ng.gain.setValueAtTime(gain * 0.8, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
  src.connect(bp).connect(ng).connect(dest);
  src.start(t);
  src.stop(t + 0.03);

  // 2. Resonant wood body: fast attack, short inharmonic partials
  for (const m of MODES) {
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.value = f * m.ratio;
    const g = c.createGain();
    const d = dur * m.decay;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain * m.gain, t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + d + 0.02);
  }

  // 3. Soft low "table" thud for weight, kept very short
  const lo = c.createOscillator();
  lo.type = "sine";
  lo.frequency.setValueAtTime(f * 0.4, t);
  lo.frequency.exponentialRampToValueAtTime(f * 0.28, t + 0.04);
  const lg = c.createGain();
  lg.gain.setValueAtTime(gain * 0.35, t);
  lg.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  lo.connect(lg).connect(dest);
  lo.start(t);
  lo.stop(t + 0.06);
}

// Soft mallet tone (marimba-ish) for check / game end
function tone(freq: number, gain: number, dur: number, delay = 0) {
  const c = ac();
  if (!c || isMuted()) return;
  const t = c.currentTime + delay;
  const dest = out(c);
  for (const [ratio, gm, dm] of [
    [1, 1, 1],
    [4, 0.25, 0.25],
  ] as const) {
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.value = freq * ratio;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain * gm, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * dm);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur * dm + 0.02);
  }
}

export const sfx = {
  move: () => knock(400, 0.3, 0.07),
  capture: () => {
    knock(400, 0.45, 0.1);
    knock(720, 0.25, 0.05, 0.03);
  },
  castle: () => {
    knock(520, 0.28, 0.07);
    knock(450, 0.28, 0.07, 0.12);
  },
  check: () => {
    knock(520, 0.3, 0.07);
    tone(880, 0.1, 0.25, 0.06);
  },
  end: () => {
    tone(523, 0.14, 0.3);
    tone(659, 0.14, 0.3, 0.1);
    tone(784, 0.14, 0.5, 0.2);
  },
  tick: () => knock(1100, 0.1, 0.03),
  click: () => knock(900, 0.12, 0.035),
  isMuted,
  setMuted(m: boolean) {
    muted = m;
    try {
      localStorage.setItem(KEY, m ? "1" : "0");
    } catch {}
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};
