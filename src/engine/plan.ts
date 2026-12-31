// Turns a practice into the list of steps the player walks through.
import { co2Table, isLongHold, o2Table, type Pattern, type Round } from '../logic/rules';
import type { Offered, Practice, Settings } from '../types';

export type Kind = 'ready' | 'ease' | 'rest' | 'in' | 'full' | 'out' | 'empty' | 'hum' | 'fast' | 'sit' | 'best' | 'recover';

export interface Step {
  kind: Kind;
  /** Seconds, or null for the open-ended best-hold test. */
  sec: number | null;
  /** A round starts with the rest before its hold. 0 is the lead-in. */
  round: number;
  /** This hold goes into the log. */
  log?: boolean;
  /** The last 4 seconds are the breath in before a hold. */
  inhale?: boolean;
  /** Seconds between bells. */
  bell?: number;
  /** Loudness of the breath sound, 0 to 1. Left out means full. */
  vol?: number;
  /** Tone of a hum. */
  hz?: number;
  /** The breaths get longer from here, so a soft bowl says so. */
  slower?: boolean;
}

export interface Plan {
  practice: Practice;
  steps: Step[];
  rounds: number;
  /** Counts as the day's one hold practice. */
  holds: boolean;
  /** What the timer shows as "minute 2 of 5". */
  minutes: number;
  /** Deep sit only: minutes of guided breathing before the quiet part. */
  settle?: number;
  name?: string;
}

export const EASE = 120;
export const RECOVER = 60;
export const INHALE = 4;
export const BREATH = 3; // one fast breath in a power round
export const BREATHS = 30;
export const POWER_ROUNDS = 3;
export const POWER_FULL_HOLD = 15;
/** Custom patterns with long holds: average rest of a CO2 table, and no more rounds than one. */
export const OWN_REST = 75;
export const OWN_LONG_ROUNDS = 8;

/** Slow spiral: seconds in and out. The last pair runs until the end. */
export const SPIRAL: [number, number][] = [[2, 3], [3, 5], [5, 8]];

export const CALM: Record<'box' | 'p478' | 'long' | 'hum', Pattern> = { box: [4, 4, 4, 4], p478: [4, 7, 8, 0], long: [4, 0, 8, 0], hum: [4, 0, 8, 0] };
const KINDS: Kind[] = ['in', 'full', 'out', 'empty'];

const sum = (p: number[]) => p.reduce((a, b) => a + b, 0);
export const totalSeconds = (steps: Step[]) => sum(steps.map((s) => s.sec ?? 0));

function patternSteps(p: Pattern, round: number): Step[] {
  return p.flatMap((sec, i) => (sec > 0 ? [{ kind: KINDS[i], sec, round }] : []));
}

function table(rows: Round[]): Step[] {
  return rows.flatMap((r, i): Step[] => [
    i === 0 ? { kind: 'ease', sec: EASE, round: 1, inhale: true } : { kind: 'rest', sec: rows[i - 1].rest, round: i + 1, inhale: true },
    { kind: 'full', sec: r.hold, round: i + 1, log: true },
  ]);
}

function finish(practice: Practice, steps: Step[], rounds: number, holds: boolean, name?: string): Plan {
  if (holds) steps = [...steps, { kind: 'recover', sec: RECOVER, round: rounds + 1 }];
  return { practice, steps, rounds, holds, minutes: Math.max(1, Math.round(totalSeconds(steps) / 60)), ...(name ? { name } : {}) };
}

/** Guided long exhales that fade out, then a silent sit with bells. */
function deepSteps(minutes: number, bell: number): Pick<Plan, 'steps' | 'settle'> {
  const settle = Math.min(3, Math.floor(minutes * 0.4));
  const breaths = (settle * 60) / sum(CALM.long);
  const guided = Array.from({ length: breaths }, (_, i) => {
    const left = breaths - i;
    return patternSteps(CALM.long, i + 1).map((s) => (left < 6 ? { ...s, vol: left / 6 } : s));
  }).flat();
  return { settle, steps: [...guided, { kind: 'sit', sec: (minutes - settle) * 60, round: breaths + 1, bell: bell * 60 }] };
}

