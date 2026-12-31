import { useState, type MouseEvent } from 'react';
import { deleteSession } from '../db/db';
import { testPoints, timeAxis, type Point } from '../logic/chart';
import { countsAsBest } from '../logic/rules';
import { longDate, minShort, minutes, mmss, shortDate, time } from '../logic/format';
import { go } from '../router';
import { NAMES, type LogEntry } from '../types';
import { lantern } from '../ui/art';
import { Cta, Disp, Header, home, HoldLanterns, raw, Sheet } from '../ui/parts';
import { Times } from './Done';

const W = 339;
const H = 172;
const [L, R, T, B] = [40, 78, 12, 26];

/** Both lines are times on one axis. The list under the chart has the same numbers as text. */
function Chart({ points, now }: { points: Point[]; now: number }) {
  const [pick, setPick] = useState<number | null>(null);
  const axis = timeAxis(points.flatMap((p) => (p.urge === null ? [p.hold] : [p.hold, p.urge])));
  const [lo, hi] = [axis[0], axis.at(-1)!];
  const first = points[0].at;
  const last = points.at(-1)!;
  const span = last.at - first;
  const x = (p: Point) => (span ? L + ((p.at - first) / span) * (W - L - R) : W - R);
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const chosen = pick === null ? null : points[pick];

  const line = (key: 'hold' | 'urge') => points.filter((p) => p[key] !== null).map((p) => `${x(p).toFixed(1)} ${y(p[key]!).toFixed(1)}`);
  const ends = { hold: y(last.hold), urge: last.urge === null ? null : y(last.urge) };
  // Keep the two end labels apart, and both inside the drawing.
  const labels = { hold: Math.max(T + 10, ends.hold), urge: ends.urge };
  if (labels.urge !== null) {
    labels.urge = Math.min(H - B - 6, Math.max(labels.urge, labels.hold + 36));
    labels.hold = Math.min(labels.hold, labels.urge - 36);
  }

  const onPick = (e: MouseEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = ((e.clientX - box.left) * W) / box.width;
    const i = points.reduce((best, p, k) => (Math.abs(x(p) - at) < Math.abs(x(points[best]) - at) ? k : best), 0);
    setPick(i === pick ? null : i);
  };
  const urged = points.filter((p) => p.urge !== null);
  const summary = `${points.length} tests. Hold went from ${mmss(points[0].hold)} to ${mmss(last.hold)}.${urged.length ? ` First urge went from ${mmss(urged[0].urge!)} to ${mmss(urged.at(-1)!.urge!)}.` : ''}`;

  return (
    <>
      <p className="big" style={{ minHeight: '1.4em' }} aria-live="polite">
        {chosen ? `${shortDate(chosen.at, now)}: hold ${mmss(chosen.hold)}, ${chosen.urge === null ? 'no urge' : `urge ${mmss(chosen.urge)}`}` : 'Best-hold tests'}
      </p>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} onClick={onPick} style={{ display: 'block', cursor: 'pointer' }}>
        {axis.map((v) => (
          <g key={v}>
            <path d={`M${L} ${y(v)}H${W - R + 4}`} stroke="var(--grid)" />
            <text x={L - 8} y={y(v) + 5} textAnchor="end" fontSize="15" fill="currentColor">
              {mmss(v)}
            </text>
          </g>
        ))}
        {(['hold', 'urge'] as const).map((key) => {
          const pts = line(key);
          const color = key === 'hold' ? 'var(--c1)' : 'var(--c2)';
          const end = ends[key];
          return (
            <g key={key}>
              {pts.length > 1 && <path d={`M${pts.join('L')}`} fill="none" stroke={color} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />}
              {end !== null && (
                <>
                  <circle cx={x(last)} cy={end} r="5" fill={color} stroke="var(--cloth)" strokeWidth="2" />
                  <text x={W - R + 10} y={labels[key]! - 1} fontSize="15" fontWeight="700" fill="currentColor">
                    {key === 'hold' ? 'Hold' : 'First urge'}
                  </text>
                  <text x={W - R + 10} y={labels[key]! + 16} fontSize="15" fill="currentColor">
                    {mmss(last[key]!)}
                  </text>
                </>
              )}
            </g>
          );
        })}
        {chosen && (
          <>
            <path d={`M${x(chosen)} ${T}V${H - B}`} stroke="currentColor" strokeWidth="1.5" />
            <circle cx={x(chosen)} cy={y(chosen.hold)} r="6" fill="var(--c1)" stroke="var(--cloth)" strokeWidth="2" />
            {chosen.urge !== null && <circle cx={x(chosen)} cy={y(chosen.urge)} r="6" fill="var(--c2)" stroke="var(--cloth)" strokeWidth="2" />}
          </>
        )}
        {span > 0 && (
          <text x={L} y={H - 4} fontSize="15" fill="currentColor">
            {shortDate(first, now)}
          </text>
        )}
        <text x={W - R} y={H - 4} textAnchor="middle" fontSize="15" fill="currentColor">
          {shortDate(last.at, now)}
        </text>
      </svg>
    </>
  );
}

