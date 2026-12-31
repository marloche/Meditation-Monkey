import { useState } from 'react';
import { deleteSession, saveSession } from '../db/db';
import { mmss } from '../logic/format';
import { farewell } from '../logic/monk';
import { countsAsBest } from '../logic/rules';
import type { LogEntry } from '../types';
import { bump, Go, HoldLanterns, home, MonkPage, Sheet, Stepper, Switch } from '../ui/parts';

/** The session is already in the log here, so Done only goes home. `fresh`: the first practice of this day. */
export function Done({ entry, days, fresh }: { entry: LogEntry; days: number; fresh: boolean }) {
  const [fixing, setFixing] = useState(false);
  const [lastUrge, setLastUrge] = useState(entry.urge ?? null);
  const { hold, holds } = entry;
  const urge = entry.urge ?? null;
  const setUrge = (v: number | null) => void saveSession({ ...entry, urge: v });

  return (
    <>
      <MonkPage days={days} mood="calm" hidden={fixing}>
        <h1 className="disp">{farewell(entry)}</h1>
        {hold !== undefined && (
          <>
            <Times urge={urge} hold={hold} />
            <p>{countsAsBest(entry) ? `Your tables now use ${mmss(hold)}.` : 'Under 20 seconds, so your tables stay as they are.'}</p>
          </>
        )}
        {holds && <HoldLanterns times={holds.map(mmss)} label={holds.map(mmss).join(', ')} />}
        {(holds || hold !== undefined) && <p>Breathe normally for a minute before you stand up.</p>}
        {fresh && <p>One more bead on my string.</p>}
        <Go label="Done" onClick={home} />
        <div className="links">
          {hold !== undefined && (
            <button className="plain" onClick={() => setFixing(true)}>
              Fix the first urge
            </button>
          )}
          <button className="plain" onClick={() => void deleteSession(entry.id).then(home)}>
            Don’t keep this one
          </button>
        </div>
      </MonkPage>
      {fixing && (
        <Sheet title="First urge" onClose={() => setFixing(false)}>
          <div className="row">
            <p className="big">When it came</p>
            <Stepper
              label="First urge"
              text={urge === null ? '–' : mmss(urge)}
              next={(d) => (urge === null ? null : bump(urge, d, 1, hold!, 3600))}
              onChange={(v) => {
                setLastUrge(v);
                setUrge(v);
              }}
            />
          </div>
          <div className="row">
            <p className="big">I felt no urge</p>
            <Switch on={urge === null} label="I felt no urge" onChange={(none) => setUrge(none ? null : (lastUrge ?? hold!))} />
          </div>
          <Go label="OK" onClick={() => setFixing(false)} />
        </Sheet>
      )}
    </>
  );
}

export function Times({ urge, hold }: { urge: number | null; hold: number }) {
  return (
    <div className="two">
      <p>
        <b className="big">First urge</b>
        <br />
        <span className="num huge">{urge === null ? '–' : mmss(urge)}</span>
      </p>
      <p>
        <b className="big">Hold</b>
        <br />
        <span className="num huge">{mmss(hold)}</span>
      </p>
    </div>
  );
}
