// The drawings from the signed-off mockup, as SVG strings. Colors are CSS variables, so dark mode needs no second copy.
// Only fixed content goes in here, never text the user typed.

export type Mood = 'calm' | 'awake' | 'puff' | 'out' | 'hum';

const INK = '#2a140c';

function face(m: Mood): string {
  const eyes =
    m === 'awake'
      ? `<g fill="${INK}" stroke="none"><circle cx="-10" cy="-4" r="3.5"/><circle cx="10" cy="-4" r="3.5"/><g fill="#fff"><circle cx="-8.8" cy="-5.3" r="1.2"/><circle cx="11.2" cy="-5.3" r="1.2"/></g></g>`
      : `<path d="M-15 -4q5 5 10 0M5 -4q5 5 10 0"/>`;
  const mouth = {
    calm: `<path d="M-5 11q5 4 10 0"/>`,
    hum: `<path d="M-5 11q5 4 10 0"/>`,
    awake: `<path d="M-6 10q6 6 12 0"/>`,
    puff: `<path d="M-3.5 10.5q3.5 3 7 0"/>`,
    out: `<ellipse cx="0" cy="12.5" rx="3.2" ry="3.8" fill="${INK}" stroke="none"/>`,
  }[m];
  const cheeks =
    m === 'puff'
      ? `<g stroke="none"><circle cx="-18" cy="9" r="10" fill="var(--skin)"/><circle cx="18" cy="9" r="10" fill="var(--skin)"/><circle cx="-19" cy="9" r="5" fill="#f08a6c" opacity=".75"/><circle cx="19" cy="9" r="5" fill="#f08a6c" opacity=".75"/></g>`
      : `<g stroke="none" fill="#f08a6c" opacity=".55"><circle cx="-17" cy="5" r="4"/><circle cx="17" cy="5" r="4"/></g>`;
  return `<g fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round">${cheeks}${eyes}<g fill="${INK}" stroke="none"><circle cx="-2" cy="4.5" r="1.3"/><circle cx="2" cy="4.5" r="1.3"/></g>${mouth}</g>`;
}

export const head = (m: Mood) =>
  `<g fill="var(--fur)"><circle cx="-29" cy="2" r="11"/><circle cx="29" cy="2" r="11"/></g><g fill="var(--skin)"><circle cx="-29" cy="2" r="6"/><circle cx="29" cy="2" r="6"/></g><ellipse rx="30" ry="28" fill="var(--fur)"/><path d="M-6 -27q2 -9 7 -9q-3 4 0 5q4 -3 7 -1q-4 1 -4 5z" fill="var(--furd)"/><circle cx="-10" cy="-3" r="13" fill="var(--skin)"/><circle cx="10" cy="-3" r="13" fill="var(--skin)"/><ellipse cy="9" rx="19" ry="13" fill="var(--skin)"/>${face(m)}`;

const at = (x: number, y: number, s: number, c: string) => `<g transform="translate(${x} ${y}) scale(${s})">${c}</g>`;

let uid = 0;
export function lantern(cx: number, top: number, w: number, h: number, folds: number, lit: boolean, cap = 4, line = 1): string {
  const id = `lantern${uid++}`;
  const b = h / folds;
  const cw = w * 0.6;
  const [edge, mid] = lit ? ['--lit-e', '--lit'] : ['--dim-e', '--dim'];
  let s = `<defs><linearGradient id="${id}"><stop offset="0" stop-color="var(${edge})"/><stop offset=".5" stop-color="var(${mid})"/><stop offset="1" stop-color="var(${edge})"/></linearGradient></defs>`;
  for (let i = 0; i < folds; i++) {
    const ww = w * (0.8 + 0.2 * Math.sin((Math.PI * (i + 0.5)) / folds));
    s += `<rect x="${(cx - ww / 2).toFixed(1)}" y="${(top + cap + i * b).toFixed(1)}" width="${ww.toFixed(1)}" height="${(b + 0.5).toFixed(1)}" rx="${Math.min(b / 2, 7)}" fill="url(#${id})" stroke="${lit ? '#a32c12' : '#2a0d08'}" stroke-width="${line}"/>`;
  }
  return `${s}<rect x="${cx - cw / 2}" y="${top}" width="${cw}" height="${cap}" rx="2" fill="#1d0f0b"/><rect x="${cx - cw / 2}" y="${top + cap + h}" width="${cw}" height="${cap}" rx="2" fill="#1d0f0b"/>`;
}

