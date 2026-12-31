import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildPlan } from '../engine/plan';
import { reduce, start } from '../engine/session';
import { readBackup, readSettings } from '../logic/backup';
import { toEntry } from '../logic/entry';
import { DEFAULTS, type LogEntry } from '../types';
import { allSessions, changeSettings, db, exportBackup, markHoldUsed, readState, restoreBackup, saveSession } from './db';

const LOG: LogEntry[] = [
  { id: 'a', practice: 'best', at: 1000, secs: 300, hold: 120, urge: 70 },
  { id: 'b', practice: 'co2', at: 2000, secs: 1185, holds: [60, 60, 48] },
  { id: 'c', practice: 'own', at: 3000, secs: 190, name: 'Evening' },
  { id: 'd', practice: 'sit', at: 4000, secs: 600 }, // from before the deep sit
  { id: 'e', practice: 'deep', at: 5000, secs: 900 },
];

beforeEach(async () => {
  await db.sessions.clear();
  await db.meta.clear();
});

describe('backup', () => {
  it('exports and restores the same log and settings', async () => {
    await Promise.all(LOG.map(saveSession));
    await changeSettings({ cap: 45, own: { name: 'Evening', steps: [4, 40, 8, 0], rounds: 5, saved: true } });
    const text = await exportBackup(9000);
    const before = [await allSessions(), await readState()];
    await db.sessions.clear();
    await db.meta.clear();
    await restoreBackup(readBackup(text));
    expect([await allSessions(), await readState()]).toEqual(before);
  });
  it('refuses broken files before touching anything', () => {
    const good = { app: 'meditation-monkey', version: 1, savedAt: 1, sessions: LOG, settings: DEFAULTS, lastHold: null };
    expect(readBackup(JSON.stringify(good)).sessions).toEqual(LOG);
    for (const bad of [
      '{"app":',
      '{}',
      'null',
      JSON.stringify({ ...good, app: 'limber-lemur' }),
      JSON.stringify({ ...good, version: 2 }),
      JSON.stringify({ ...good, sessions: [{ ...LOG[0], hold: '120' }] }),
      JSON.stringify({ ...good, sessions: [{ ...LOG[0], urge: 500 }] }),
      JSON.stringify({ ...good, sessions: [LOG[0], LOG[0]] }),
      JSON.stringify({ ...good, sessions: [{ ...LOG[1], practice: 'plank' }] }),
    ])
      expect(() => readBackup(bad), bad.slice(0, 60)).toThrow();
  });
  it("can't reopen a day whose hold is used", async () => {
    await markHoldUsed(5000);
    await restoreBackup(readBackup(JSON.stringify({ app: 'meditation-monkey', version: 1, savedAt: 1, sessions: [], settings: {}, lastHold: 1000 })));
    expect((await readState()).lastHold).toBe(5000);
  });
});

describe('what gets logged', () => {
  const T = 1_000_000;
  const play = (practice: 'co2' | 'box', ms: number) => {
    let s = start(buildPlan(practice, DEFAULTS, 120), T);
    for (let t = T; t <= T + ms; t += 500) s = reduce(s, { type: 'tick', now: t });
    return s;
  };
  it('leaves out a hold that was interrupted', () => {
    let s = play('co2', 120_000 + 60_000 + 120_000 + 30_000); // 30 s into hold 2
    s = reduce(s, { type: 'leave', now: T + 330_000 });
    s = reduce(s, { type: 'end', now: T + 400_000 });
    expect(toEntry(s, 'x')).toMatchObject({ practice: 'co2', holds: [60], secs: 330 });
  });
  it('logs nothing when no hold was finished, or a calm session lasted under 30 s', () => {
    expect(toEntry(reduce(play('co2', 60_000), { type: 'end', now: T + 60_000 }), 'x')).toBeNull();
    expect(toEntry(reduce(play('box', 20_000), { type: 'end', now: T + 20_000 }), 'x')).toBeNull();
    expect(toEntry(reduce(play('box', 90_000), { type: 'end', now: T + 90_000 }), 'x')).toMatchObject({ secs: 90 });
  });
});

it('settings saved before the new practices keep their values and get the new lengths', () => {
  const old = { minutes: { box: 10, p478: 3, long: 5, sit: 20 }, cap: 45 };
  expect(readSettings(old)).toMatchObject({ cap: 45, minutes: { box: 10, long: 5, hum: 3, spiral: 3, deep: 15 } });
});

it('a hum tone that is not on the list falls back to the low one', () => {
  expect([readSettings({ hum: 174 }).hum, readSettings({ hum: 9000 }).hum, readSettings({}).hum]).toEqual([174, 108, 108]);
});

it('power round holds can never be set over 60 s', () => {
  expect(readSettings({ cap: 60 }).cap).toBe(60);
  expect(readSettings({ cap: 61 }).cap).toBe(30);
});
