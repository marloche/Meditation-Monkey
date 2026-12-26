import type { Session } from '../engine/session';
import type { LogEntry } from '../types';

/** What goes into the log, or null when there is nothing worth keeping. A hold that was dropped is never here. */
export function toEntry(s: Session, id: string): LogEntry | null {
  const { practice, holds, name } = s.plan;
  const secs = Math.round(s.spent / 1000);
  const base = { id, practice, at: s.begunAt, secs, ...(name ? { name } : {}) };
  if (!holds) return secs >= 30 ? base : null;
  if (!s.holds.length) return null;
  if (practice === 'best') return { ...base, hold: s.holds[0].sec, urge: s.urge };
  return { ...base, holds: s.holds.map((h) => h.sec) };
}
