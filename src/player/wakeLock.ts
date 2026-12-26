import { useEffect, useState } from 'react';

/**
 * Keeps the screen on while `want` is true, and says if the phone refused.
 * The browser drops the lock whenever the app is hidden, so it is asked for again on return.
 */
export function useWakeLock(want: boolean): 'ok' | 'refused' {
  const [refused, setRefused] = useState(!('wakeLock' in navigator));
  useEffect(() => {
    if (!want || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const ask = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (over) void lock.release();
        else setRefused(false);
      } catch {
        if (!over && document.visibilityState === 'visible') setRefused(true);
      }
    };
    void ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', ask);
      if (lock && !lock.released) void lock.release();
    };
  }, [want]);
  return refused ? 'refused' : 'ok';
}
