import { useEffect, useRef, useState, type ReactNode } from 'react';
import { go, href } from '../router';
import { head, headerArt, lantern, type Mood } from './art';

/** Raw drawing code from art.ts. Never pass typed text here. */
export const raw = (svg: string) => ({ dangerouslySetInnerHTML: { __html: svg } });

/** Mochiy for words, the system font for digits. */
export function Disp({ text }: { text: string }) {
  return (
    <>
      {text.split(/([0-9₂-]*[0-9₂][0-9₂-]*)/).map((part, i) =>
        i % 2 ? (
          <span className="d" key={i}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

const ICONS = {
  practice: '<path d="M12 4a3 3 0 1 1 0 6a3 3 0 0 1 0-6zM5 20c0-2 3-2.5 5-3v-3.5a2 2 0 0 1 4 0V17c2 .5 5 1 5 3z"/>',
  log: '<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  back: '<path d="M15 5l-7 7l7 7"/>',
};
export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...raw(ICONS[name])} />
);

const GROVE = headerArt();
export function Header({ title, back, mood = 'awake', tall }: { title: string; back?: () => void; mood?: Mood; tall?: boolean }) {
  return (
    <header className={`hd ${back ? 'back-on' : ''} ${tall ? 'tall' : ''}`}>
      <svg className="grove" viewBox="0 0 375 320" aria-hidden="true" {...raw(GROVE)} />
      {back && (
        <button className="back" onClick={back} aria-label="Back">
          <Icon name="back" />
        </button>
      )}
      <svg className="monkhead" viewBox="-41 -39 82 70" aria-hidden="true" {...raw(head(mood))} />
      <h1 className="disp">
        <Disp text={title} />
      </h1>
    </header>
  );
}

export function Tabs({ on }: { on: 'practice' | 'log' | 'settings' }) {
  const tabs = [
    ['practice', 'Practice', href()],
    ['log', 'Log', href('log')],
    ['settings', 'Settings', href('settings')],
  ] as const;
  return (
    <nav className="tabs">
      {tabs.map(([key, name, to]) => (
        <a key={key} href={to} aria-current={on === key ? 'page' : undefined}>
          <Icon name={key} />
          {name}
        </a>
      ))}
    </nav>
  );
}

export const Remind = () => (
  <div className="patch brick str">
    <p className="big">Sit or lie down. Never in or near water, never while driving.</p>
  </div>
);

export function Cta(p: { label: string; onClick: () => void; off?: boolean; note?: string; second?: [string, () => void] }) {
  return (
    <div className="cta">
      {p.note && <p className="note">{p.note}</p>}
      <button className="go" onClick={p.onClick} disabled={p.off}>
        {p.label}
      </button>
      {p.second && (
        <button className="plain" onClick={p.second[1]}>
          {p.second[0]}
        </button>
      )}
    </div>
  );
}

/** `next(-1)` and `next(1)` give the new value, or null at the limit. */
export function Stepper({ label, text, next, onChange }: { label: string; text: string; next: (d: -1 | 1) => number | null; onChange: (v: number) => void }) {
  const button = (d: -1 | 1) => {
    const v = next(d);
    return (
      <button aria-label={`${label}: ${d < 0 ? 'less' : 'more'}`} disabled={v === null} onClick={() => v !== null && onChange(v)}>
        {d < 0 ? '−' : '+'}
      </button>
    );
  };
  return (
    <span className="step">
      {button(-1)}
      <b aria-live="polite">{text}</b>
      {button(1)}
    </span>
  );
}

/** Steps of 1 up to `fine`, then steps of 5, between `min` and `max`. */
export function bump(v: number, d: -1 | 1, min: number, max: number, fine = 20): number | null {
  const n = d > 0 ? (v < fine ? v + 1 : Math.floor(v / 5) * 5 + 5) : v <= fine ? v - 1 : Math.ceil(v / 5) * 5 - 5;
  const to = Math.min(max, Math.max(min, n));
  return to === v ? null : to;
}

export const Switch = ({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) => (
  <button className="sw" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />
);

export function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, name]) => (
        <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>
          {name}
        </button>
      ))}
    </div>
  );
}

export function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div className="sheetwrap">
      <div className="sheet patch mar chk" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box} style={{ outline: 0 }}>
        <h2 className="disp">
          <Disp text={title} />
        </h2>
        {children}
      </div>
    </div>
  );
}

/** Lanterns with a time under each, for finished holds. */
export function HoldLanterns({ holds, label }: { holds: string[]; label: string }) {
  const [svg] = useState(() => {
    const rows = Math.ceil(holds.length / 4);
    const art = holds
      .map((t, i) => {
        const x = 44 + (i % 4) * 84;
        const y = Math.floor(i / 4) * 112;
        return `${lantern(x, y + 4, 54, 56, 5, true, 6, 1.3)}<text x="${x}" y="${y + 94}" text-anchor="middle" font-size="18" font-weight="700" fill="currentColor">${t}</text>`;
      })
      .join('');
    return { h: rows * 112 - 8, art };
  });
  return <svg width="100%" viewBox={`0 0 339 ${svg.h}`} role="img" aria-label={label} style={{ display: 'block', maxWidth: 380 }} {...raw(svg.art)} />;
}

export const home = () => go();
