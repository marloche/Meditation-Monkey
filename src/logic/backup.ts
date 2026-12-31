import { DEFAULTS, HUMS, PRACTICES, type LogEntry, type Settings } from '../types';
import { patternOk, type Pattern } from './rules';

export const APP = 'meditation-monkey';

export interface Backup {
  app: typeof APP;
  version: 1;
  savedAt: number;
  sessions: LogEntry[];
  settings: Settings;
  lastHold: number | null;
}

class BadBackup extends Error {}
const need = (ok: unknown): void => {
  if (!ok) throw new BadBackup('Not a Meditation-Monkey backup');
};
const num = (v: unknown, min: number, max: number): number => {
  need(typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max);
  return v as number;
};
const DAY = 86_400;
const MAX_TIME = 8.64e15;

function readEntry(v: unknown): LogEntry {
  need(v && typeof v === 'object');
  const e = v as Record<string, unknown>;
  need(typeof e.id === 'string' && e.id && PRACTICES.includes(e.practice as never));
  const out: LogEntry = { id: e.id as string, practice: e.practice as LogEntry['practice'], at: num(e.at, 0, MAX_TIME), secs: num(e.secs, 0, DAY) };
  if (e.practice === 'best') {
    out.hold = num(e.hold, 0, DAY);
    out.urge = e.urge === null || e.urge === undefined ? null : num(e.urge, 0, out.hold);
  }
  if (e.holds !== undefined) {
    need(Array.isArray(e.holds) && e.holds.length <= 100);
    out.holds = (e.holds as unknown[]).map((h) => num(h, 0, DAY));
  }
  if (typeof e.name === 'string') out.name = e.name.slice(0, 40);
  return out;
}

/** Settings are repaired rather than refused: a bad value falls back to the default. */
export function readSettings(v: unknown): Settings {
  const s = (v && typeof v === 'object' ? v : {}) as Record<string, any>;
  const pick = <T,>(x: unknown, ok: readonly T[], d: T): T => (ok.includes(x as T) ? (x as T) : d);
  const int = (x: unknown, min: number, max: number, d: number) => (Number.isInteger(x) && (x as number) >= min && (x as number) <= max ? (x as number) : d);
  const m = s.minutes ?? {};
  const own = s.own ?? {};
  const p = own.steps;
  const goodPattern = Array.isArray(p) && p.length === 4 && p.every((x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 600) && patternOk(p as unknown as Pattern, 1200);
  return {
    sound: typeof s.sound === 'boolean' ? s.sound : DEFAULTS.sound,
    guide: pick(s.guide, ['auto', 'on', 'off'] as const, DEFAULTS.guide),
    color: pick(s.color, ['auto', 'dark', 'light'] as const, DEFAULTS.color),
    cap: int(s.cap, 10, 60, DEFAULTS.cap),
    minutes: {
      box: int(m.box, 1, 60, DEFAULTS.minutes.box),
      p478: int(m.p478, 1, 60, DEFAULTS.minutes.p478),
      long: int(m.long, 1, 60, DEFAULTS.minutes.long),
      hum: int(m.hum, 1, 60, DEFAULTS.minutes.hum),
      spiral: int(m.spiral, 1, 60, DEFAULTS.minutes.spiral),
      deep: int(m.deep, 1, 60, DEFAULTS.minutes.deep),
    },
    bell: int(s.bell, 1, 60, DEFAULTS.bell),
    hum: pick(s.hum, HUMS.map(([hz]) => hz), DEFAULTS.hum),
    own: goodPattern
      ? { name: typeof own.name === 'string' ? own.name.slice(0, 40) : '', steps: [...p] as unknown as Pattern, rounds: int(own.rounds, 1, 60, 12), saved: own.saved === true }
      : DEFAULTS.own,
  };
}

export function makeBackup(sessions: LogEntry[], settings: Settings, lastHold: number | null, savedAt: number): string {
  const b: Backup = { app: APP, version: 1, savedAt, sessions, settings, lastHold };
  return JSON.stringify(b, null, 1);
}

/** Checks the whole file before anything on the phone changes. Throws if any session is wrong. */
export function readBackup(text: string): Backup {
  const v = JSON.parse(text) as Record<string, unknown>;
  need(v && typeof v === 'object' && v.app === APP && v.version === 1 && Array.isArray(v.sessions));
  const sessions = (v.sessions as unknown[]).map(readEntry);
  need(new Set(sessions.map((s) => s.id)).size === sessions.length);
  return {
    app: APP,
    version: 1,
    savedAt: num(v.savedAt, 0, MAX_TIME),
    sessions,
    settings: readSettings(v.settings),
    lastHold: v.lastHold === null || v.lastHold === undefined ? null : num(v.lastHold, 0, MAX_TIME),
  };
}
