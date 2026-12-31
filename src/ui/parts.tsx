import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { beads } from '../logic/monk';
import { go } from '../router';
import { head, headerArt, lantern, monkArt, type Mood } from './art';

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
  log: '<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  back: '<path d="M15 5l-7 7l7 7"/>',
  next: '<path d="M9 5l7 7l-7 7"/>',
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

const HAIR = 106; // heights in the 375 x 812 drawing
const CHIN = 322;
const BEADS_END = 366;

/** Moves the monk up, and shrinks him if that isn't enough, so long texts never cover his face, beads or sash. */
function makeRoom(svg: SVGSVGElement, corner: HTMLElement, words: HTMLElement, panel: boolean) {
  const { width, height } = svg.parentElement!.getBoundingClientRect();
  const scale = Math.min(width / 375, height / 812);
  const y = (at: number) => height - (812 - at) * scale;
  let low = CHIN;
  let limit = words.offsetTop;
  const title = words.querySelector('h1');
  if (!panel && title) {
    const text = document.createRange();
    text.selectNodeContents(title);
    const first = text.getClientRects();
    const right = Math.max(...Array.from(first, (r) => r.right)) - svg.parentElement!.getBoundingClientRect().left;
    limit = first[0] ? title.offsetTop + words.offsetTop : limit;
    // The sash falls to the right, so a wide title needs more room.
    low = Math.max(BEADS_END, 304 + ((right - width / 2) / scale + 187.5 - 36) * 0.33 + 4);
  }
  const top = corner.offsetTop + 2;
  let k = 1;
  let up = Math.max(0, y(low) - limit);
  if (up > 0 && y(HAIR) - up < top) {
    k = Math.max(0.4, (limit - top) / ((low - HAIR) * scale));
    up = 0;
  }
  // Scaling keeps the low point where the words begin.
  svg.style.transform = k < 1 ? `translateY(${limit - y(low) * k}px) scale(${k})` : up ? `translateY(${-up}px)` : '';
}

/** The big monk, with words and buttons on his robe. `panel` puts them on dark red cloth, for holds. */
export function MonkPage(p: { mood?: Mood; days: number; lit?: boolean | null; corner?: ReactNode; panel?: boolean; hidden?: boolean; children: ReactNode }) {
  const { mood = 'awake', days, lit = null } = p;
  const art = useMemo(() => monkArt(mood, beads(days), lit), [mood, days, lit]);
  const svg = useRef<SVGSVGElement>(null);
  const corner = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const fit = () => makeRoom(svg.current!, corner.current!, words.current!, !!p.panel);
    fit();
    void document.fonts?.ready.then(() => svg.current && fit());
    const watch = new ResizeObserver(fit);
    watch.observe(words.current!);
    watch.observe(corner.current!.parentElement!);
    return () => watch.disconnect();
  }, [p.panel]);
  return (
    <div className="scr monk" inert={p.hidden}>
      <svg ref={svg} className="monk-art" viewBox="0 0 375 812" preserveAspectRatio="xMidYMax meet" aria-hidden="true" {...raw(art)} />
      <div className="corner" ref={corner}>
        {p.corner}
      </div>
      <main className={p.panel ? 'panel' : 'ask'} ref={words}>
        {p.children}
      </main>
    </div>
  );
}

export const Remind = () => <p className="safe">Sit or lie down. Never in or near water, never while driving.</p>;

/** The lantern button. `under` says what it starts. */
export const Go = ({ label, under, onClick, off }: { label: string; under?: string; onClick: () => void; off?: boolean }) => (
  <button className="go" onClick={onClick} disabled={off}>
    {label}
    {under && <span>{under}</span>}
  </button>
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

/** With `onClose`, a tap beside the sheet closes it too. */
export function Sheet({ title, onClose, children }: { title: string; onClose?: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div className="sheetwrap" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box} style={{ outline: 0 }}>
        <h2 className="disp">
          <Disp text={title} />
        </h2>
        {children}
      </div>
    </div>
  );
}

/** Lanterns with a time under each, eight in a row. */
export function HoldLanterns({ times, lit = true, label }: { times: string[]; lit?: boolean; label: string }) {
  const art = useMemo(
    () =>
      times
        .map((t, i) => {
          const x = 21 + (i % 8) * 41.3;
          const y = Math.floor(i / 8) * 64;
          return `${lantern(x, y + 1, 29, 31, 4, lit, 4, 1.1)}${t ? `<text x="${x}" y="${y + 57}" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor">${t}</text>` : ''}`;
        })
        .join(''),
    [times, lit],
  );
  const rows = Math.ceil(times.length / 8);
  return <svg width="100%" viewBox={`0 0 331 ${rows * 64 - (times[0] ? 0 : 23)}`} role="img" aria-label={label} style={{ display: 'block', maxWidth: 380 }} {...raw(art)} />;
}

export const home = () => go();
