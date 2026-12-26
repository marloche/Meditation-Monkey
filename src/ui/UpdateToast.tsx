import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

/**
 * Registers the service worker and offers a new version when there is one. It never reloads by itself.
 * iOS Home Screen apps rarely look for updates, so it also checks whenever the app comes back.
 */
export function UpdateToast({ hidden }: { hidden: boolean }) {
  const {
    needRefresh: [fresh, setFresh],
    offlineReady: [ready, setReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) void reg.update().catch(() => {});
      });
    },
  });
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => setReady(false), 4000);
    return () => clearTimeout(t);
  }, [ready, setReady]);

  if (hidden || (!fresh && !ready)) return null;
  return (
    <div className="toast patch cloth" role="status">
      <span>{fresh ? 'New version ready.' : 'Ready to work offline.'}</span>
      {fresh && (
        <>
          <button onClick={() => void updateServiceWorker(true)}>Reload</button>
          <button onClick={() => setFresh(false)}>Later</button>
        </>
      )}
    </div>
  );
}
