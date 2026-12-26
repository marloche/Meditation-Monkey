import { useState } from 'react';
import { changeSettings, type State } from '../db/db';
import { buildPlan, OWN_LONG_ROUNDS, totalSeconds } from '../engine/plan';
import { mmss } from '../logic/format';
import { fitPattern, holdCap, holdOpen, isLongHold, patternOk, type Pattern } from '../logic/rules';
import { live } from '../player/live';
import { go } from '../router';
import type { OwnPattern } from '../types';
import { bump, Cta, Header, home, Stepper } from '../ui/parts';

const ROWS = [
  ['In', '', 'saf hemp'],
  ['Hold', 'after breathing in', 'och str'],
  ['Out', '', 'saf dots'],
  ['Hold', 'after breathing out', 'och chk'],
] as const;

const seconds = (v: number) => (v > 99 ? mmss(v) : `${v} s`);
const put = (p: Pattern, i: number, v: number) => p.map((x, k) => (k === i ? v : x)) as Pattern;

export function Own({ state, best, now }: { state: State; best: number | null; now: number }) {
  const [own, setOwn] = useState<OwnPattern>(() => ({ ...state.settings.own, steps: fitPattern(state.settings.own.steps, best) }));
  const { steps, name } = own;
  const long = isLongHold(steps);
  const mostRounds = long ? OWN_LONG_ROUNDS : 60;
  const rounds = Math.min(own.rounds, mostRounds);
  const cap = holdCap(best);
  const closed = long && !holdOpen(state.lastHold, now);
  const plan = buildPlan('own', { ...state.settings, own: { ...own, rounds, name: name.trim() } }, best);
  const secs = totalSeconds(plan.steps.filter((s) => s.kind !== 'ready'));

  const next = (i: number) => (d: -1 | 1) => {
    const max = [20, cap - steps[3], 30, cap - steps[1]][i];
    const v = bump(steps[i], d, i % 2 ? 0 : 1, max);
    return v !== null && patternOk(put(steps, i, v), best) ? v : null;
  };
  const keep = (saved: boolean) => changeSettings({ own: { ...own, name: name.trim(), rounds, saved } });

  return (
    <div className="scr">
      <Header title="My own pattern" back={home} mood="calm" />
      <div className="bd">
        <div className="patch deep str" style={{ paddingBlock: 13 }}>
          <label>
            <span className="big">Name</span>
            <input className="name" value={name} maxLength={40} placeholder="Evening wind-down" autoComplete="off" enterKeyHint="done" onChange={(e) => setOwn({ ...own, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          </label>
        </div>
        {ROWS.map(([word, rest, cloth], i) => (
          <div key={i} className={`patch ${cloth} row`} style={{ paddingBlock: 8 }}>
            <p className="big">
              {word} <span className="light">{rest}</span>
            </p>
            <Stepper label={`${word} ${rest}`.trim()} text={seconds(steps[i])} next={next(i)} onChange={(v) => setOwn({ ...own, steps: put(steps, i, v) })} />
          </div>
        ))}
        <div className="patch deep chk row" style={{ paddingBlock: 8 }}>
          <p className="big">Rounds</p>
          <Stepper label="Rounds" text={String(rounds)} next={(d) => bump(rounds, d, 1, mostRounds)} onChange={(v) => setOwn({ ...own, rounds: v })} />
        </div>
        <div className="patch mar grow mid" style={{ paddingBlock: 12 }}>
          <p className="sub" style={{ margin: 0 }}>
            <b>{mmss(secs)} in all.</b>{' '}
            {long ? (
              'This uses today’s hold and adds easy breathing between rounds.'
            ) : (
              `Holds stop at ${seconds(cap)} together, ${best === null ? 'until you do a best-hold test' : 'half of your best'}. In and out take at least 4 s.`
            )}
          </p>
        </div>
      </div>
      <Cta
        label="Start"
        off={closed}
        note={closed ? 'Today’s hold is done. Holds up to 20 s are fine.' : long ? 'Sit or lie down. Never in or near water, never while driving.' : undefined}
        onClick={() => {
          void keep(own.saved);
          live.begin(plan);
        }}
        second={['Save for later', () => void keep(true).then(() => go())]}
      />
    </div>
  );
}