function spiralSteps(minutes: number): Step[] {
  const turn = minutes < 3 ? 3 : 6; // breaths before it slows down
  const early = SPIRAL.slice(0, -1).flatMap((p) => Array<[number, number]>(turn).fill(p));
  const last = SPIRAL[SPIRAL.length - 1];
  const breaths = [...early, ...Array<[number, number]>(Math.max(1, Math.round((minutes * 60 - sum(early.flat())) / sum(last)))).fill(last)];
  return breaths.flatMap(([a, b], i): Step[] => [
    { kind: 'in', sec: a, round: i + 1, ...(i > 0 && a > breaths[i - 1][0] ? { slower: true } : {}) },
    { kind: 'out', sec: b, round: i + 1 },
  ]);
}

export function buildPlan(practice: Offered, settings: Settings, best: number | null): Plan {
  if (practice === 'co2' || practice === 'o2') {
    if (best === null) throw new Error('Tables need a best hold');
    const rows = practice === 'co2' ? co2Table(best) : o2Table(best);
    return finish(practice, table(rows), rows.length, true);
  }
  if (practice === 'best') {
    return finish(practice, [{ kind: 'ease', sec: EASE, round: 1, inhale: true }, { kind: 'best', sec: null, round: 1, log: true }], 1, true);
  }
  if (practice === 'power') {
    const steps: Step[] = [{ kind: 'ease', sec: EASE, round: 1 }];
    for (let round = 1; round <= POWER_ROUNDS; round++) {
      steps.push(
        { kind: 'fast', sec: BREATH * BREATHS, round },
        { kind: 'empty', sec: settings.cap, round, log: true },
        { kind: 'in', sec: INHALE, round },
        { kind: 'full', sec: POWER_FULL_HOLD, round },
        { kind: 'out', sec: 5, round },
      );
    }
    return finish(practice, steps, POWER_ROUNDS, true);
  }
  if (practice === 'own') {
    const { steps: p, rounds: wanted, name } = settings.own;
    if (!isLongHold(p)) {
      const steps = Array.from({ length: wanted }, (_, i) => patternSteps(p, i + 1)).flat();
      return finish(practice, [{ kind: 'ready', sec: 5, round: 0 }, ...steps], wanted, false, name);
    }
    const rounds = Math.min(wanted, OWN_LONG_ROUNDS);
    const longest: Kind = p[1] >= p[3] ? 'full' : 'empty';
    const steps = Array.from({ length: rounds }, (_, i): Step[] => [
      i === 0 ? { kind: 'ease', sec: EASE, round: 1 } : { kind: 'rest', sec: OWN_REST, round: i + 1 },
      ...patternSteps(p, i + 1).map((s) => (s.kind === longest ? { ...s, log: true } : s)),
    ]).flat();
    return finish(practice, steps, rounds, true, name);
  }
  const minutes = settings.minutes[practice];
  const calm = (steps: Step[], more?: Partial<Plan>): Plan => ({ practice, rounds: steps[steps.length - 1].round, holds: false, minutes, ...more, steps: [{ kind: 'ready', sec: 5, round: 0 }, ...steps] });
  if (practice === 'spiral') return calm(spiralSteps(minutes));
  if (practice === 'deep') {
    const { steps, settle } = deepSteps(minutes, settings.bell);
    return calm(steps, { settle });
  }
  const p = CALM[practice];
  const rounds = Math.max(1, Math.round((minutes * 60) / sum(p)));
  const steps = Array.from({ length: rounds }, (_, i) => patternSteps(p, i + 1)).flat();
  return calm(practice === 'hum' ? steps.map((s) => (s.kind === 'out' ? { ...s, kind: 'hum', hz: settings.hum } : s)) : steps);
}

/** Minutes shown on Home and before starting. A best-hold test counts as a 2 minute hold. */
export const planMinutes = (plan: Plan) => (plan.practice === 'best' ? 5 : plan.minutes);
