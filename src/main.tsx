import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { db } from './db/db';
import { live } from './player/live';
import './styles.css';
import { Header } from './ui/parts';

const root = createRoot(document.getElementById('root')!);

async function open() {
  await db.open();
  await live.restore();
  // Asks the browser not to clear this app's data. The backup file is still the real safety net.
  void navigator.storage?.persist?.().catch(() => {});
}

open().then(
  () =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  (e) => {
    console.error(e);
    root.render(
      <div className="scr">
        <Header title="Can’t open storage" />
        <div className="bd">
          <div className="patch mar chk grow mid" style={{ gap: 14 }}>
            <p>Private browsing blocks it. Open the app in a normal window or from your Home Screen.</p>
            <button className="cbtn saf hemp" onClick={() => location.reload()}>
              Try again
            </button>
          </div>
        </div>
      </div>,
    );
  },
);
