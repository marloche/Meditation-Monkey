import { useState } from 'react';
import { changeSettings, type State } from '../db/db';
import { buildPlan } from '../engine/plan';
import { time } from '../logic/format';
import { fitPattern, holdOpen, holdOpensAt, isLongHold } from '../logic/rules';
import { live } from '../player/live';
import { go } from '../router';
import { sounds } from '../audio/sounds';
import { HUMS, type CalmTimed, type Hum } from '../types';
import { Header, home, Icon, Sheet } from '../ui/parts';

const CALM: [CalmTimed, string, string][] = [
  ['long', 'Slow down', 'Long exhale'],
  ['box', 'Keep it steady', 'Box breathing'],
  ['p478', 'Before bed', '4-7-8'],
  ['hum', 'Hum it out', 'In 4, hum 8'],
  ['spiral', 'Slow spiral', 'Fibonacci, 2-3 up to 5-8'],
  ['deep', 'Go deep', 'Breathe, then just watch'],
];
const LENGTHS = [1, 3, 5, 10, 15, 20, 30, 60];

/** Saves the tone and plays a little of it. */
function tryHum(hum: Hum) {
  void changeSettings({ hum });
  sounds.unlock();
  sounds.hush();
  setTimeout(() => sounds.play('hum', Date.now(), 3, 1, hum), 120);
}
const WORDS = ['In', 'hold', 'out', 'hold'];

/** Everything, in plain words. A tap on a calm practice starts it. The holds have their own page behind one row. */
export function More({ state, best, now }: { state: State; best: number | null; now: number }) {
  const { settings, lastHold } = state;
  const [picking, setPicking] = useState<CalmTimed | null>(null);
  const close = () => {
    sounds.hush();
    setPicking(null);
  };
  const open = holdOpen(lastHold, now);
  const today = lastHold !== null && new Date(lastHold).toDateString() === new Date(now).toDateString();
  const own = { ...settings.own, steps: fitPattern(settings.own.steps, best) };
  const begin = (p: CalmTimed | 'own') => live.begin(buildPlan(p, { ...settings, own }, best));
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
          <button className="it hold" disabled={!open} onClick={() => go('holds')}>
            <span className="main">
              <b>{open ? 'Holds, one a day' : today ? 'Today’s hold is done' : 'Next hold'}</b>
              {open ? 'Tables, test, power rounds' : today ? 'Next one tomorrow' : `At ${time(holdOpensAt(lastHold!))}`}
            </span>
            {open && (
              <span className="side">
                <Icon name="next" />
              </span>
            )}
          </button>
        </main>
      </div>
      {picking && (
        <Sheet title="How long?" onClose={close}>
          <div className="lengths">
            {LENGTHS.map((n) => (
              <button
                key={n}
                className="cbtn"
                aria-pressed={settings.minutes[picking] === n}
                onClick={() => {
                  void changeSettings({ minutes: { ...settings.minutes, [picking]: n } });
                  close();
                }}
              >
                {n} min
              </button>
            ))}
          </div>
          {picking === 'hum' && (
            <>
              <h2 className="disp">Which hum?</h2>
              <p>Tap one to hear it.</p>
              <div className="lengths">
                {HUMS.map(([hz, name, from]) => (
                  <button key={hz} className="cbtn hum" aria-pressed={settings.hum === hz} onClick={() => tryHum(hz)}>
                    {name}
                    <small>{from}</small>
                  </button>
                ))}
              </div>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
