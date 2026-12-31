// Every sound is made here with Web Audio: nothing to download, nothing to cache.
// iOS only lets audio start inside a tap, so unlock() runs on Start and on Carry on.
import type { Sound } from './cues';

type Ctx = BaseAudioContext;
interface Voice {
  out: GainNode;
  end: number;
}

const FLOOR = 0.0001;

function voice(ctx: Ctx, to: AudioNode, end: number): Voice {
  const out = ctx.createGain();
  out.connect(to);
  return { out, end };
}

/** One struck partial that rings and fades. */
function ring(ctx: Ctx, v: Voice, freq: number, t: number, gain: number, decay: number): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.frequency.value = freq;
  g.gain.setValueAtTime(FLOOR, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(FLOOR, t + decay);
  osc.connect(g).connect(v.out);
  osc.start(t);
  osc.stop(t + decay + 0.05);
}

const BOWL = [
  [1, 1, 1],
  [2.71, 0.45, 0.6],
  [5.15, 0.18, 0.35],
];
function bowl(ctx: Ctx, to: AudioNode, t: number, freq: number, gain: number, decay: number): Voice {
  const v = voice(ctx, to, t + decay);
  for (const [f, g, d] of BOWL) ring(ctx, v, freq * f, t, gain * g, decay * d);
  return v;
}

/** A soft tone that slides up or down for as long as the breath lasts. */
function glide(ctx: Ctx, to: AudioNode, t: number, len: number, from: number, dest: number): Voice {
  const v = voice(ctx, to, t + len);
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 1400;
  const g = ctx.createGain();
  const peak = 0.13;
  g.gain.setValueAtTime(FLOOR, t);
  g.gain.linearRampToValueAtTime(peak, t + Math.min(0.6, len * 0.3));
  g.gain.setValueAtTime(peak, t + len * 0.6);
  g.gain.linearRampToValueAtTime(FLOOR, t + len);
  low.connect(g).connect(v.out);
  for (const [ratio, type, level] of [[1, 'sine', 1], [1.004, 'triangle', 0.6], [2, 'sine', 0.18]] as const) {
    const osc = ctx.createOscillator();
    const mix = ctx.createGain();
    osc.type = type;
    mix.gain.value = level;
    osc.frequency.setValueAtTime(from * ratio, t);
    osc.frequency.exponentialRampToValueAtTime(dest * ratio, t + len);
    osc.connect(mix).connect(low);
    osc.start(t);
    osc.stop(t + len + 0.05);
  }
  return v;
}

/** A low, steady drone to hum along with. The overtones carry it on a small phone speaker. */
function drone(ctx: Ctx, to: AudioNode, t: number, len: number, freq: number): Voice {
  const v = voice(ctx, to, t + len);
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 1100;
  const g = ctx.createGain();
  const peak = 0.12;
  g.gain.setValueAtTime(FLOOR, t);
  g.gain.linearRampToValueAtTime(peak, t + Math.min(0.6, len * 0.3));
  g.gain.setValueAtTime(peak, t + len * 0.75);
  g.gain.linearRampToValueAtTime(FLOOR, t + len);
  const buzz = ctx.createGain(); // a slow flutter, so it sounds like a bee and not a machine
  const flutter = ctx.createOscillator();
  const depth = ctx.createGain();
  flutter.frequency.value = 5.5;
  depth.gain.value = 0.14;
  flutter.connect(depth).connect(buzz.gain);
  low.connect(buzz).connect(g).connect(v.out);
  const tones = ([[1, 'triangle', 0.9], [1.004, 'sawtooth', 0.5], [2, 'sine', 0.7], [3.003, 'sine', 0.45], [4, 'sine', 0.3], [5, 'sine', 0.2]] as const).map(([ratio, type, level]) => {
    const osc = ctx.createOscillator();
    const mix = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq * ratio;
    mix.gain.value = level;
    osc.connect(mix).connect(low);
    return osc;
  });
  for (const osc of [...tones, flutter]) {
    osc.start(t);
    osc.stop(t + len + 0.05);
  }
  return v;
}

