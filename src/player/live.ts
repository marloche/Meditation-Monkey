// The one session that can be running. It lives outside React, so changing screens can't lose it,
// and a paused one is kept in localStorage in case iOS closes the app.
import { markHoldUsed, saveSession } from '../db/db';
import type { Plan } from '../engine/plan';
import { reduce, start, type Action, type Session } from '../engine/session';
import { toEntry } from '../logic/entry';
import { sounds } from '../audio/sounds';
import { go, swap } from '../router';

const KEY = 'meditation-monkey-session';
const KEEP_MS = 60 * 60 * 1000;

let current: Session | null = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());

function store(s: Session | null): void {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage is full or blocked: the session still works, it just won't survive a restart */
  }
}

async function finish(s: Session): Promise<void> {
  const entry = toEntry(s, crypto.randomUUID());
  try {
    if (entry) await saveSession(entry);
  } finally {
    current = null;
    store(null);
    tell();
  }
  if (entry) swap('done', entry.id);
  else swap();
}

export const live = {
  get: () => current,
  subscribe(f: () => void) {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  /** Call inside the tap on Start, because iOS only lets sound begin there. */
  begin(plan: Plan) {
    sounds.unlock();
    current = start(plan, Date.now());
    tell();
    go('play');
  },
  dispatch(type: Action['type']) {
    const was = current;
    if (!was || was.status === 'done') return;
    current = reduce(was, { type, now: Date.now() });
    const s = current;
    if (s.used && !was.used) void markHoldUsed();
    if (type === 'tap' && s.serial !== was.serial) sounds.hush();
    if (type === 'tap' && s.urge !== null && was.urge === null) sounds.play('tick');
    if (s.status !== was.status) {
      if (s.status === 'paused') {
        sounds.hush();
        store(s);
      } else if (s.status === 'running') store(null);
      else {
        if (type === 'end') sounds.hush(); // a natural end keeps its closing bells
        void finish(s);
      }
      tell();
    }
  },
  /** On launch: brings back a session iOS closed. After an hour it is logged as it stood. */
  async restore() {
    let s: Session | null = null;
    try {
      s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null;
      if (!s || s.status !== 'paused' || !s.steps[s.i]) return store(null);
    } catch {
      return store(null);
    }
    if (Date.now() - s.lastSeen < KEEP_MS) {
      current = s;
      return;
    }
    const entry = toEntry(reduce(s, { type: 'end', now: s.lastSeen }), crypto.randomUUID());
    if (entry) await saveSession(entry);
    store(null);
  },
};
