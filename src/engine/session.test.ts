import { describe, expect, it } from 'vitest';
import { currentBest } from '../logic/rules';
import { DEFAULTS, type Settings } from '../types';
import { buildPlan, totalSeconds, type Step } from './plan';
import { reduce, start, type Action, type Session } from './session';

const T0 = 1_000_000;
const kinds = (steps: Step[]) => steps.map((s) => s.kind);
const own = (steps: [number, number, number, number], rounds: number): Settings => ({ ...DEFAULTS, own: { name: 'Mine', steps, rounds, saved: true } });

/** Runs the clock forward in steps of `ms`, like the player's timer. */
function run(s: Session, from: number, to: number, ms = 100): Session {
  for (let t = from; t < to; t += ms) s = reduce(s, { type: 'tick', now: t });
  return reduce(s, { type: 'tick', now: to });
}
const act = (s: Session, type: Action['type'], now: number) => reduce(s, { type, now });
const step = (s: Session) => s.steps[s.i];
/** Runs until the given step starts. */
function until(s: Session, kind: Step['kind'], round: number, now: number): [Session, number] {
  while (step(s).kind !== kind || step(s).round !== round) {
    now += 100;
    s = act(s, 'tick', now);
    if (s.status !== 'running') throw new Error(`never reached ${kind} ${round}`);
  }
  return [s, s.startedAt];
}

describe('phase order', () => {
  it('box breathing: ready, then in, hold, out, hold for 5 minutes', () => {
    const p = buildPlan('box', DEFAULTS, null);
    expect(kinds(p.steps).slice(0, 6)).toEqual(['ready', 'in', 'full', 'out', 'empty', 'in']);
    expect(p.rounds).toBe(19);
    expect(p.minutes).toBe(5);
  });
  it('4-7-8 and long exhale skip the holds they do not have', () => {
    expect(kinds(buildPlan('p478', DEFAULTS, null).steps).slice(1, 5)).toEqual(['in', 'full', 'out', 'in']);
    expect(kinds(buildPlan('long', DEFAULTS, null).steps).slice(1, 4)).toEqual(['in', 'out', 'in']);
  });
  it('spiral: 6 breaths of 2-3, 6 of 3-5, then 5-8 until the end, and never a hold', () => {
    const p = buildPlan('spiral', DEFAULTS, null);
    const breaths = p.steps.filter((s) => s.kind === 'in').map((s) => [s.sec, p.steps.find((x) => x.kind === 'out' && x.round === s.round)!.sec]);
    expect(breaths).toEqual([...Array(6).fill([2, 3]), ...Array(6).fill([3, 5]), ...Array(8).fill([5, 8])]);
    expect(new Set(kinds(p.steps))).toEqual(new Set(['ready', 'in', 'out']));
  });
  it('deep sit: guided breathing first, shorter in a short sit, then quiet to the end', () => {
    for (const [minutes, settle] of [[1, 0], [3, 1], [5, 2], [10, 3], [15, 3], [60, 3]]) {
      const p = buildPlan('deep', { ...DEFAULTS, minutes: { ...DEFAULTS.minutes, deep: minutes } }, null);
      expect(p.settle).toBe(settle);
      expect(p.steps.at(-1)).toMatchObject({ kind: 'sit', sec: (minutes - settle) * 60 });
      expect(totalSeconds(p.steps)).toBe(5 + minutes * 60);
    }
  });
  it('the new calm practices last about as long as they say, at any length', () => {
    for (const k of ['hum', 'spiral', 'deep'] as const)
      for (const m of [1, 3, 5, 10, 15, 20, 30, 60]) {
        const p = buildPlan(k, { ...DEFAULTS, minutes: { ...DEFAULTS.minutes, [k]: m } }, null);
        expect(p.holds).toBe(false);
        expect(Math.abs(totalSeconds(p.steps) - 5 - m * 60)).toBeLessThanOrEqual(7);
      }
  });
  it('CO2 table: easy breathing, 8 holds with rests between, recovery', () => {
    const p = buildPlan('co2', DEFAULTS, 120);
    expect(kinds(p.steps)).toEqual(['ease', 'full', ...Array(7).fill(['rest', 'full']).flat(), 'recover']);
    expect(p.steps.filter((s) => s.kind === 'rest').map((s) => s.sec)).toEqual([120, 105, 90, 75, 60, 45, 30]);
    expect(p.minutes).toBe(20);
  });
  it('O2 table takes 27 minutes for a 2:00 best', () => expect(buildPlan('o2', DEFAULTS, 120).minutes).toBe(27));
  it('power rounds: fast breathing, exhale hold, full breath, three times', () => {
    const p = buildPlan('power', DEFAULTS, null);
    expect(kinds(p.steps)).toEqual(['ease', ...Array(3).fill(['fast', 'empty', 'in', 'full', 'out']).flat(), 'recover']);
    expect(p.minutes).toBe(10);
  });
  it('every hold practice opens with easy breathing and closes with recovery', () => {
    for (const [k, s] of [['best', DEFAULTS], ['co2', DEFAULTS], ['o2', DEFAULTS], ['power', DEFAULTS], ['own', own([4, 40, 8, 0], 4)]] as const) {
      const p = buildPlan(k, s, 120);
      expect(p.holds).toBe(true);
      expect(p.steps[0]).toMatchObject({ kind: 'ease', sec: 120 });
      expect(p.steps.at(-1)).toMatchObject({ kind: 'recover', sec: 60 });
    }
  });
  it('custom: short holds stay calm, long holds get rests and at most 8 rounds', () => {
    expect(buildPlan('own', own([4, 20, 8, 0], 12), 120).holds).toBe(false);
    const p = buildPlan('own', own([4, 40, 8, 0], 12), 120);
    expect(p.rounds).toBe(8);
    expect(kinds(p.steps).slice(0, 6)).toEqual(['ease', 'in', 'full', 'out', 'rest', 'in']);
  });
});

