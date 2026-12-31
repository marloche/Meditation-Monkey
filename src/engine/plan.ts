// Turns a practice into the list of steps the player walks through.
import { co2Table, isLongHold, o2Table, type Pattern, type Round } from '../logic/rules';
import type { Offered, Practice, Settings } from '../types';

export type Kind = 'ready' | 'ease' | 'rest' | 'in' | 'full' | 'out' | 'empty' | 'fast' | 'sit' | 'best' | 'recover';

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
}

export interface Plan {
  practice: Practice;
  steps: Step[];
  rounds: number;
  /** Counts as the day's one hold practice. */
  holds: boolean;
  /** What the timer shows as "minute 2 of 5". */
  minutes: number;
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

export const CALM: Record<'box' | 'p478' | 'long', Pattern> = { box: [4, 4, 4, 4], p478: [4, 7, 8, 0], long: [4, 0, 8, 0] };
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
  if (practice === 'sit') {
    const minutes = settings.minutes.sit;
    return { practice, steps: [{ kind: 'sit', sec: minutes * 60, round: 1, bell: settings.bell * 60 }], rounds: 1, holds: false, minutes };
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
  const p = CALM[practice];
  const minutes = settings.minutes[practice];
  const rounds = Math.max(1, Math.round((minutes * 60) / sum(p)));
  const steps = Array.from({ length: rounds }, (_, i) => patternSteps(p, i + 1)).flat();
  return { practice, steps: [{ kind: 'ready', sec: 5, round: 0 }, ...steps], rounds, holds: false, minutes };
}

/** Minutes shown on Home and before starting. A best-hold test counts as a 2 minute hold. */
export const planMinutes = (plan: Plan) => (plan.practice === 'best' ? 5 : plan.minutes);
