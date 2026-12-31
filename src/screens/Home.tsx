import type { State } from '../db/db';
import { buildPlan, planMinutes } from '../engine/plan';
import { time } from '../logic/format';
import { greeting, suggest } from '../logic/monk';
import { holdOpen, holdOpensAt } from '../logic/rules';
import { live } from '../player/live';
import { go } from '../router';
import { NAMES, type LogEntry } from '../types';
import { lantern } from '../ui/art';
import { Disp, Go, Icon, MonkPage, raw } from '../ui/parts';

const LIT = lantern(15, 1, 28, 32, 4, true, 4, 1.1);
const DARK = lantern(15, 1, 28, 32, 4, false, 4, 1.1);

/** One suggestion, today's hold, and a way to everything else. `best` is null with no test in the last 60 days. */
export function Home({ state, log, days, best, now }: { state: State; log: LogEntry[]; days: number; best: number | null; now: number }) {
  const { settings, lastHold } = state;
  const calm = suggest(log, now);
  const minutes = settings.minutes[calm];
  const open = holdOpen(lastHold, now);
  const hold = best === null ? 'best' : 'co2';
  const today = lastHold !== null && new Date(lastHold).toDateString() === new Date(now).toDateString();

  return (
    <MonkPage
      days={days}
      lit={open}
      mood={open ? 'awake' : 'calm'}
      corner={
        <>
          <button onClick={() => go('log')}>
            <Icon name="log" />
            Log
          </button>
          <button aria-label="Settings" onClick={() => go('settings')}>
            <Icon name="settings" />
          </button>
        </>
      }
    >
      <h1 className="disp">
        <Disp text={greeting(log, now, calm, minutes)} />
      </h1>
      {days > 0 && <p className="sr">{`${days} bead${days === 1 ? '' : 's'} lit, one for each day you practiced.`}</p>}
      <Go label="Start" under={`${NAMES[calm]}, ${minutes} min`} onClick={() => live.begin(buildPlan(calm, settings, best))} />
      <button className="today" disabled={!open} onClick={() => go('before', hold)}>
        <span>
          <b>{open ? 'Today’s hold' : today ? 'Today’s hold is done' : 'Next hold'}</b>
          {open ? `${hold === 'best' ? 'Best-hold test' : NAMES.co2}, ${planMinutes(buildPlan(hold, settings, best))} min` : today ? 'Next one tomorrow' : `At ${time(holdOpensAt(lastHold!))}`}
        </span>
        <svg viewBox="0 0 30 42" aria-hidden="true" {...raw(open ? LIT : DARK)} />
      </button>
      <button className="plain" onClick={() => go('more')}>
        Something else
      </button>
    </MonkPage>
  );
}