describe('timing', () => {
  it('does not drift with late, uneven ticks', () => {
    const p = buildPlan('box', DEFAULTS, null);
    let s = start(p, T0);
    let now = T0;
    let seed = 7;
    const starts: number[] = [T0];
    while (s.status === 'running') {
      seed = (seed * 16807) % 2147483647;
      now += 16 + (seed % 900);
      const before = s.serial;
      s = act(s, 'tick', now);
      if (s.serial === before + 1) starts.push(s.startedAt);
    }
    let at = T0;
    p.steps.forEach((x, i) => {
      expect(starts[i]).toBe(at);
      at += x.sec! * 1000;
    });
    expect(s.spent).toBe(totalSeconds(p.steps) * 1000);
  });
  it('a full CO2 table logs 8 full holds and ends on time', () => {
    const p = buildPlan('co2', DEFAULTS, 120);
    const s = run(start(p, T0), T0, T0 + totalSeconds(p.steps) * 1000, 250);
    expect(s.status).toBe('done');
    expect(s.holds.map((h) => h.sec)).toEqual(Array(8).fill(60));
  });
  it('follows the clock when it is set back', () => {
    let s = start(buildPlan('box', DEFAULTS, null), T0);
    s = run(s, T0, T0 + 2000);
    s = act(s, 'tick', T0 + 2000 - 3_600_000);
    expect(step(s).kind).toBe('ready');
    s = run(s, T0 + 2000 - 3_600_000, T0 + 5000 - 3_600_000);
    expect(step(s).kind).toBe('in');
  });
});

describe('taps', () => {
  it('ends a table hold early and moves to a full rest', () => {
    let [s, t] = until(start(buildPlan('co2', DEFAULTS, 120), T0), 'full', 1, T0);
    s = run(s, t, t + 42_300);
    s = act(s, 'tap', t + 42_300);
    expect(s.holds).toEqual([{ round: 1, sec: 42 }]);
    expect(step(s)).toMatchObject({ kind: 'rest', sec: 120 });
    expect(s.startedAt).toBe(t + 42_300);
    expect(act(s, 'tap', t + 43_000)).toMatchObject({ i: s.i, holds: s.holds }); // tapping a rest does nothing
  });
  it('best hold: first tap is the urge, second ends it', () => {
    let [s, t] = until(start(buildPlan('best', DEFAULTS, null), T0), 'best', 1, T0);
    s = run(s, t, t + 72_000);
    s = act(s, 'tap', t + 72_000);
    expect(s.urge).toBe(72);
    s = run(s, t + 72_000, t + 124_500);
    s = act(s, 'tap', t + 124_500);
    expect(s.holds).toEqual([{ round: 1, sec: 124 }]);
    expect(s.urge).toBe(72);
    expect(step(s).kind).toBe('recover');
  });
  it('best hold: two quick taps stop it without marking an urge', () => {
    let [s, t] = until(start(buildPlan('best', DEFAULTS, null), T0), 'best', 1, T0);
    s = run(s, t, t + 30_000);
    s = act(act(s, 'tap', t + 30_000), 'tap', t + 30_250);
    expect(s.urge).toBeNull();
    expect(s.holds[0].sec).toBe(30);
  });
});