export const bead = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}" stroke="#1c060a" stroke-opacity=".4"/><circle cx="${(x - r * 0.3).toFixed(1)}" cy="${(y - r * 0.35).toFixed(1)}" r="${r * 0.24}" fill="#fff" opacity=".55"/>`;

type Stalk = [x: number, width: number];
function grove(stalks: Stalk[], y0: number, y1: number, x0: number, x1: number, leaves: string): string {
  let s = `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="var(--back)"/>`;
  stalks.forEach(([x, w], i) => {
    s += `<rect x="${x - w / 2}" y="${y0}" width="${w}" height="${y1 - y0}" fill="var(--stalk)"/>`;
    for (let y = y0 + ((30 + i * 23 - y0) % 78); y < y1; y += 78) s += `<rect x="${x - w / 2 - 2}" y="${y}" width="${w + 4}" height="5" rx="2.5" fill="var(--stalkd)"/>`;
  });
  return `${s}<g fill="var(--stalkd)">${leaves}</g>`;
}
const leaf = (x: number, y: number, turn: number, k = 1) => `<path transform="translate(${x} ${y}) rotate(${turn}) scale(${k})" d="M0 0q26 -14 42 4q-24 12 -42 -4z"/>`;
const LEAVES = leaf(66, 78, 0) + leaf(64, 80, 48, 0.8) + leaf(310, 108, 184);
const WIDE: Stalk[] = [[14, 20], [58, 14], [318, 14], [352, 22], [-46, 16], [418, 16], [-100, 22], [470, 22]];

/** Behind the small headers. Drawn from the top, and the stalks stay clear of the title. */
export const headerArt = () => grove([[8, 18], [262, 14], [356, 22]], 0, 320, 0, 375, leaf(256, 62, 188) + leaf(254, 64, 150, 0.8) + leaf(270, 58, -24, 0.8));

/** For the app icon. */
export const HOME_BEADS = Array.from({ length: 17 }, (_, i) => {
  const a = (Math.PI * i) / 16;
  return bead(187.5 - 66 * Math.cos(a), 198 + 42 * Math.sin(a), 6.5, 'var(--bead)');
}).join('');

/* ---------- the player ---------- */

const CX = 187.5;
const CY = 438;
const HEMP = 'M14 0V48M0 8L28 40M28 8L0 40M0 8V40M28 8V40M0 8L14 0L28 8M0 40L14 48L28 40M0 24H28';
const HEM = 'M176 238C120 300 40 420 60 560Q90 640 187 640T330 560L385 520';
const ROBE = 'M-10 820C-14 420 10 292 92 254Q140 238 176 238C120 300 40 420 60 560Q90 640 187 640T330 560L385 520V820Z';

export type Tone = 'on' | 'off' | 'gold' | 'urge';
const TONE: Record<Tone, string> = { on: 'var(--bead)', off: 'var(--bead-off)', gold: 'var(--bead-gold)', urge: '#ff8a3c' };

export interface Units {
  n: number;
  past: number;
  now: boolean;
}

export interface Scene {
  mood: Mood;
  /** How full the belly is, 0 to 1. */
  level: number;
  beads: Tone[];
  units: Units | null;
  /** Slow spiral: his tail, 0 loose to 1 wound up. */
  tail: number | null;
  /** Humming: how far the bee is round the belly, 0 to 1, and its wings. */
  bee: { at: number; flap: number } | null;
  /** Deep sit: seconds since the fireflies came out. */
  flies: number | null;
  /** Evening colors, also in light mode. */
  dusk: boolean;
}

