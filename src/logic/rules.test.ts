import { describe, expect, it } from 'vitest';
import { co2Table, currentBest, holdOpen, isLongHold, o2Table, patternOk } from './rules';

const at = (s: string) => new Date(s).getTime();

describe('tables from a best hold', () => {
  it('CO2: same hold, rests shrink 2:00 to 0:30', () => {
    expect(co2Table(120).map((r) => r.hold)).toEqual(Array(8).fill(60));
    expect(co2Table(120).map((r) => r.rest)).toEqual([120, 105, 90, 75, 60, 45, 30, 0]);
  });
  it('O2: holds grow, rests stay at 2:00', () => {
    expect(o2Table(120).map((r) => r.hold)).toEqual([55, 60, 65, 70, 80, 85, 90, 95]);
    expect(o2Table(120).map((r) => r.rest)).toEqual([120, 120, 120, 120, 120, 120, 120, 0]);
  });
  it('O2 never goes over 80% and never shrinks, for any best from 10 s to 6 min', () => {
    for (let best = 10; best <= 360; best++) {
      const h = o2Table(best).map((r) => r.hold);
      expect(Math.max(...h)).toBeLessThanOrEqual(best * 0.8);
      expect([...h].sort((a, b) => a - b)).toEqual(h);
    }
  });
});

describe('best hold', () => {
  const now = at('2026-12-25T12:00');
  it('uses the newest test and ignores power rounds, however long', () => {
    const log = [
      { practice: 'best', at: at('2026-12-13T12:00'), hold: 130 },
      { practice: 'best', at: at('2026-12-20T12:00'), hold: 120 },
      { practice: 'power', at: at('2026-12-24T12:00'), hold: 300 },
    ];
    expect(currentBest(log, now)?.hold).toBe(120);
  });
  it('a test that stopped within 20 s changes nothing', () => {
    const log = [{ practice: 'best', at: at('2026-12-20T12:00'), hold: 120 }, { practice: 'best', at: at('2026-12-24T12:00'), hold: 3 }] as const;
    expect(currentBest([...log], now)?.hold).toBe(120);
  });
  it('expires after 60 days', () => {
    expect(currentBest([{ practice: 'best', at: at('2026-10-20T12:00'), hold: 120 }], now)).toBeNull();
  });
});

describe('one hold practice a day', () => {
  it('closes for the day, opens the next', () => {
    expect(holdOpen(null, at('2026-12-25T09:00'))).toBe(true);
    expect(holdOpen(at('2026-12-25T09:00'), at('2026-12-25T21:00'))).toBe(false);
    expect(holdOpen(at('2026-12-24T21:00'), at('2026-12-25T09:00'))).toBe(true);
  });
  it('stays closed just after midnight', () => {
    expect(holdOpen(at('2026-12-24T23:55'), at('2026-12-25T00:05'))).toBe(false);
  });
});

describe('custom patterns', () => {
  it('caps both holds together at half the best, or 20 s without one', () => {
    expect(patternOk([4, 60, 8, 0], 120)).toBe(true);
    expect(patternOk([4, 40, 8, 40], 120)).toBe(false);
    expect(patternOk([4, 21, 8, 0], null)).toBe(false);
  });
  it('blocks fast breathing', () => expect(patternOk([1, 0, 1, 0], 120)).toBe(false));
  it('counts a hold over 20 s as hold practice', () => {
    expect(isLongHold([4, 20, 8, 0])).toBe(false);
    expect(isLongHold([4, 21, 8, 0])).toBe(true);
  });
});
