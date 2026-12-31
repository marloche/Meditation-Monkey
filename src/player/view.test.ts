import { expect, it } from 'vitest';
import { buildPlan } from '../engine/plan';
import { reduce, start } from '../engine/session';
import { DEFAULTS } from '../types';
import { view } from './view';

function at(practice: 'box' | 'co2' | 'best' | 'power' | 'hum' | 'spiral' | 'deep', ms: number, moving = true) {
  let s = start(buildPlan(practice, DEFAULTS, 120), 0);
  for (let t = 0; t <= ms; t += 100) s = reduce(s, { type: 'tick', now: t });
  return view(s, ms, moving);
}

it('shows one word and one number for each phase', () => {
  const seen = [0, 5000, 9000, 13_000, 17_000].map((t) => [at('box', t).word, at('box', t).num]);
  expect(seen).toEqual([['Ready', '5'], ['In', '4'], ['Hold', '4'], ['Out', '4'], ['Hold', '4']]);
  expect(at('box', 12_900).num).toBe('1');
});

it('the last seconds of a rest are the breath in', () => {
  expect(at('co2', 115_900).word).toBe('Breathe');
  expect(at('co2', 116_000)).toMatchObject({ word: 'In', num: '4', label: 'Hold 1 of 8 is next' });
  expect(at('co2', 120_000)).toMatchObject({ word: 'Hold', num: '60', label: 'Hold 1 of 8', units: { n: 8, past: 0, now: true } });
  expect(at('co2', 181_000)).toMatchObject({ word: 'Rest', num: '1:59', label: 'Next: hold 2 of 8', units: { past: 1, now: false } });
});

it('only holds can be tapped', () => {
  expect(at('co2', 60_000).tap).toBeNull();
  expect(at('co2', 130_000).tap).toBe('End this hold');
  expect(at('best', 130_000)).toMatchObject({ num: '0:10', tap: 'Mark the first urge to breathe' });
});

it('counts fast breaths', () => {
  expect(at('power', 120_000)).toMatchObject({ word: 'In', num: '1', label: 'Round 1 of 3, breath 1 of 30' });
  expect(at('power', 154_700)).toMatchObject({ word: 'Out', num: '12' });
});

it('humming: the bee waits, then goes round once', () => {
  expect(at('hum', 6000)).toMatchObject({ word: 'In', bee: { at: 0 }, hint: 'Through your nose' });
  expect(at('hum', 13_000)).toMatchObject({ word: 'Hum', num: '4', mood: 'hum', bee: { at: 0.5 } });
});

it('spiral: one bead a second, and the ring grows from 5 to 8 to 13', () => {
  const lit = (ms: number) => at('spiral', ms).beads.filter((b) => b !== 'off').length;
  expect([5000, 35_000, 83_000].map((t) => at('spiral', t).beads.length)).toEqual([5, 8, 13]);
  expect([5000, 6000, 7000, 9000].map(lit)).toEqual([1, 2, 3, 5]);
  expect(at('spiral', 30_000)).toMatchObject({ label: 'In 2, out 3', hint: 'Slower after this breath', units: { past: 0 } });
  expect(at('spiral', 35_000)).toMatchObject({ label: 'In 3, out 5', hint: '', units: { past: 1 } });
  expect(at('spiral', 184_000)).toMatchObject({ word: 'Out', label: 'In 5, out 8', hint: 'Stay with this one' });
});

it('deep sit: says how to stop, guides, then goes quiet with only the minutes left', () => {
  expect(at('deep', 0)).toMatchObject({ word: 'Ready', label: '15 minutes', hint: 'Feels bad? Open your eyes and stop.', dusk: false });
  expect(at('deep', 70_000)).toMatchObject({ label: 'Settling in, minute 2 of 3', dusk: false, flies: null });
  expect(at('deep', 185_000)).toMatchObject({ word: 'Watch', num: '12', label: 'minutes left', dusk: true, units: null, tap: null });
  expect(at('deep', 850_000)).toMatchObject({ num: '1', label: 'minute left' });
});

it('bee, tail and fireflies show up only where they belong', () => {
  for (const p of ['box', 'co2', 'power', 'best'] as const) expect(at(p, 10_000)).toMatchObject({ tail: null, bee: null, flies: null, dusk: false });
});

it('the still versions of the new ones change once a second at most', () => {
  for (const [p, t] of [['hum', 12_100], ['spiral', 8100], ['deep', 200_100]] as const) expect(at(p, t, false)).toEqual(at(p, t + 800, false));
});

it('the still version says the same and only changes once a second', () => {
  for (const t of [5000, 7000, 10_000, 14_000]) {
    const [a, b] = [at('box', t, true), at('box', t, false)];
    expect([b.word, b.num, b.label, b.mood]).toEqual([a.word, a.num, a.label, a.mood]);
  }
  expect(at('box', 6100, false)).toEqual(at('box', 6900, false));
  const lit = [5000, 6000, 7000, 8000].map((t) => at('box', t, false).beads.filter((b) => b === 'on').length);
  expect(lit).toEqual([6, 12, 18, 24]);
});
