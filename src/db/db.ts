import Dexie, { type Table } from 'dexie';
import { makeBackup, readSettings, type Backup } from '../logic/backup';
import type { LogEntry, Settings } from '../types';

// Everything lives in this one database on the phone. The name starts with the app's slug,
// because other apps share the same web address.
interface Meta {
  key: string;
  value: unknown;
}

class MonkeyDB extends Dexie {
  sessions!: Table<LogEntry, string>;
  meta!: Table<Meta, string>;
  constructor() {
    super('meditation-monkey');
    this.version(1).stores({ sessions: 'id, at, practice', meta: 'key' });
  }
}

export const db = new MonkeyDB();

const get = async (key: string) => (await db.meta.get(key))?.value;
const put = (key: string, value: unknown) => db.meta.put({ key, value });
const asTime = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export interface State {
  settings: Settings;
  /** When the safety pages were last read, or null on the first run. */
  safety: number | null;
  /** The last time a hold practice used up its day. */
  lastHold: number | null;
  lastBackup: number | null;
}

export async function readState(): Promise<State> {
  const [settings, safety, lastHold, lastBackup] = await Promise.all(['settings', 'safety', 'lastHold', 'lastBackup'].map(get));
  return { settings: readSettings(settings), safety: asTime(safety), lastHold: asTime(lastHold), lastBackup: asTime(lastBackup) };
}

export const changeSettings = (change: Partial<Settings>) =>
  db.transaction('rw', db.meta, async () => void (await put('settings', { ...readSettings(await get('settings')), ...change })));
export const markSafetyRead = (now = Date.now()) => put('safety', now);
export const markHoldUsed = (now = Date.now()) => put('lastHold', now);

export const allSessions = () => db.sessions.orderBy('at').reverse().toArray();
export const saveSession = (e: LogEntry) => db.sessions.put(e);
export const deleteSession = (id: string) => db.sessions.delete(id);

export async function exportBackup(now = Date.now()): Promise<string> {
  const { settings, lastHold } = await readState();
  return makeBackup(await allSessions(), settings, lastHold, now);
}
export const markBackedUp = (now = Date.now()) => put('lastBackup', now);

/** Replaces everything, or nothing if any part fails. A backup can't reopen a day whose hold is used. */
export async function restoreBackup(b: Backup): Promise<void> {
  await db.transaction('rw', db.sessions, db.meta, async () => {
    const here = asTime(await get('lastHold'));
    await db.sessions.clear();
    await db.sessions.bulkAdd(b.sessions);
    await put('settings', b.settings);
    const last = Math.max(here ?? 0, b.lastHold ?? 0);
    if (last) await put('lastHold', last);
  });
}