function unitArt(u: Units | null): string {
  if (!u) return '';
  const gap = Math.min(44, 320 / u.n);
  const x0 = CX - (gap * (u.n - 1)) / 2;
  let s = `<path d="M${x0 - 26} 678Q187 692 ${x0 + gap * (u.n - 1) + 26} 678" fill="none" stroke="var(--thr2)" stroke-width="2.5"/>`;
  for (let i = 0; i < u.n; i++) {
    const x = x0 + i * gap;
    if (i === u.past && u.now) s += `<rect x="${x - 17}" y="683" width="34" height="38" rx="9" fill="none" stroke="#ffc45a" stroke-width="3"/>`;
    s += lantern(x, 686, Math.min(25, gap * 0.8), 23, 3, i < u.past);
  }
  return s;
}

const PUFF = `<g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"><path d="M222 204q12 -5 22 0"/><path d="M224 213q14 -2 26 4"/></g>`;

const HUM = `<path d="M206 206q7 -4 13 0t13 0M208 215q6 -4 11 0t11 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".85"/>`;
const MOUTH: Partial<Record<Mood, string>> = { out: PUFF, hum: HUM };

const BEE =
  `<g data-k="wings" fill="#fff" fill-opacity=".85" stroke="${INK}" stroke-width="1.4"><ellipse cx="-4" cy="-9" rx="7" ry="10" transform="rotate(-24 -4 -9)"/><ellipse cx="6" cy="-9" rx="7" ry="10" transform="rotate(16 6 -9)"/></g>` +
  `<ellipse rx="17" ry="12.5" fill="#ffc93c" stroke="${INK}" stroke-width="2"/><path d="M-6 -11.5q-4 11.5 0 23M2 -12.3q-4 12.3 0 24.6" stroke="${INK}" stroke-width="4.5" fill="none"/><circle cx="10.5" cy="-2.5" r="2.2" fill="${INK}"/><path d="M8 4q3 2.5 5.5 .5" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/><circle cx="7" cy="2.5" r="2.2" fill="#f08a6c" opacity=".8"/>`;

/** Where the fireflies float. They keep clear of his face, the title and the number. */
const FLIES = [[36, 128], [86, 84], [292, 72], [346, 176], [24, 246], [322, 262], [58, 330], [350, 352], [266, 44], [112, 42]];
const FLY = '<circle r="15" fill="#ffd96a" opacity=".24"/><circle r="8" fill="#ffe28a" opacity=".55"/><circle r="4" fill="#fff6cf"/>';

