import { useState } from 'react';
import { changeSettings, type State } from '../db/db';
import { buildPlan, planMinutes } from '../engine/plan';
import { time } from '../logic/format';
import { fitPattern, holdOpen, holdOpensAt, isLongHold } from '../logic/rules';
import { live } from '../player/live';
import { go } from '../router';
import { NAMES, type CalmTimed, type Practice } from '../types';
import { Header, home, Sheet } from '../ui/parts';

const CALM: [CalmTimed, string, string][] = [
  ['long', 'Slow down', 'Long exhale'],
  ['box', 'Keep it steady', 'Box breathing'],
  ['p478', 'Before bed', '4-7-8'],
  ['sit', 'Just sit', 'Quiet, with bells'],
];
const HOLDS: [Practice, string, string][] = [
  ['co2', NAMES.co2, 'Same hold, shorter rests'],
  ['o2', NAMES.o2, 'Longer holds, with someone there'],
  ['best', 'Best-hold test', 'Two taps, sets your tables'],
  ['power', NAMES.power, 'Fast breathing, lying down'],
];
const LENGTHS = [1, 3, 5, 10, 15, 20, 30, 60];
const WORDS = ['In', 'hold', 'out', 'hold'];

/** Everything, in plain words. A tap on a calm practice starts it. Holds show their safety page first. */
export function More({ state, best, now }: { state: State; best: number | null; now: number }) {
  const { settings, lastHold } = state;
  const [picking, setPicking] = useState<CalmTimed | null>(null);
  const open = holdOpen(lastHold, now);
  const today = lastHold !== null && new Date(lastHold).toDateString() === new Date(now).toDateString();
  const own = { ...settings.own, steps: fitPattern(settings.own.steps, best) };
  const begin = (p: Practice) => live.begin(buildPlan(p, { ...settings, own }, best));
  const pattern = own.steps.map((n, i) => (n ? `${WORDS[i]} ${n}` : '')).filter(Boolean).join(', ');

  return (
    <>
      <div className="scr" inert={picking !== null}>
        <Header title="Something else" back={home} />
        <main className="bd">
          <h2 className="disp part">Calm, any time</h2>
          {CALM.map(([p, plain, name]) => (
            <div className="it calm" key={p}>
              <button className="main" onClick={() => begin(p)}>
                <b>{plain}</b>
                {name}
              </button>
              <button className="side" aria-label={`${plain}: ${settings.minutes[p]} minutes, change`} onClick={() => setPicking(p)}>
                <u>{settings.minutes[p]} min</u>
              </button>
            </div>
          ))}
          <div className="it calm">
            <button className="main" onClick={() => (isLongHold(own.steps) ? go('before', 'own') : begin('own'))}>
              <b>{own.name || 'Mine'}</b>
              {pattern}
            </button>
            <button className="side" aria-label="Change my own pattern" onClick={() => go('before', 'own')}>
              <u>Change</u>
            </button>
          </div>
          <h2 className="disp part">{open ? 'Hold, one a day' : today ? 'Today’s hold is done' : `Next hold at ${time(holdOpensAt(lastHold!))}`}</h2>
          {HOLDS.map(([p, name, about]) => {
            const waits = best === null && (p === 'co2' || p === 'o2');
            return (
              <button className="it hold" key={p} disabled={!open} onClick={() => go('before', waits ? 'best' : p, 'more')}>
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
      {picking && (
        <Sheet title="How long?" onClose={() => setPicking(null)}>
          <div className="lengths">
            {LENGTHS.map((n) => (
              <button
                key={n}
                className="cbtn"
                aria-pressed={settings.minutes[picking] === n}
                onClick={() => {
                  void changeSettings({ minutes: { ...settings.minutes, [picking]: n } });
                  setPicking(null);
                }}
              >
                {n} min
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
