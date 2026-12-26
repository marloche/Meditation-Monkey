// The practice rules. Sources, and which numbers are our own, are in the hub note in the vault.

export const ROUNDS = 8;
export const LONG_HOLD = 20; // a custom hold over this counts as hold practice
export const BEST_VALID_DAYS = 60;
const DAY = 86_400_000;
const GAP = 6 * 3_600_000; // keeps two hold practices apart around midnight

export interface Round {
  hold: number;
  /** Easy breathing after this hold, in seconds. 0 after the last one. */
  rest: number;
}

const nearest5 = (s: number) => Math.round(s / 5) * 5;
const floor5 = (s: number) => Math.floor(s / 5) * 5;

/** Same hold (50% of best), rests from 2:00 down to 0:30. */
export function co2Table(best: number): Round[] {
  const hold = Math.max(5, nearest5(best * 0.5));
  return Array.from({ length: ROUNDS }, (_, i) => ({ hold, rest: i < ROUNDS - 1 ? 120 - 15 * i : 0 }));
}

/** Holds from 45% up to 80% of best, never rounded past 80%. Rests stay at 2:00. */
export function o2Table(best: number): Round[] {
  const peak = Math.max(5, floor5(best * 0.8));
  return Array.from({ length: ROUNDS }, (_, i) => ({
    hold: Math.min(peak, Math.max(5, nearest5(best * (0.45 + 0.05 * i)))),
    rest: i < ROUNDS - 1 ? 120 : 0,
  }));
}

export interface Test {
  at: number;
  hold: number;
}
export interface LoggedSession {
  practice: string;
  at: number;
  /** Seconds of the one hold in a best-hold test. */
  hold?: number;
}

/** A test that stopped within 20 s, by mistake or because it felt wrong, stays in the log but changes nothing else. */
export const countsAsBest = (s: LoggedSession) => s.practice === 'best' && !!s.hold && s.hold >= LONG_HOLD;

/** The newest best-hold test, if it is recent enough to build tables from. Only tests count, never power rounds. */
export function currentBest(log: LoggedSession[], now: number): Test | null {
  let last: Test | null = null;
  for (const s of log) if (countsAsBest(s) && (!last || s.at > last.at)) last = { at: s.at, hold: s.hold! };
  return last && now - last.at <= BEST_VALID_DAYS * DAY ? last : null;
}

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/** One hold practice a day in total, and never two within 6 hours across midnight. */
export function holdOpen(lastHoldAt: number | null, now: number): boolean {
  return lastHoldAt === null || (!sameDay(lastHoldAt, now) && Math.abs(now - lastHoldAt) >= GAP);
}

export type Pattern = [inn: number, full: number, out: number, empty: number];

export const isLongHold = (p: Pattern) => Math.max(p[1], p[3]) > LONG_HOLD;

/** Both holds together stop at half the best hold, or 20 s without a recent test. */
export const holdCap = (best: number | null) => (best === null ? LONG_HOLD : Math.floor(best / 2));

export const patternOk = (p: Pattern, best: number | null) => p[0] >= 1 && p[2] >= 1 && p[0] + p[2] >= 4 && p[1] + p[3] <= holdCap(best);

/** Shortens the holds until they fit the current limit, for a saved pattern from a day with a longer best. */
export function fitPattern(p: Pattern, best: number | null): Pattern {
  const cap = holdCap(best);
  const full = Math.min(p[1], cap);
  return [p[0], full, p[2], Math.min(p[3], cap - full)];
}

/** When hold practice opens again, for the message on Home. */
export function holdOpensAt(lastHoldAt: number): number {
  const midnight = new Date(lastHoldAt);
  midnight.setHours(24, 0, 0, 0);
  return Math.max(midnight.getTime(), lastHoldAt + GAP);
}