/** The tail winds up from the tip, like a real one. These numbers keep it clear of his ear and the screen edge. */
function tailPath(wound: number): string {
  const parts = 90;
  const step = (290 + 120 * wound) / parts;
  const straight = 0.46;
  const turn = 2 * Math.PI * (0.75 + 1.5 * wound);
  let x = 346;
  let y = 352;
  let a = -Math.PI / 2 + 0.18;
  let d = `M${x} ${y}`;
  for (let i = 0; i < parts; i++) {
    const u = i / parts;
    const v = Math.max(0, (u - straight) / (1 - straight));
    a -= u < straight ? 0.004 : (turn * (1.4 + 1.6 * v * v)) / (1.4 + 1.6 / 3) / (parts * (1 - straight));
    x += Math.cos(a) * step;
    y += Math.sin(a) * step;
    d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

/** Draws the monk once, then returns a function that only moves what changed. Runs every frame, so it stays light. */
export function mountScene(svg: SVGSVGElement): (s: Scene) => void {
  svg.innerHTML =
    `<defs><pattern id="hemp" width="28" height="48" patternUnits="userSpaceOnUse"><path d="${HEMP}" fill="none" stroke="#fff" stroke-width="1.3" opacity=".14"/></pattern></defs>` +
    grove(WIDE, -200, 760, -140, 515, LEAVES) +
    `<g data-k="tail" fill="none" stroke-linecap="round" stroke-linejoin="round" display="none"><path stroke="var(--furd)" stroke-width="16"/><path stroke="var(--fur)" stroke-width="11.5"/></g>` +
    `<path d="M-10 700C-14 420 10 292 92 254Q187 226 283 254C365 292 389 420 385 700V830H-10Z" fill="var(--fur)"/><path d="${ROBE}" fill="var(--robe)"/><path d="${ROBE}" fill="url(#hemp)"/><path d="${HEM}" fill="none" stroke="var(--mar)" stroke-width="22"/><path d="${HEM}" fill="none" stroke="var(--thr)" stroke-width="2" stroke-dasharray="8 6" stroke-linecap="round"/>` +
    `<ellipse data-k="shade" cx="${CX}" cy="${CY + 6}" opacity=".16"/><ellipse data-k="belly" cx="${CX}" cy="${CY}" fill="var(--belly)"/><path data-k="crease" fill="none" stroke="var(--bellyd)" stroke-width="5" stroke-linecap="round"/><g data-k="beads"></g>` +
    `<path d="M-140 830V690H-10V676Q60 622 187 640T385 676V690H515V830Z" fill="var(--mar)"/><path d="M-140 700H-6V690Q60 638 187 655T381 690V700H515" fill="none" stroke="var(--thr)" stroke-width="2" stroke-dasharray="8 6" stroke-linecap="round" opacity=".7"/>` +
    `<g data-k="head"></g><g data-k="units"></g><g data-k="flies" display="none">${`<g>${FLY}</g>`.repeat(FLIES.length)}</g><g data-k="bee" display="none">${BEE}</g>`;
  const part = <T extends SVGElement>(k: string) => svg.querySelector(`[data-k="${k}"]`) as T;
  const [shade, belly, crease, ring, face, units, tail, flies, bee, wings] = ['shade', 'belly', 'crease', 'beads', 'head', 'units', 'tail', 'flies', 'bee', 'wings'].map(part);
  const show = (g: SVGElement, on: boolean) => (on ? g.removeAttribute('display') : g.setAttribute('display', 'none'));
  let beads: SVGGElement[] = [];
  let tones: Tone[] = [];
  let mood: Mood | '' = '';
  let unitKey = '-';
  let size = -1;
  let wound = -1;

  return (s) => {
    show(tail, s.tail !== null);
    if (s.tail !== null && Math.abs(s.tail - wound) >= 0.0005) {
      wound = s.tail;
      const d = tailPath(wound);
      for (const p of tail.children) p.setAttribute('d', d);
    }
    show(flies, s.flies !== null);
    if (s.flies !== null) {
      const t = s.flies;
      flies.setAttribute('opacity', Math.min(1, t / 2.5).toFixed(2));
      FLIES.forEach(([x, y], i) => {
        const a = t * 0.35 + i * 2.1;
        const fly = flies.children[i];
        fly.setAttribute('transform', `translate(${(x + 7 * Math.sin(a)).toFixed(1)} ${(y + 6 * Math.cos(a * 1.3)).toFixed(1)})`);
        fly.setAttribute('opacity', (0.78 + 0.22 * Math.sin(t * 0.8 + i * 1.7)).toFixed(2));
      });
    }
    show(bee, s.bee !== null);
    if (s.bee) {
      const { at: far, flap } = s.bee;
      const a = -Math.PI / 2 + 2 * Math.PI * far;
      const x = CX + (127 + 30 * s.level) * Math.cos(a);
      const y = CY + (123 + 34 * s.level) * Math.sin(a) - 4 + 2 * flap;
      const back = far > 0.25 && far < 0.75; // it looks where it flies
      bee.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${back ? -1.25 : 1.25} 1.25)`);
      wings.setAttribute('transform', `translate(0 -5) scale(1 ${(1 - 0.35 * flap).toFixed(2)})`);
    }
    if (s.mood !== mood) {
      mood = s.mood;
      face.innerHTML = at(CX, 176, 2.05, head(mood)) + (MOUTH[mood] ?? '');
    }
    const key = s.units ? `${s.units.n}/${s.units.past}/${s.units.now}` : '';
    if (key !== unitKey) {
      unitKey = key;
      units.innerHTML = unitArt(s.units);
    }
    const n = s.beads.length;
    if (n !== beads.length) {
      ring.innerHTML = s.beads.map(() => `<g>${bead(0, 0, n > 26 ? 7.5 : 8.5, TONE.off)}</g>`).join('');
      beads = [...ring.children] as SVGGElement[];
      tones = [];
      size = -1;
    }
    s.beads.forEach((t, i) => {
      if (t === tones[i]) return;
      tones[i] = t;
      beads[i].firstElementChild!.setAttribute('fill', TONE[t]);
    });
    if (Math.abs(s.level - size) < 0.0005) return;
    size = s.level;
    const rx = 112 + 30 * size;
    const ry = 108 + 34 * size;
    belly.setAttribute('rx', rx.toFixed(1));
    belly.setAttribute('ry', ry.toFixed(1));
    shade.setAttribute('rx', (rx + 4).toFixed(1));
    shade.setAttribute('ry', (ry + 2).toFixed(1));
    crease.setAttribute('d', `M${(CX - rx * 0.62).toFixed(1)} ${(CY + ry * 0.72).toFixed(1)}Q${CX} ${(CY + ry * 1.02).toFixed(1)} ${(CX + rx * 0.62).toFixed(1)} ${(CY + ry * 0.72).toFixed(1)}`);
    beads.forEach((b, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * (i + 0.5)) / n;
      b.setAttribute('transform', `translate(${(CX + (rx + 15) * Math.cos(a)).toFixed(1)} ${(CY + (ry + 15) * Math.sin(a)).toFixed(1)})`);
    });
  };
}

/* ---------- the big monk on Home, Done and before a hold ---------- */

const SHOULDERS = 'M-400 2200V640Q-140 500 -90 440Q-40 320 74 288Q187 262 301 288Q415 320 465 440Q515 500 775 640V2200Z';
const BEADS = ['var(--bead)', 'var(--bead-gold)', '#8fd0a0', '#ffc45a'];
/** 0 is unlit. After that a bead changes color every time it is lit again. */
const beadColor = (times: number) => (times ? BEADS[1 + ((times - 1) % 3)] : BEADS[0]);

/** `lantern` is lit while today's hold is open, or null for no lantern. */
export function monkArt(mood: Mood, beads: number[], lit: boolean | null): string {
  const string = beads
    .map((times, i) => {
      const a = (Math.PI * i) / (beads.length - 1);
      return bead(CX - 88 * Math.cos(a), 292 + 54 * Math.sin(a), 8, beadColor(times));
    })
    .join('');
  return (
    `<defs><pattern id="weave" width="28" height="48" patternUnits="userSpaceOnUse"><path d="${HEMP}" fill="none" stroke="#fff" stroke-width="1.3" opacity=".09"/></pattern></defs>` +
    grove(WIDE, -200, 520, -140, 515, LEAVES) +
    (lit === null ? '' : `<path d="M381 112L330 118Q318 120 308 115M338 117v18" fill="none" stroke="var(--rope)" stroke-width="3.5" stroke-linecap="round"/>${lantern(338, 133, 48, 54, 5, lit, 6, 1.4)}`) +
    `<path d="${SHOULDERS}" fill="var(--saf)"/><path d="${SHOULDERS}" fill="url(#weave)"/><path d="M150 318L301 288Q435 320 515 470V440Z" fill="var(--fur)"/><path d="M78 286L515 410V462L36 304Q56 292 78 286Z" fill="var(--mar)"/>` +
    at(CX, 205, 2.7, head(mood)) +
    string
  );
}
