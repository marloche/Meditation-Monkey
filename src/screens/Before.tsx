import { useMemo, useState } from 'react';
import { changeSettings, type State } from '../db/db';
import { buildPlan, CALM, planMinutes } from '../engine/plan';
import { mmss, shortDate } from '../logic/format';
import { co2Table, holdOpen, o2Table, type Round, type Test } from '../logic/rules';
import { live } from '../player/live';
import { NAMES, type Practice } from '../types';
import { lantern } from '../ui/art';
import { bump, Cta, Header, home, raw, Remind, Stepper, Switch } from '../ui/parts';
import { Own } from './Own';

/** Each hold is a yellow bar, each rest a line of stitches, both to scale. */
function TablePlan({ rows, label }: { rows: Round[]; label: string }) {
  const high = 28;
  const px = Math.min(0.92, 225 / Math.max(...rows.map((r) => r.hold + r.rest)));
  const art = rows
    .map(({ hold, rest }, i) => {
      const y = i * high + high / 2;
      const w = Math.max(40, hold * px);
      const line = rest * px;
      return (
        `<text x="12" y="${y + 5.5}" font-size="16" font-weight="600" text-anchor="middle" fill="currentColor">${i + 1}</text><rect x="28" y="${y - 9}" width="${w}" height="18" rx="4" fill="#ffc45a" stroke="#a32c12"/><text x="${28 + w / 2}" y="${y + 5.5}" font-size="15" font-weight="700" text-anchor="middle" fill="#2a0d06">${mmss(hold)}</text>` +
        (rest ? `<path d="M${28 + w + 6} ${y}h${line}" stroke="var(--thr)" stroke-width="3" stroke-dasharray="7 5" stroke-linecap="round"/><text x="${28 + w + line + 14}" y="${y + 5.5}" font-size="15" font-weight="600" fill="currentColor">${mmss(rest)}</text>` : '')
      );
    })
    .join('');
  return <svg width="100%" viewBox={`0 0 335 ${rows.length * high}`} role="img" aria-label={label} style={{ display: 'block', margin: '8px 0 6px', maxWidth: 380 }} {...raw(art)} />;
}

function Bells({ minutes, every }: { minutes: number; every: number }) {
  const all = [0];
  for (let t = every; t < minutes; t += every) all.push(t);
  all.push(minutes);
  const shown = all.length > 5 ? [0, every, 2 * every, minutes] : all;
  const gap = 250 / (shown.length - 1);
  const art =
    `<path d="M0 6Q167 34 335 6" fill="none" stroke="var(--rope)" stroke-width="3"/>` +
    shown
      .map((t, i) => {
        const x = 42 + i * gap;
        const k = x / 335;
        const y = 6 + 56 * k * (1 - k);
        return `<path d="M${x} ${y}v10" stroke="var(--rope)" stroke-width="2.5"/>${lantern(x, y + 9, 44, 48, 5, true, 5, 1.2)}<text x="${x}" y="${y + 90}" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor">${all.length > 5 && i === 2 ? `${t}…` : t}${shown.length < 5 ? ' min' : ''}</text>`;
      })
      .join('');
  return <svg width="100%" viewBox="0 0 335 124" role="img" aria-label={`Bells at ${all.join(', ')} minutes`} style={{ maxWidth: 380 }} {...raw(art)} />;
}

const WORDS = ['In', 'Hold', 'Out', 'Hold'];
const BEAD = 'radial-gradient(circle at 34% 30%, #ffffffb0 0 13%, transparent 16%), var(--bead)';

