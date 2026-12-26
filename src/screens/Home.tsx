import { useMemo } from 'react';
import type { State } from '../db/db';
import { buildPlan, planMinutes } from '../engine/plan';
import { time } from '../logic/format';
import { fitPattern, holdOpen, holdOpensAt } from '../logic/rules';
import { go } from '../router';
import { NAMES, PRACTICES, type Practice } from '../types';
import { homeArt } from '../ui/art';
import { Disp, raw, Tabs } from '../ui/parts';

// Where each patch sits on the robe, in the mockup's units: 375 wide, 467 high.
const PLACE: Record<Practice, [x: number, y: number, w: number, h: number, cloth: string]> = {
  box: [0, 0, 198, 90, 'saf hemp'],
  p478: [198, 0, 177, 80, 'och str'],
  long: [0, 90, 172, 86, 'och dots'],
  sit: [172, 80, 203, 96, 'saf chk'],
  best: [0, 208, 178, 96, 'mar chk'],
  co2: [178, 208, 197, 86, 'brick hemp'],
  o2: [0, 304, 196, 90, 'brick str'],
  power: [196, 294, 179, 100, 'mar dots'],
  own: [0, 394, 375, 73, 'deep str'],
};
const pc = (v: number, of: number) => `${(100 * v) / of}%`;
const HOLDS: Practice[] = ['best', 'co2', 'o2', 'power'];

/** `best` is null with no test in the last 60 days. `tested` says whether there ever was one. */
export function Home({ state, best, tested, now }: { state: State; best: number | null; tested: boolean; now: number }) {
  const { settings, lastHold } = state;
  const open = holdOpen(lastHold, now);
  const art = useMemo(() => homeArt(open), [open]);
  const own = settings.own;
  const fitted = { ...settings, own: { ...own, steps: fitPattern(own.steps, best) } };

  const patch = (p: Practice) => {
    const [x, y, w, h, cloth] = PLACE[p];
    const table = p === 'co2' || p === 'o2';
    const waits = table && best === null;
    const off = (HOLDS.includes(p) && !open) || waits;
    const named = p === 'own' && own.saved;
    const title = p !== 'own' ? NAMES[p] : named ? own.name || NAMES.own : `+ ${NAMES.own}`;
    const under = waits ? (tested ? 'Needs a new test' : 'Needs a best hold') : p === 'best' && best === null && open ? 'Start here' : p === 'own' && !named ? '' : `${planMinutes(buildPlan(p, fitted, best))} min`;
    return (
      <button key={p} className={`qp ${cloth}`} disabled={off} onClick={() => go('before', p)} style={{ left: pc(x, 375), top: pc(y, 467), width: pc(w, 375), height: pc(h, 467) }}>
        <span className="disp n">
          <Disp text={title} />
        </span>
        {under && <span className="t">{under}</span>}
      </button>
    );
  };

  const sameDay = lastHold !== null && new Date(lastHold).toDateString() === new Date(now).toDateString();
  return (
    <div className="scr">
      <h1 className="sr">Meditation-Monkey</h1>
      <svg className="home-art" viewBox="0 0 375 262" preserveAspectRatio="xMidYMax meet" aria-hidden="true" {...raw(art)} />
      <main className="quilt">
        {PRACTICES.slice(0, 4).map(patch)}
        <div className="ribbon" style={{ top: pc(176, 467), height: pc(32, 467) }}>
          {open ? 'Holds, one a day' : sameDay ? 'Today’s hold is done. Next one tomorrow.' : `Holds open again at ${time(holdOpensAt(lastHold!))}.`}
        </div>
        {PRACTICES.slice(4).map(patch)}
      </main>
      <Tabs on="practice" />
    </div>
  );
}
