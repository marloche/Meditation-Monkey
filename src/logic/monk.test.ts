import { describe, expect, it } from 'vitest';
import type { LogEntry, Practice } from '../types';
import { beads, daysPracticed, farewell, greeting, isFirstToday, suggest } from './monk';

const at = (s: string) => new Date(s).getTime();
let n = 0;
const entry = (practice: Practice, when: string, more: Partial<LogEntry> = {}): LogEntry => ({ id: String(n++), practice, at: at(when), secs: 180, ...more });
const evening = at('2026-12-31T20:00');

describe('what he suggests', () => {
  it('starts with a fixed calm practice for the time of day', () => {
    expect(['T08:00', 'T14:00', 'T20:00', 'T23:30', 'T02:00'].map((t) => suggest([], at(`2026-12-31${t}`)))).toEqual(['box', 'long', 'long', 'p478', 'p478']);
  });
  it('then follows what you last did at this time of day', () => {
    const log = [entry('sit', '2026-12-29T20:30'), entry('box', '2026-12-28T19:00'), entry('p478', '2026-12-31T08:00')];
    expect(suggest(log, evening)).toBe('deep'); // the silent sit became the deep sit
    for (const p of ['hum', 'spiral', 'deep'] as const) expect(suggest([entry(p, '2026-12-30T20:30'), ...log], evening)).toBe(p);
  });
  it('never suggests a hold', () => {
    const log = (['best', 'co2', 'o2', 'power', 'own'] as const).map((p) => entry(p, '2026-12-30T20:00', { holds: [60], hold: 120 }));
    expect(suggest(log, evening)).toBe('long');
  });
});

describe('what he says', () => {
  it('asks one short question', () => {
    expect(greeting([], evening, 'long', 3)).toBe('Hi, good to meet you. Three slow minutes?');
    expect(greeting([entry('box', '2026-12-30T08:00')], evening, 'deep', 15)).toBe('Good evening. Fifteen deep minutes?');
    expect(greeting([entry('box', '2026-12-31T08:00')], evening, 'box', 10)).toBe('Welcome back. Ten steady minutes?');
  });
  it('sounds the same after a long break', () => {
    expect(greeting([entry('box', '2026-10-01T08:00')], evening, 'long', 3)).toBe('Good evening. Three slow minutes?');
  });
  it('says what happened without praising length', () => {
    expect(farewell(entry('long', '2026-12-31T20:00'))).toBe('That was three slow minutes.');
    expect(farewell(entry('sit', '2026-12-31T20:00', { secs: 45 }))).toBe('That was one quiet minute.');
    expect(farewell(entry('sit', '2026-12-31T20:00', { secs: 29 }))).toBe('That was a short one.');
    expect(farewell(entry('co2', '2026-12-31T20:00', { holds: [60, 60] }))).toBe('That was two holds.');
    const best = [30, 300].map((hold) => farewell(entry('best', '2026-12-31T20:00', { hold })));
    expect(best[0]).toBe(best[1]);
  });
});

describe('beads', () => {
  it('count days, not sessions, minutes or holds', () => {
    const log = [entry('long', '2026-12-29T20:00', { secs: 40 }), entry('co2', '2026-12-31T08:00', { holds: [300] }), entry('sit', '2026-12-31T21:00', { secs: 3600 })];
    expect(daysPracticed(log)).toBe(2);
    expect(isFirstToday(log[2], log)).toBe(false);
    expect(isFirstToday(log[0], log)).toBe(true);
  });
  it('never go dark again, however many days are missed or strings are full', () => {
    expect(beads(0).every((b) => b === 0)).toBe(true);
    expect(beads(5).filter((b) => b === 1)).toHaveLength(5);
    for (let d = 1; d < 120; d++) {
      const [was, is] = [beads(d - 1), beads(d)];
      expect(is.every((b, i) => b >= was[i])).toBe(true);
      expect(is.reduce((a, b) => a + b, 0)).toBe(d);
    }
  });
});