describe('interrupted holds', () => {
  it('leaving mid-hold pauses, drops the hold and goes back to the rest before it', () => {
    let [s, t] = until(start(buildPlan('co2', DEFAULTS, 120), T0), 'full', 3, T0);
    s = run(s, t, t + 40_000);
    s = act(s, 'leave', t + 40_000);
    expect(s).toMatchObject({ status: 'paused', left: true, dropped: 3, elapsed: 0 });
    expect(s.holds).toHaveLength(2);
    expect(step(s)).toMatchObject({ kind: 'rest', round: 3, sec: 105 });
    const back = act(s, 'resume', t + 900_000);
    expect(back.startedAt).toBe(t + 900_000); // the whole rest, however long I was away
    expect(back.holds).toHaveLength(2);
  });
  it('a sleep with no warning counts as leaving, and nothing is caught up', () => {
    let [s, t] = until(start(buildPlan('co2', DEFAULTS, 120), T0), 'full', 1, T0);
    s = run(s, t, t + 10_000);
    s = act(s, 'tick', t + 600_000);
    expect(s).toMatchObject({ status: 'paused', left: true, dropped: 1, holds: [] });
  });
  it('a best-hold test starts again with the full easy breathing', () => {
    let [s, t] = until(start(buildPlan('best', DEFAULTS, null), T0), 'best', 1, T0);
    s = act(run(s, t, t + 50_000), 'tap', t + 50_000);
    s = act(s, 'leave', t + 51_000);
    expect(s).toMatchObject({ holds: [], urge: null, i: 0, elapsed: 0 });
  });
  it('a power round starts again after a minute of rest', () => {
    let [s, t] = until(start(buildPlan('power', DEFAULTS, null), T0), 'empty', 2, T0);
    s = act(run(s, t, t + 8000), 'leave', t + 8000);
    expect(s.dropped).toBe(2);
    expect(s.steps.slice(s.i, s.i + 2).map((x) => [x.kind, x.sec])).toEqual([['rest', 60], ['fast', 90]]);
    expect(s.holds).toHaveLength(1);
  });
  it('leaving after a logged hold keeps it and moves on', () => {
    let [s, t] = until(start(buildPlan('power', DEFAULTS, null), T0), 'full', 3, T0);
    s = act(run(s, t, t + 1000), 'leave', t + 1000);
    expect(s.holds).toHaveLength(3);
    expect(step(s).kind).toBe('recover');
  });
  it('a calm pattern restarts its round, a deep sit carries on, a rest keeps at least 15 s', () => {
    let [s, t] = until(start(buildPlan('box', DEFAULTS, null), T0), 'out', 2, T0);
    s = act(s, 'pause', t + 1000);
    expect(step(s)).toMatchObject({ kind: 'in', round: 2 });
    [s, t] = until(start(buildPlan('deep', DEFAULTS, null), T0), 'sit', 16, T0);
    s = act(run(s, t, t + 90_000), 'pause', t + 90_000);
    expect(s.elapsed).toBe(90_000);
    [s, t] = until(start(buildPlan('co2', DEFAULTS, 120), T0), 'rest', 8, T0);
    s = act(run(s, t, t + 28_000), 'pause', t + 28_000);
    expect(s.elapsed).toBe(15_000);
  });
});

describe("the day's hold", () => {
  it('is used once fast breathing starts, or a hold reaches 20 s', () => {
    const [power] = until(start(buildPlan('power', DEFAULTS, null), T0), 'fast', 1, T0);
    expect(power.used).toBe(true);
    const [s, t] = until(start(buildPlan('best', DEFAULTS, null), T0), 'best', 1, T0);
    expect(run(s, t, t + 19_000).used).toBe(false);
    expect(run(s, t, t + 20_000).used).toBe(true);
  });
  it('is never used by calm patterns', () => {
    const p = buildPlan('p478', DEFAULTS, null);
    expect(run(start(p, T0), T0, T0 + totalSeconds(p.steps) * 1000).used).toBe(false);
  });
});

it('power rounds never change the best hold, even with longer holds', () => {
  const p = buildPlan('power', { ...DEFAULTS, cap: 60 }, null);
  const s = run(start(p, T0), T0, T0 + totalSeconds(p.steps) * 1000, 250);
  expect(s.holds.map((h) => h.sec)).toEqual([60, 60, 60]);
  const best = { practice: 'best', at: T0, hold: 45 };
  expect(currentBest([best, { practice: 'power', at: T0 + 1, hold: 60 }], T0 + 2)?.hold).toBe(45);
});
