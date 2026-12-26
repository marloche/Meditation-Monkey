import { useState } from 'react';
import { markSafetyRead } from '../db/db';
import { go } from '../router';
import { Cta, Header } from '../ui/parts';

/** Shown before anything else on the first run, and any time from Settings. */
export function Safety({ again }: { again: boolean }) {
  const [page, setPage] = useState(1);
  if (page === 1)
    return (
      <div className="scr">
        <Header title="Before you hold your breath" tall back={again ? () => go('settings') : undefined} />
        <div className="bd even">
          <div className="patch brick hemp">
            <p className="big">You can pass out before you feel the urge to breathe, most of all after fast breathing.</p>
          </div>
          <div className="patch saf dots">
            <h2 className="disp t18">Sit or lie down</h2>
            <p className="sub">Every time, somewhere a fall can’t hurt you.</p>
          </div>
          <div className="patch och str">
            <h2 className="disp t18">Stay out of water</h2>
            <p className="sub">Not in it or near it. That includes the bath.</p>
          </div>
          <div className="patch saf chk">
            <h2 className="disp t18">Never while driving</h2>
          </div>
          <div className="patch mar">
            <h2 className="disp t18">Dizzy or faint? Stop.</h2>
            <p className="sub">Breathe normally and stay down until it passes. Stopping early is a normal finish.</p>
          </div>
        </div>
        <Cta label="Next" onClick={() => setPage(2)} />
      </div>
    );
  return (
    <div className="scr">
      <Header title="See a doctor first if…" tall mood="calm" back={() => setPage(1)} />
      <div className="bd">
        <div className="patch mar chk grow" style={{ padding: '22px 24px' }}>
          <p className="big" style={{ marginBottom: 12 }}>
            You have, or ever had:
          </p>
          <ul className="list">
            <li>Heart problems or high blood pressure</li>
            <li>Epilepsy or seizures</li>
            <li>Fainting or blackouts</li>
            <li>Stroke or a serious head injury</li>
            <li>Severe migraine or dizzy spells</li>
            <li>Lung problems or asthma</li>
            <li>Diabetes</li>
          </ul>
          <p className="big" style={{ margin: '18px 0 12px' }}>
            Or you are:
          </p>
          <ul className="list">
            <li>Pregnant</li>
            <li>Taking medicine regularly</li>
          </ul>
        </div>
      </div>
      <Cta
        label="I’ve read this"
        note="You can read this again in Settings."
        onClick={() => {
          void markSafetyRead();
          go(...(again ? ['settings'] : []));
        }}
      />
    </div>
  );
}