export function Before({ practice, state, best, now }: { practice: Practice; state: State; best: Test | null; now: number }) {
  const { settings } = state;
  const [sure, setSure] = useState(false);
  const plan = useMemo(() => (practice === 'own' || ((practice === 'co2' || practice === 'o2') && !best) ? null : buildPlan(practice, settings, best?.hold ?? null)), [practice, settings, best]);
  if (practice === 'own') return <Own state={state} best={best?.hold ?? null} now={now} />;

  const closed = !holdOpen(state.lastHold, now);
  const start = () => plan && live.begin(plan);
  const setMinutes = (key: 'box' | 'p478' | 'long' | 'sit') => (v: number) => void changeSettings({ minutes: { ...settings.minutes, [key]: v } });
  const hold = { note: closed ? 'Today’s hold is done. Next one tomorrow.' : undefined };

  if (practice === 'box' || practice === 'p478' || practice === 'long') {
    const m = settings.minutes[practice];
    return (
      <div className="scr">
        <Header title={NAMES[practice]} back={home} mood="calm" />
        <div className="bd">
          <div className="patch saf hemp grow" style={{ display: 'grid', alignContent: 'space-evenly' }}>
            <p className="big">One round, in seconds</p>
            {CALM[practice].map((n, i) =>
              n ? (
                <div key={i} className="row" style={{ justifyContent: 'flex-start', minHeight: 40 }}>
                  <b className="big" style={{ width: 56 }}>
                    {WORDS[i]}
                  </b>
                  <span aria-hidden="true" style={{ display: 'flex', gap: 5 }}>
                    {Array.from({ length: n }, (_, k) => (
                      <i key={k} style={{ width: 20, height: 20, borderRadius: '50%', background: BEAD, boxShadow: '0 0 0 1px rgb(28 6 10 / .4)' }} />
                    ))}
                  </span>
                  <b style={{ fontSize: '1.12rem' }}>{n}</b>
                </div>
              ) : null,
            )}
          </div>
          <div className="patch och str row">
            <p className="big">Minutes</p>
            <Stepper label="Minutes" text={String(m)} next={(d) => bump(m, d, 1, 60, 10)} onChange={setMinutes(practice)} />
          </div>
          <div className="patch saf dots" style={{ paddingBlock: 20 }}>
            <p>Close your eyes whenever you like. Each step has its own sound.</p>
          </div>
        </div>
        <Cta label="Start" onClick={start} />
      </div>
    );
  }

  if (practice === 'sit') {
    const m = settings.minutes.sit;
    return (
      <div className="scr">
        <Header title={NAMES.sit} back={home} mood="calm" />
        <div className="bd">
          <div className="patch saf chk row" style={{ paddingBlock: 24 }}>
            <p className="big">Minutes</p>
            <Stepper label="Minutes" text={String(m)} next={(d) => bump(m, d, 1, 60, 10)} onChange={setMinutes('sit')} />
          </div>
          <div className="patch och dots row" style={{ paddingBlock: 24 }}>
            <p className="big">Bell every</p>
            <Stepper label="Minutes between bells" text={`${settings.bell} min`} next={(d) => bump(settings.bell, d, 1, 30, 5)} onChange={(bell) => void changeSettings({ bell })} />
          </div>
          <div className="patch mar hemp grow mid" style={{ gap: 16 }}>
            <Bells minutes={m} every={settings.bell} />
            <p>{settings.bell < m ? 'One bell opens the sit, one rings at each lantern, and two close it.' : 'One bell opens the sit and two close it.'}</p>
          </div>
        </div>
        <Cta label="Start" onClick={start} />
      </div>
    );
  }

  if (practice === 'power')
    return (
      <div className="scr">
        <Header title={NAMES.power} back={home} />
        <div className="bd even">
          <div className="patch brick str">
            <p className="big">Fast breathing hides the urge to breathe. You can pass out with no warning.</p>
          </div>
          <div className="patch mar hemp">
            <h2 className="disp t18" style={{ marginBottom: 8 }}>
              <Disp3 />
            </h2>
            <ul className="list">
              <li>30 deep breaths, no pause between</li>
              <li>Relaxed exhale, then hold for up to {settings.cap} seconds. Never force the air out.</li>
              <li>One full breath, held for 15 seconds</li>
            </ul>
          </div>
          <div className="patch mar dots">
            <p className="big">Never in or near water, never while driving. No nose clip.</p>
            <p className="sub">This never counts toward your best hold.</p>
          </div>
          <div className="patch saf hemp row fix" style={{ paddingBlock: 10 }}>
            <b className="big">I’m lying down</b>
            <Switch on={sure} label="I’m lying down" onChange={setSure} />
          </div>
        </div>
        <Cta label="Start" onClick={start} off={!sure || closed} {...hold} />
      </div>
    );

  if (practice === 'best')
    return (
      <div className="scr">
        <Header title={NAMES.best} back={home} />
        <div className="bd even">
          <Remind />
          <div className="patch mar hemp">
            <h2 className="disp t18">First tap</h2>
            <p className="sub">You first feel the urge to breathe.</p>
          </div>
          <div className="patch mar chk">
            <h2 className="disp t18">Second tap</h2>
            <p className="sub">You breathe. That ends the hold.</p>
          </div>
          <div className="patch brick dots">
            <h2 className="disp t18">Two quick taps</h2>
            <p className="sub">Stops at any moment.</p>
          </div>
          <div className="patch saf hemp">
            <p className="big">Stop when it gets unpleasant. This isn’t a test of your limit.</p>
            <p className="sub">2 minutes of easy breathing come first. Don’t breathe fast or deep before the hold.</p>
          </div>
        </div>
        <Cta label="Start" onClick={start} off={closed} {...hold} />
      </div>
    );

  // CO₂ and O₂ tables
  if (!best || !plan)
    return (
      <div className="scr">
        <Header title={NAMES[practice]} back={home} />
        <div className="bd">
          <div className="patch mar chk grow mid">
            <p className="big">Tables are built from your best hold.</p>
            <p className="sub">Do a best-hold test first. A test counts for 60 days.</p>
          </div>
        </div>
        <Cta label="Back" onClick={home} />
      </div>
    );
  const co2 = practice === 'co2';
  const rows = co2 ? co2Table(best.hold) : o2Table(best.hold);
  const from = `${mmss(best.hold)} on ${shortDate(best.at, now)}`;
  return (
    <div className="scr">
      <Header title={NAMES[practice]} back={home} />
      <div className="bd">
        <Remind />
        <div className={`patch mar grow ${co2 ? 'chk' : 'str'}`}>
          <h2 className="disp t18">{co2 ? 'Same hold, shorter rests' : 'Same rest, longer holds'}</h2>
          <TablePlan
            rows={rows}
            label={co2 ? `Eight holds of ${mmss(rows[0].hold)}. Rests go from 2:00 down to 0:30.` : `Eight holds from ${mmss(rows[0].hold)} to ${mmss(rows[7].hold)}. Rests are 2:00.`}
          />
          <p className="sub">2 minutes of easy breathing first, 1 after. {planMinutes(plan)} minutes in all.</p>
          <p className="sub">{co2 ? `Half of your best hold: ${from}.` : `Stops at 80% of your best hold: ${from}.`}</p>
        </div>
        {!co2 && (
          <div className="patch saf hemp row" style={{ paddingBlock: 12 }}>
            <p>
              <b className="big">Someone is with me</b>
              <br />
              Don’t do O₂ tables alone.
            </p>
            <Switch on={sure} label="Someone is with me" onChange={setSure} />
          </div>
        )}
      </div>
      <Cta label="Start" onClick={start} off={closed || (!co2 && !sure)} {...hold} />
    </div>
  );
}

const Disp3 = () => (
  <>
    <span className="d">3</span> rounds
  </>
);
