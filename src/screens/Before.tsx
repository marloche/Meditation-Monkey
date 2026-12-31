import { useMemo, useState, type ReactNode } from 'react';
import type { State } from '../db/db';
import { buildPlan, planMinutes } from '../engine/plan';
import { mmss, shortDate, time } from '../logic/format';
import { co2Table, holdOpen, holdOpensAt, o2Table, type Round, type Test } from '../logic/rules';
import { live } from '../player/live';
import { go } from '../router';
import { Disp, Go, HoldLanterns, Icon, MonkPage, raw, Remind, Sheet, Switch } from '../ui/parts';

export type HoldPractice = 'best' | 'co2' | 'o2' | 'power';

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

const Sure = ({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) => (
  <div className="row sure">
    <b className="big">{label}</b>
    <Switch on={on} label={label} onChange={onChange} />
  </div>
);

/** The page before every hold: the safety line, what will happen, Start. The finer points open in a sheet. */
export function Before({ practice, state, best, days, from, now }: { practice: HoldPractice; state: State; best: Test | null; days: number; from: string; now: number }) {
  const [sure, setSure] = useState(false);
  const [more, setMore] = useState(false);
  const table = practice === 'co2' || practice === 'o2';
  const plan = useMemo(() => (table && !best ? null : buildPlan(practice, state.settings, best?.hold ?? null)), [table, practice, state.settings, best]);
  const open = holdOpen(state.lastHold, now);
  const today = state.lastHold !== null && new Date(state.lastHold).toDateString() === new Date(now).toDateString();
  const needsSure = practice === 'o2' || practice === 'power';
  const rows = table && best ? (practice === 'co2' ? co2Table(best.hold) : o2Table(best.hold)) : [];
  const length = plan ? planMinutes(plan) : 0;

  let body: ReactNode;
  let sheet: ReactNode = null;
  if (!plan) {
    body = (
      <>
        <p className="safe">Tables are built from your best hold.</p>
        <p>Do a best-hold test first. A test counts for 60 days.</p>
        <Go label="To the test" onClick={() => go('before', 'best')} />
      </>
    );
  } else {
    if (practice === 'co2')
      body = (
        <>
          <Remind />
          <Title text={`8 holds of ${mmss(rows[0].hold)}`}>The rests get shorter. {length} minutes.</Title>
          <HoldLanterns times={rows.map(() => '')} lit={false} label="" />
        </>
      );
    else if (practice === 'o2')
      body = (
        <>
          <Remind />
          <Title text={`8 holds, ${mmss(rows[0].hold)} to ${mmss(rows[7].hold)}`}>The rests stay the same. {length} minutes.</Title>
          <p className="big">Don’t do O₂ tables alone.</p>
          <Sure label="Someone is with me" on={sure} onChange={setSure} />
        </>
      );
    else if (practice === 'power')
      body = (
        <>
          <p className="safe">Fast breathing hides the urge to breathe. You can pass out with no warning.</p>
          <p className="big">Lie down. Never in or near water, never while driving. No nose clip.</p>
          <Title text="3 rounds">
            30 deep breaths, a relaxed exhale, then a hold of up to {state.settings.cap} seconds. {length} minutes.
          </Title>
          <Sure label="I’m lying down" on={sure} onChange={setSure} />
        </>
      );
    else
      body = (
        <>
          <Remind />
          <Title text="Tap twice">First when you want to breathe, then when you do. The second tap ends the hold.</Title>
          <p className="big">Stop when it gets unpleasant. This isn’t a test of your limit.</p>
        </>
      );
    body = (
      <>
        {body}
        {!open && <p className="big">{today ? 'Today’s hold is done. Next one tomorrow.' : `Holds open again at ${time(holdOpensAt(state.lastHold!))}.`}</p>}
        <Go label="Start" onClick={() => live.begin(plan)} off={!open || (needsSure && !sure)} />
        <button className="plain" onClick={() => setMore(true)}>
          {practice === 'best' ? 'How it works' : 'See every round'}
        </button>
      </>
    );
    sheet =
      practice === 'best' ? (
        <ul className="list">
          <li>2 minutes of easy breathing come first. Don’t breathe fast or deep.</li>
          <li>Tap when you first want to breathe. The app keeps that time.</li>
          <li>Tap again when you breathe. That ends the hold.</li>
          <li>Two quick taps stop it at any moment.</li>
          <li>A minute of quiet breaths closes it. Your tables then use this hold.</li>
        </ul>
      ) : practice === 'power' ? (
        <ul className="list">
          <li>2 minutes of easy breathing come first.</li>
          <li>30 deep breaths, with no pause between.</li>
          <li>A relaxed exhale, never forced, then a hold of up to {state.settings.cap} seconds. Tap to breathe sooner.</li>
          <li>One full breath, held for 15 seconds.</li>
          <li>This never counts toward your best hold.</li>
        </ul>
      ) : (
        <>
          <TablePlan
            rows={rows}
            label={practice === 'co2' ? `Eight holds of ${mmss(rows[0].hold)}. Rests go from 2:00 down to 0:30.` : `Eight holds from ${mmss(rows[0].hold)} to ${mmss(rows[7].hold)}. Rests are 2:00.`}
          />
          <p>2 minutes of easy breathing first, 1 after.</p>
          <p>
            {practice === 'co2' ? 'Half of' : 'Stops at 80% of'} your best hold: {mmss(best!.hold)} on {shortDate(best!.at, now)}.
          </p>
        </>
      );
  }

  return (
    <>
      <MonkPage
        panel
        days={days}
        hidden={more}
        corner={
          <button aria-label="Back" onClick={() => go(...(from ? [from] : []))}>
            <Icon name="back" />
          </button>
        }
      >
        {body}
      </MonkPage>
      {more && (
        <Sheet title={practice === 'best' ? 'How it works' : 'Every round'} onClose={() => setMore(false)}>
          {sheet}
          <Go label="OK" onClick={() => setMore(false)} />
        </Sheet>
      )}
    </>
  );
}

const Title = ({ text, children }: { text: string; children: ReactNode }) => (
  <div>
    <h1 className="disp">
      <Disp text={text} />
    </h1>
    <p>{children}</p>
  </div>
);
