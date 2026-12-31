// Which sound plays when. Pure, so the timing can be tested without a speaker.
import { BREATH, INHALE, type Step } from '../engine/plan';
import type { Session } from '../engine/session';

export type Sound = 'ready' | 'rest' | 'soon' | 'in' | 'out' | 'full' | 'empty' | 'hum' | 'fastIn' | 'fastOut' | 'bell' | 'close' | 'tick';

export interface Cue {
  /** Seconds after the step starts. */
  at: number;
  sound: Sound;
  /** Seconds the sound lasts, for the ones that follow a breath. */
  len?: number;
  /** Loudness, 0 to 1. */
  vol?: number;
  /** Tone of a hum. */
  hz?: number;
}

export function cuesFor(step: Step, last = false): Cue[] {
  const sec = step.sec ?? 0;
  const cues: Cue[] = [];
  switch (step.kind) {
    case 'ready':
      cues.push({ at: 0, sound: 'ready' });
      break;
    case 'ease':
    case 'rest':
      cues.push({ at: 0, sound: 'rest' }, { at: sec - 10, sound: 'soon' });
      if (step.inhale) cues.push({ at: sec - INHALE, sound: 'in', len: INHALE });
      break;
    case 'recover':
      cues.push({ at: 0, sound: 'rest' });
      break;
    case 'in':
    case 'out':
    case 'hum':
      cues.push({ at: 0, sound: step.kind, len: sec, ...(step.vol === undefined ? {} : { vol: step.vol }), ...(step.hz ? { hz: step.hz } : {}) });
      if (step.slower) cues.push({ at: 0, sound: 'ready' });
      break;
    case 'full':
    case 'best':
      cues.push({ at: 0, sound: 'full' });
      break;
    case 'empty':
      cues.push({ at: 0, sound: 'empty' });
      break;
    case 'fast':
      for (let t = 0; t < sec; t += BREATH) cues.push({ at: t, sound: 'fastIn', len: BREATH / 2 }, { at: t + BREATH / 2, sound: 'fastOut', len: BREATH / 2 });
      cues.push({ at: sec - 2 * BREATH, sound: 'soon' }); // two breaths left
      break;
    case 'sit':
      for (let t = 0; t < sec; t += step.bell!) cues.push({ at: t, sound: 'bell' });
      break;
  }
  if (last) cues.push({ at: sec, sound: 'close' });
  return cues.sort((a, b) => a.at - b.at);
}

export interface DueCue extends Cue {
  key: string;
  /** Clock time in ms. */
  when: number;
}

/** A cue this late is skipped: it belongs to the time before a pause. */
const LATE_MS = 250;

/** Every cue that falls due before `now + aheadMs` and isn't in `played` yet. Looks past the end of the current step. */
export function dueCues(s: Session, now: number, aheadMs: number, played: Set<string>): DueCue[] {
  if (s.status !== 'running') return [];
  const out: DueCue[] = [];
  let startedAt = s.startedAt;
  for (let k = 0; s.i + k < s.steps.length && startedAt <= now + aheadMs; k++) {
    const step = s.steps[s.i + k];
    cuesFor(step, s.i + k === s.steps.length - 1).forEach((c, n) => {
      const when = startedAt + c.at * 1000;
      const key = `${s.serial + k}:${n}`;
      if (when <= now + aheadMs && when >= now - LATE_MS && !played.has(key)) out.push({ ...c, key, when });
    });
    if (step.sec === null) break;
    startedAt += step.sec * 1000;
  }
  return out;
}
