// The session engine: a pure reducer over timestamps. A step ends at `startedAt + sec`, never by counting ticks,
// so a late tick can't make it drift. Unlike Limber-Lemur's engine it never catches up on time spent away:
// leaving pauses, and the hold in progress is dropped.
import type { Plan, Step } from './plan';
import { LONG_HOLD } from '../logic/rules';

export interface Session {
  plan: Plan;
  /** A copy of the plan's steps. A resumed power round gets an extra rest here. */
  steps: Step[];
  i: number;
  /** Goes up every time a step starts, so sounds know what is new. */
  serial: number;
  status: 'running' | 'paused' | 'done';
  begunAt: number;
  startedAt: number;
  lastSeen: number;
  /** Milliseconds into the current step, while paused. */
  elapsed: number;
  runSince: number;
  /** Active milliseconds before `runSince`. */
  spent: number;
  holds: { round: number; sec: number }[];
  urge: number | null;
  lastTap: number;
  /** The hold that pausing threw away. */
  dropped: number | null;
  /** Paused because the phone locked or the app was left. */
  left: boolean;
  /** The day's hold practice is used up. */
  used: boolean;
}

export type Action = { type: 'tick' | 'tap' | 'pause' | 'leave' | 'resume' | 'end'; now: number };

/** No tick for this long means the phone slept without telling us. */
export const AWAY_MS = 3000;
export const QUICK_TAP_MS = 450;
/** Coming back to a rest leaves at least this much of it. */
const SETTLE_MS = 15_000;
const RESTART_REST = 60;
/** Long ago. A plain number, because a paused session is stored as JSON. */
const NEVER = -1e12;

const RESTS = ['ease', 'rest', 'recover'];
export const isHold = (s: Step) => s.kind === 'full' || s.kind === 'empty';

export function start(plan: Plan, now: number): Session {
  return {
    plan,
    steps: plan.steps,
    i: 0,
    serial: 0,
    status: 'running',
    begunAt: now,
    startedAt: now,
    lastSeen: now,
    elapsed: 0,
    runSince: now,
    spent: 0,
    holds: [],
    urge: null,
    lastTap: NEVER,
    dropped: null,
    left: false,
    used: false,
  };
}

const seconds = (ms: number) => Math.floor((ms + 1) / 1000); // + 1 ms: a hold that ran its full time isn't a second short

function stop(s: Session, at: number): Session {
  return { ...s, status: 'done', lastSeen: at, spent: s.spent + (s.status === 'running' ? at - s.runSince : 0) };
}

function next(s: Session, at: number): Session {
  if (s.i + 1 >= s.steps.length) return stop(s, at);
  return markUsed({ ...s, i: s.i + 1, serial: s.serial + 1, startedAt: at, lastSeen: at }, at);
}

function logHold(s: Session, at: number): Session {
  const step = s.steps[s.i];
  if (!step.log) return s;
  return { ...s, holds: [...s.holds, { round: step.round, sec: seconds(at - s.startedAt) }] };
}

/** Fast breathing uses up the day as soon as it starts, a hold once it is long or complete. */
function markUsed(s: Session, now: number): Session {
  if (s.used || !s.plan.holds) return s;
  const step = s.steps[s.i];
  const ms = now - s.startedAt;
  const used = step.kind === 'fast' || (!!step.log && (ms >= LONG_HOLD * 1000 || (step.sec !== null && ms >= step.sec * 1000)));
  return used ? { ...s, used } : s;
}

function tick(s: Session, now: number): Session {
  if (s.status !== 'running') return s;
  if (now - s.lastSeen > AWAY_MS) return pause(s, s.lastSeen, true);
  if (now < s.lastSeen) {
    // The phone's clock was set back: move the whole timeline with it.
    const d = now - s.lastSeen;
    s = { ...s, startedAt: s.startedAt + d, runSince: s.runSince + d };
  }
  for (;;) {
    const sec = s.steps[s.i].sec;
    if (sec === null || now < s.startedAt + sec * 1000) break;
    const at = s.startedAt + sec * 1000;
    s = next(logHold(markUsed(s, at), at), at);
    if (s.status !== 'running') return s;
  }
  return markUsed({ ...s, lastSeen: now }, now);
}

function pause(s: Session, now: number, left: boolean): Session {
  if (s.status !== 'running') return s;
  const step = s.steps[s.i];
  const base: Session = { ...s, status: 'paused', left, lastSeen: now, spent: s.spent + now - s.runSince, dropped: null, urge: null, elapsed: 0 };
  const ms = now - s.startedAt;
  if (RESTS.includes(step.kind)) return { ...base, elapsed: Math.max(0, Math.min(ms, step.sec! * 1000 - SETTLE_MS)) };
  if (step.kind === 'sit') return { ...base, elapsed: ms };
  if (step.kind === 'ready') return base;
  // A calm pattern starts its round again. A hold practice goes back to the rest before the hold,
  // or on to the next round if this round's hold is already logged.
  const done = s.plan.holds && s.holds.some((h) => h.round === step.round);
  const round = done ? step.round + 1 : step.round;
  const i = s.steps.findIndex((x) => x.round === round);
  const dropped = step.log ? step.round : null;
  if (!s.plan.holds || RESTS.includes(s.steps[i].kind)) return { ...base, i, dropped };
  // Power rounds have no rest of their own, so one goes in before the fast breathing starts again.
  const steps = [...s.steps.slice(0, i), { kind: 'rest', sec: RESTART_REST, round } as Step, ...s.steps.slice(i)];
  return { ...base, steps, i, dropped };
}

function tap(s: Session, now: number): Session {
  if (s.status !== 'running') return s;
  const step = s.steps[s.i];
  if (step.kind === 'best') {
    const quick = now - s.lastTap < QUICK_TAP_MS;
    if (s.urge === null && !quick) return { ...s, urge: seconds(now - s.startedAt), lastTap: now };
    // Two quick taps mean "stop", so the first of them wasn't the urge.
    return next(logHold({ ...s, urge: quick ? null : s.urge }, now), now);
  }
  if (!isHold(step) || now - s.startedAt < 300) return s;
  return next(logHold(s, now), now);
}

export function reduce(s: Session, a: Action): Session {
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'tap':
      return tap(tick(s, a.now), a.now);
    case 'pause':
    case 'leave':
      return pause(tick(s, a.now), a.now, a.type === 'leave');
    case 'resume':
      if (s.status !== 'paused') return s;
      return { ...s, status: 'running', serial: s.serial + 1, startedAt: a.now - s.elapsed, lastSeen: a.now, runSince: a.now, elapsed: 0, dropped: null, left: false, lastTap: NEVER };
    case 'end':
      return s.status === 'done' ? s : stop(tick(s, a.now), a.now);
  }
}
