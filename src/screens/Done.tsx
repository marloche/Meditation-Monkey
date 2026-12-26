import { useState } from 'react';
import { deleteSession, saveSession } from '../db/db';
import { minutes, mmss } from '../logic/format';
import { co2Table, countsAsBest, o2Table } from '../logic/rules';
import { go } from '../router';
import { NAMES, type LogEntry } from '../types';
import { bump, Cta, Disp, Header, HoldLanterns, home, Stepper, Switch } from '../ui/parts';

/** The session is already saved here, so closing the app can't lose it. "Don't save" takes it out again. */
export function Done({ entry }: { entry: LogEntry }) {
  const [lastUrge, setLastUrge] = useState(entry.urge ?? null);
  const drop = () => void deleteSession(entry.id).then(home);
  const cta = <Cta label="Save to log" onClick={() => go('log')} second={['Don’t save', drop]} />;
  const title = entry.name || NAMES[entry.practice];

  if (entry.practice === 'best') {
    const hold = entry.hold!;
    const urge = entry.urge ?? null;
    const set = (v: number | null) => void saveSession({ ...entry, urge: v });
    return (
      <div className="scr">
        <Header title="Done" />
        <div className="bd even">
          <Times urge={urge} hold={hold} cloth="brick hemp" />
          <div className="patch mar chk row">
            <p className="big">
              Fix the first urge
              <br />
              <span className="light">if you tapped late</span>
            </p>
            <Stepper
              label="First urge"
              text={urge === null ? '–' : mmss(urge)}
              next={(d) => (urge === null ? null : bump(urge, d, 1, hold, 3600))}
              onChange={(v) => {
                setLastUrge(v);
                set(v);
              }}
            />
          </div>
          <div className="patch mar dots row" style={{ paddingBlock: 10 }}>
            <p className="big">I felt no urge</p>
            <Switch on={urge === null} label="I felt no urge" onChange={(none) => set(none ? null : (lastUrge ?? hold))} />
          </div>
          <div className="patch saf hemp">
            {countsAsBest(entry) ? (
              <>
                <p className="big">Tables now use {mmss(hold)}</p>
                <p className="sub">
                  CO₂ holds are {mmss(co2Table(hold)[0].hold)}. O₂ holds go up to {mmss(o2Table(hold)[7].hold)}.
                </p>
              </>
            ) : (
              <>
                <p className="big">Your tables stay as they are</p>
                <p className="sub">A stop within 20 seconds isn’t used as your best hold.</p>
              </>
            )}
          </div>
        </div>
        {cta}
      </div>
    );
  }

  return (
    <div className="scr">
      <Header title="Done" mood={entry.holds ? 'awake' : 'calm'} />
      <div className="bd">
        <div className="patch brick hemp">
          <h2 className="disp t18">
            <Disp text={title} />
          </h2>
          <p className="sub">Today, {minutes(entry.secs)}</p>
        </div>
        {entry.holds && <Holds holds={entry.holds} />}
        <div className={`patch grow mid ${entry.holds ? 'mar' : 'saf chk'}`}>
          <p>{entry.holds ? 'Breathe normally for a minute before you stand up.' : 'Open your eyes when you’re ready.'}</p>
        </div>
      </div>
      {cta}
    </div>
  );
}

export function Holds({ holds }: { holds: number[] }) {
  const times = holds.map(mmss);
  return (
    <div className="patch mar chk" style={{ paddingBlock: 22 }}>
      <p className="big" style={{ marginBottom: 12 }}>
        {holds.length === 1 ? 'Your hold' : `Your ${holds.length} holds`}
      </p>
      <HoldLanterns key={times.join()} holds={times} label={times.join(', ')} />
    </div>
  );
}

export function Times({ urge, hold, cloth }: { urge: number | null; hold: number; cloth: string }) {
  return (
    <div className={`patch ${cloth}`}>
      <div className="two" style={{ paddingBlock: 6 }}>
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
    </div>
  );
}
