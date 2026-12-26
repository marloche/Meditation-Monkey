import { liveQuery } from 'dexie';
import { useEffect, useState, useSyncExternalStore } from 'react';

/** Re-renders when the data behind `query` changes. `undefined` while loading. */
export function useLive<T>(query: () => Promise<T>): T | undefined {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: (v) => setValue(() => v), error: (e) => console.error(e) });
    return () => sub.unsubscribe();
  }, [query]);
  return value;
}

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (f) => {
      const m = matchMedia(query);
      m.addEventListener('change', f);
      return () => m.removeEventListener('change', f);
    },
    () => matchMedia(query).matches,
  );
}

/** The time, refreshed each minute and whenever the app comes back, so "today" is never yesterday. */
export function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const f = () => setNow(Date.now());
    const t = setInterval(f, 60_000);
    document.addEventListener('visibilitychange', f);
    window.addEventListener('hashchange', f);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', f);
      window.removeEventListener('hashchange', f);
    };
  }, []);
  return now;
}