let noise: AudioBuffer | null = null;
/** A breathy whoosh for fast breathing. */
function whoosh(ctx: Ctx, to: AudioNode, t: number, len: number, from: number, dest: number): Voice {
  if (!noise || noise.sampleRate !== ctx.sampleRate) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const v = voice(ctx, to, t + len);
  const src = ctx.createBufferSource();
  const band = ctx.createBiquadFilter();
  const g = ctx.createGain();
  src.buffer = noise;
  src.loop = true;
  band.type = 'bandpass';
  band.Q.value = 1.6;
  band.frequency.setValueAtTime(from, t);
  band.frequency.exponentialRampToValueAtTime(dest, t + len);
  g.gain.setValueAtTime(FLOOR, t);
  g.gain.linearRampToValueAtTime(0.5, t + len * 0.45);
  g.gain.linearRampToValueAtTime(FLOOR, t + len * 0.95);
  src.connect(band).connect(g).connect(v.out);
  src.start(t);
  src.stop(t + len);
  return v;
}

/** Builds one sound at audio time `t`. Exported so a test page can render it offline. */
export function build(ctx: Ctx, to: AudioNode, sound: Sound, t: number, len = 4, hz = 108): Voice[] {
  switch (sound) {
    case 'in':
      return [glide(ctx, to, t, len, 294, 440)];
    case 'out':
      return [glide(ctx, to, t, len, 440, 294)];
    case 'hum':
      return [drone(ctx, to, t, len, hz)];
    case 'full':
      return [bowl(ctx, to, t, 587, 0.2, 2.6)];
    case 'empty':
      return [bowl(ctx, to, t, 330, 0.26, 2.6)];
    case 'rest':
      return [bowl(ctx, to, t, 494, 0.15, 1.6), bowl(ctx, to, t + 0.28, 392, 0.17, 2.2)];
    case 'ready':
      return [bowl(ctx, to, t, 440, 0.18, 3)];
    case 'soon':
      return [bowl(ctx, to, t, 1175, 0.07, 0.35), bowl(ctx, to, t + 0.22, 1175, 0.07, 0.35)];
    case 'fastIn':
      return [whoosh(ctx, to, t, len, 500, 1500)];
    case 'fastOut':
      return [whoosh(ctx, to, t, len, 1200, 380)];
    case 'bell':
      return [bowl(ctx, to, t, 349, 0.3, 6)];
    case 'close':
      return [bowl(ctx, to, t, 349, 0.3, 5), bowl(ctx, to, t + 1.8, 349, 0.26, 6)];
    case 'tick':
      return [bowl(ctx, to, t, 880, 0.12, 0.25)];
  }
}

export class Sounds {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private voices: Voice[] = [];
  muted = false;

  /** Call inside a tap. */
  unlock(): void {
    try {
      // Newer Safari: play like a music app, so the silent switch doesn't mute the session.
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'playback';
    } catch {
      /* older Safari: the silent switch still mutes */
    }
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      const limit = this.ctx.createDynamicsCompressor(); // two bells at once must not crackle
      this.master.connect(limit).connect(this.ctx.destination);
    }
    // iOS reports "interrupted" after a call or a lock, not only "suspended".
    if (this.ctx.state !== 'running') void this.ctx.resume();
    const blip = this.ctx.createBufferSource();
    blip.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
    blip.connect(this.ctx.destination);
    blip.start();
  }

  /** False until audio is running, so the caller can try the same sound again. */
  play(sound: Sound, when = Date.now(), len?: number, vol = 1, hz?: number): boolean {
    if (this.muted) return true;
    if (!this.ctx || !this.master || this.ctx.state !== 'running') return false;
    const now = this.ctx.currentTime;
    const t = Math.max(now, now + (when - Date.now()) / 1000);
    this.voices = this.voices.filter((v) => v.end > now);
    const made = build(this.ctx, this.master, sound, t, len, hz);
    for (const v of made) v.out.gain.value = vol;
    this.voices.push(...made);
    return true;
  }

  /** Fades out everything playing or scheduled. */
  hush(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const v of this.voices) {
      v.out.gain.setTargetAtTime(0, now, 0.04);
      const { out } = v;
      setTimeout(() => out.disconnect(), 400);
    }
    this.voices = [];
  }
}

export const sounds = new Sounds();
