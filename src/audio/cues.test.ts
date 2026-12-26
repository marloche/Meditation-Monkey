import { expect, it } from 'vitest';
import { buildPlan } from '../engine/plan';
import { reduce, start } from '../engine/session';
import { DEFAULTS } from '../types';
import { cuesFor, dueCues } from './cues';

/** Plays a whole practice with uneven timers and returns every sound with its exact time. */
function listen(practice: 'box' | 'co2' | 'power' | 'sit') {
  let s = start(buildPlan(practice, DEFAULTS, 120), 0);
  const played = new Set<string>();
  const heard: [number, string][] = [];
  let seed = 3;
  for (let now = 0; s.status === 'running'; now += 10 + (seed % 120)) {
    seed = (seed * 16807) % 2147483647;
    s = reduce(s, { type: 'tick', now });
    for (const c of dueCues(s, now, 200, played)) {
      played.add(c.key);
      heard.push([c.when / 1000, c.sound]);
    }
  }
  return heard;
}

it('each breath sound lands exactly on its step, with no drift', () => {
  const box = listen('box');
  expect(box.slice(0, 5)).toEqual([[0, 'ready'], [5, 'in'], [9, 'full'], [13, 'out'], [17, 'empty']]);
  expect(box.at(-1)).toEqual([5 + 19 * 16, 'close']);
  expect(box).toHaveLength(1 + 19 * 4 + 1);
});

it('a table warns before each hold and leads in with the breath', () => {
  const co2 = listen('co2');
  expect(co2.slice(0, 5)).toEqual([[0, 'rest'], [110, 'soon'], [116, 'in'], [120, 'full'], [180, 'rest']]);
  expect(co2.filter((c) => c[1] === 'full')).toHaveLength(8);
});

it('a sit has a start bell, interval bells and a closing pair', () => {
  expect(listen('sit')).toEqual([[0, 'bell'], [300, 'bell'], [600, 'close']]);
});

it('fast breathing sounds every breath', () => {
  expect(listen('power').filter((c) => c[1] === 'fastIn')).toHaveLength(90);
});

it('every step makes a sound of its own', () => {
  for (const p of ['box', 'best', 'co2', 'power', 'sit'] as const)
    for (const step of buildPlan(p, DEFAULTS, 120).steps) expect(cuesFor(step)[0].at).toBe(0);
  const sound = (kind: 'in' | 'full' | 'out' | 'empty' | 'rest') => cuesFor({ kind, sec: 30, round: 1 })[0].sound;
  expect(new Set((['in', 'full', 'out', 'empty', 'rest'] as const).map(sound)).size).toBe(5);
});

it('nothing is due while paused, and old cues are not replayed after a rest resumes', () => {
  let s = start(buildPlan('co2', DEFAULTS, 120), 0);
  for (let t = 0; t <= 60_000; t += 1000) s = reduce(s, { type: 'tick', now: t });
  s = reduce(s, { type: 'pause', now: 60_000 });
  expect(dueCues(s, 60_000, 200, new Set())).toEqual([]);
  s = reduce(s, { type: 'resume', now: 90_000 });
  expect(dueCues(s, 90_000, 200, new Set())).toEqual([]);
});