function summary(e: LogEntry): string {
  if (e.practice === 'best') return `Hold ${mmss(e.hold!)}${e.urge === null || e.urge === undefined ? '' : `, first urge ${mmss(e.urge)}`}`;
  if (!e.holds) return minShort(e.secs);
  const n = e.holds.length;
  const top = Math.max(...e.holds);
  const kind = e.practice === 'power' ? 'round' : 'hold';
  return `${n} ${kind}${n === 1 ? '' : 's'}, ${e.practice === 'co2' ? '' : 'up to '}${mmss(top)}`;
}

export function Log({ log, now }: { log: LogEntry[]; now: number }) {
  const points = testPoints(log);
  return (
    <div className="scr">
      <Header title="Log" back={home} />
      <main className="bd">
        <div className="patch cloth">
          {points.length ? (
            <Chart points={points} now={now} />
          ) : (
            <>
              <p className="big">Best-hold tests</p>
              <p className="sub">Your first test puts the first point here.</p>
            </>
          )}
        </div>
        {log.map((e) => (
          <button key={e.id} className={`patch ${e.practice === 'best' || e.holds ? 'mar' : 'och'}`} style={{ textAlign: 'left', paddingBlock: 13 }} onClick={() => go('log', e.id)}>
            <span className="row">
              <span className="disp t18">
                <Disp text={e.name || NAMES[e.practice]} />
              </span>
              <b style={{ whiteSpace: 'nowrap' }}>{shortDate(e.at, now)}</b>
            </span>
            <span className="sub" style={{ display: 'block' }}>
              {summary(e)}
            </span>
          </button>
        ))}
        {!log.length && (
          <div className="patch mar grow" style={{ display: 'grid', placeContent: 'center', justifyItems: 'center', textAlign: 'center', gap: 14 }}>
            <svg width="70" height="86" viewBox="0 0 70 86" aria-hidden="true" {...raw(lantern(35, 2, 62, 68, 5, false, 7, 1.4))} />
            <h2 className="disp" style={{ fontSize: '1.24rem' }}>
              No sessions yet
            </h2>
            <p style={{ maxWidth: 250 }}>Finish any practice and it shows up here.</p>
            <button className="cbtn saf" onClick={home} style={{ padding: '0 26px' }}>
              Pick a practice
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export function LogDetail({ entry, inUse, now }: { entry: LogEntry; inUse: boolean; now: number }) {
  const [asking, setAsking] = useState(false);
  const back = () => go('log');
  return (
    <>
      <div className="scr" inert={asking}>
        <Header title={entry.name || NAMES[entry.practice]} back={back} mood="calm" />
        <div className="bd">
          <div className="patch brick">
            <p className="big">{longDate(entry.at, now)}</p>
            <p className="sub">
              {time(entry.at)}, {minutes(entry.secs)}
            </p>
          </div>
          {entry.practice === 'best' && (
            <div className="patch mar">
              <Times urge={entry.urge ?? null} hold={entry.hold!} />
            </div>
          )}
          {entry.holds && (
            <div className="patch mar">
              <p className="big" style={{ marginBottom: 12 }}>
                {entry.holds.length === 1 ? 'Your hold' : `Your ${entry.holds.length} holds`}
              </p>
              <HoldLanterns times={entry.holds.map(mmss)} label={entry.holds.map(mmss).join(', ')} />
            </div>
          )}
          <div className="patch mar grow">
            {entry.practice === 'best' && <p>{!countsAsBest(entry) ? 'It stopped within 20 seconds, so it doesn’t change your tables.' : inUse ? 'Your tables use this test until you do a new one, or for 60 days.' : 'A newer test took over, or this one is over 60 days old.'}</p>}
            {entry.practice === 'power' && <p>These holds don’t count toward your best hold.</p>}
          </div>
        </div>
        <div className="cta">
          <button className="cbtn brick" onClick={() => setAsking(true)}>
            Delete this session
          </button>
        </div>
      </div>
      {asking && (
        <Sheet title="Delete this session?">
          <p>It’s gone for good, unless it’s in a backup.</p>
          <button className="go" onClick={() => void deleteSession(entry.id).then(back)}>
            Delete
          </button>
          <button className="cbtn brick" onClick={() => setAsking(false)}>
            Keep it
          </button>
        </Sheet>
      )}
    </>
  );
}

export const Missing = () => (
  <div className="scr">
    <Header title="Not here" back={() => go('log')} />
    <div className="bd">
      <div className="patch mar grow mid">
        <p className="big">That session isn’t in the log any more.</p>
      </div>
    </div>
    <Cta label="Open the log" onClick={() => go('log')} />
  </div>
);
