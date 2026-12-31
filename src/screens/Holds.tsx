import type { State } from '../db/db';
import { buildPlan, planMinutes } from '../engine/plan';
import { time } from '../logic/format';
import { holdOpen, holdOpensAt } from '../logic/rules';
import { go } from '../router';
import { NAMES } from '../types';
import { Header } from '../ui/parts';
import type { HoldPractice } from './Before';

const HOLDS: [HoldPractice, string, string][] = [
  ['co2', NAMES.co2, 'Same hold, shorter rests'],
  ['o2', NAMES.o2, 'Longer holds, with someone there'],
  ['best', 'Best-hold test', 'Two taps, sets your tables'],
  ['power', NAMES.power, 'Fast breathing, lying down'],
];

/** The four hold practices. Each one shows its safety page before it can start. */
export function Holds({ state, best, now }: { state: State; best: number | null; now: number }) {
  const { settings, lastHold } = state;
  const open = holdOpen(lastHold, now);
  const today = lastHold !== null && new Date(lastHold).toDateString() === new Date(now).toDateString();

  return (
    <div className="scr">
      <Header title="Holds, one a day" back={() => go('more')} />
      <main className="bd">
        {!open && <h2 className="disp part">{today ? 'Today’s hold is done' : `Next hold at ${time(holdOpensAt(lastHold!))}`}</h2>}
        {HOLDS.map(([p, name, about]) => {
          const waits = best === null && (p === 'co2' || p === 'o2');
          return (
            <button className="it hold" key={p} disabled={!open} onClick={() => go('before', waits ? 'best' : p, 'holds')}>
              <span className="main">
                <b>{name}</b>
                {waits ? 'Do a best-hold test first' : about}
              </span>
              {!waits && <span className="side">{planMinutes(buildPlan(p, settings, best))} min</span>}
            </button>
          );
        })}
      </main>
    </div>
  );
}
