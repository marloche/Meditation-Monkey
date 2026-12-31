// What the player shows for a moment in a session. Pure: same session, same time, same picture.
import { BREATH, BREATHS, INHALE, SPIRAL } from '../engine/plan';
import type { Session } from '../engine/session';
import { mmss, short } from '../logic/format';
import type { Mood, Scene, Tone, Units } from '../ui/art';

export interface View extends Scene {
  word: string;
  num: string;
  label: string;
  hint: string;
  /** What a tap on the screen does right now, or null when it does nothing. */
  tap: string | null;
}

const smooth = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
const fill = (n: number, on: number, a: Tone, b: Tone): Tone[] => Array.from({ length: n }, (_, i) => (i < on ? a : b));

export function view(s: Session, now: number, moving: boolean): View {
  const step = s.steps[s.i];
  const { practice, rounds } = s.plan;
  const e = Math.max(0, (now - s.startedAt) / 1000);
  const sec = Math.floor(e + 0.001);
  const total = step.sec ?? 0;
  const left = Math.max(1, total - sec);
  // Still version: the picture moves on once a second, and a short step starts with its first beads lit.
  const part = (at: number, len: number) => (moving ? at / len : Math.min(1, (Math.floor(at + 0.001) + (len <= 20 ? 1 : 0)) / len));
  const tables = practice === 'co2' || practice === 'o2';
  const thing = tables ? 'hold' : 'round';

  let units: Units | null = s.plan.holds && practice !== 'best' ? { n: rounds, past: Math.min(rounds, step.round - 1), now: true } : null;
  let word = '';
  let num = short(left);
  let label = '';
  let hint = '';
  let tap: string | null = null;
  let mood: Mood = 'calm';
  let level = 0.45;
  let beads: Tone[] = [];
  let tail: number | null = null;
  let bee: number | null = null;

  const breathIn = (at: number, len: number) => {
    word = 'In';
    level = moving ? smooth(at / len) : 0.5;
    beads = fill(24, Math.round(24 * part(at, len)), 'on', 'off');
  };

  // Calm patterns count minutes, everything else counts holds or rounds.
  if (!s.plan.holds && step.kind !== 'sit') {
    const before = s.steps.slice(0, s.i).reduce((t, x) => t + (x.kind === 'ready' ? 0 : x.sec!), 0);
    const minutes = s.plan.settle ?? s.plan.minutes;
    const n = Math.min(minutes, Math.floor((before + (step.kind === 'ready' ? 0 : e)) / 60) + 1);
    label = practice === 'deep' ? `Settling in, minute ${n} of ${minutes}` : `Minute ${n} of ${minutes}`;
    units = minutes <= 10 ? { n: minutes, past: n - 1, now: true } : null;
  } else if (s.plan.holds && practice !== 'best') {
    label = tables ? `Hold ${step.round} of ${rounds}` : `Round ${step.round} of ${rounds}`;
  }

  switch (step.kind) {
    case 'ready':
      word = 'Ready';
      hint = 'Close your eyes whenever you like';
      beads = fill(24, 0, 'on', 'off');
      break;
    case 'ease':
    case 'rest':
    case 'recover': {
      word = step.kind === 'rest' ? 'Rest' : 'Breathe';
      num = mmss(left);
      mood = 'awake';
      const c = e % 10;
      level = moving ? (c < 4 ? 0.15 + 0.45 * smooth(c / 4) : 0.6 - 0.45 * smooth((c - 4) / 6)) : 0.4;
      beads = fill(24, Math.round(24 * part(e, total)), 'on', 'off');
      if (step.kind === 'recover') {
        label = 'Quiet breaths to finish';
        if (units) units.now = false;
      } else {
        label = step.kind === 'ease' ? 'Easy breathing first' : `Next: ${thing} ${step.round} of ${rounds}`;
        hint = step.kind === 'ease' ? 'Don’t breathe fast or deep' : '';
        if (practice === 'best' && s.serial > 0) label = 'Easy breathing again';
        if (units) units.now = false;
        if (step.inhale && total - e <= INHALE) {
          num = String(left);
          mood = 'calm';
          label = tables ? `Hold ${step.round} of ${rounds} is next` : 'The hold is next';
          hint = '';
          breathIn(e - (total - INHALE), INHALE);
        }
      }
      break;
    }
    case 'in':
      breathIn(e, total);
      break;
    case 'out':
    case 'hum':
      word = step.kind === 'hum' ? 'Hum' : 'Out';
      mood = step.kind;
      level = moving ? 1 - smooth(e / total) : 0.5;
      beads = fill(24, Math.round(24 * part(e, total)), step.kind === 'hum' ? 'gold' : 'off', 'on');
      if (step.kind === 'hum') bee = part(e, total);
      break;
    case 'full':
    case 'empty': {
      word = 'Hold';
      const full = step.kind === 'full';
      mood = full ? 'puff' : 'calm';
      level = full ? 1 : 0;
      beads = fill(24, Math.round(24 * part(e, total)), 'gold', full ? 'on' : 'off');
      tap = 'End this hold';
      if (total >= 10) hint = practice === 'power' ? 'Tap anywhere to breathe' : 'Tap anywhere to end the hold';
      if (practice === 'power') label += full ? ', one full breath' : ', lungs relaxed';
      break;
    }
    case 'fast': {
      const b = Math.min(BREATHS, Math.floor(e / BREATH + 0.001) + 1);
      const t = e % BREATH;
      const half = BREATH / 2;
      const inn = t < half;
      word = inn ? 'In' : 'Out';
      num = String(b);
      mood = inn ? 'calm' : 'out';
      level = moving ? (inn ? smooth(t / half) : 1 - smooth((t - half) / half)) : 0.5;
      beads = fill(BREATHS, b, 'on', 'off');
      label += `, breath ${b} of ${BREATHS}`;
      break;
    }
    case 'sit': {
      const minutes = Math.ceil(left / 60);
      word = 'Watch';
      num = String(minutes);
      label = minutes === 1 ? 'minute left' : 'minutes left';
      hint = 'Lost? Come back to the next breath.';
      beads = fill(24, Math.round(24 * part(e, total)), 'gold', 'off');
      break;
    }
    case 'best': {
      word = 'Hold';
      num = mmss(sec);
      mood = 'puff';
      level = 1;
      const lit = (t: number) => Math.floor(t / 2.5) % 24;
      const lap = Math.floor(sec / 60) % 2; // the ring fills in a minute, then empties in the next
      beads = Array.from({ length: 24 }, (_, i) => ((i <= lit(sec)) === (lap === 0) ? 'gold' : 'on'));
      if (s.urge !== null) beads[lit(s.urge)] = 'urge';
      label = s.urge === null ? 'Tap when you first want to breathe' : `First urge at ${mmss(s.urge)}`;
      hint = s.urge === null ? 'Two quick taps stop it' : 'Tap when you breathe';
      tap = s.urge === null ? 'Mark the first urge to breathe' : 'End this hold';
      break;
    }
  }

  if (practice === 'hum') {
    bee ??= 0; // it waits at the top until the hum starts
    if (step.kind !== 'ready') hint = step.kind === 'in' ? 'Through your nose' : 'Lips closed, low and easy';
  }
  if (practice === 'deep' && step.kind === 'ready') {
    label = `${s.plan.minutes} minute${s.plan.minutes === 1 ? '' : 's'}`;
    hint = 'Feels bad? Open your eyes and stop.';
    units = null;
  } else if (practice === 'deep' && step.kind !== 'sit') hint = 'Then I go quiet and you just watch';
  if (practice === 'spiral') {
    const i = step.kind === 'ready' ? s.i + 1 : step.kind === 'out' ? s.i - 1 : s.i;
    const [a, b, next] = s.steps.slice(i, i + 3).map((x) => x.sec!);
    const turn = SPIRAL.findIndex(([x]) => x === a);
    label = `In ${a}, out ${b}`;
    units = { n: SPIRAL.length, past: turn, now: true };
    // One bead a second, so the ring grows as the breaths do.
    const lit = step.kind === 'ready' ? 0 : (step.kind === 'in' ? 0 : a) + sec + 1;
    beads = Array.from({ length: a + b }, (_, k) => (k >= lit ? 'off' : k < a ? 'on' : 'gold'));
    tail = step.kind === 'ready' ? 0 : moving ? level : step.kind === 'in' ? 0.85 : 0.25;
    if (step.kind !== 'ready') hint = turn === SPIRAL.length - 1 ? 'Stay with this one' : next > a ? 'Slower after this breath' : '';
  }
  const watching = step.kind === 'sit';
  return { word, num, label, hint, tap, mood, level, beads, units, tail, bee: bee === null ? null : { at: bee, flap: moving && bee > 0 ? Math.abs(Math.sin(e * 30)) : 0 }, flies: watching ? (moving ? e : 60) : null, dusk: watching };
}
