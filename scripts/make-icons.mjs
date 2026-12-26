// Draws the app icon from the app's own monk and saves it as PNGs. Run it by hand after changing the drawing:
//   npm run icons
// It uses the Chrome installed on this PC (set CHROME to use another one). The PNGs are committed, so a build doesn't need it.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { head, HOME_BEADS } from '../src/ui/art.ts';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const COLORS = { fur: '#8b583a', furd: '#6c4028', skin: '#ffd9ab', robe: '#f3a51f', mar: '#7b1c2c', bead: '#5d1220' };
const paint = (svg) => svg.replace(/var\(--(\w+)\)/g, (_, k) => COLORS[k]);

// The Home drawing without the lantern, on its own bamboo. The box is 262 wide, centered on his face.
const joints = (x, w, ys) => ys.map((y) => `<rect x="${x - w / 2 - 3}" y="${y}" width="${w + 6}" height="7" rx="3.5" fill="#6d9f59"/>`).join('');
const art = paint(
  `<rect x="-100" y="-100" width="575" height="575" fill="#a9d08e"/><g fill="#86b571"><rect x="58" y="-100" width="26" height="575"/><rect x="292" y="-100" width="26" height="575"/></g>${joints(71, 26, [60, 170])}${joints(305, 26, [30, 132])}` +
    `<path d="M-60 420V300Q4 214 92 196Q187 178 283 196Q371 214 435 300V420Z" fill="var(--robe)"/><path d="M187 420V264L283 196Q371 214 435 300V420Z" fill="var(--fur)"/><path d="M96 195L330 306V420H200L58 206Z" fill="var(--mar)"/>` +
    `<g transform="translate(187.5 134) scale(2.3)">${head('calm')}</g><g transform="translate(0 6)">${HOME_BEADS}</g>`,
);
const svg = (pad = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${56.5 - pad} ${28 - pad} ${262 + 2 * pad} ${262 + 2 * pad}">${art}</svg>`;

const out = 'public/icons';
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/icon.svg`, svg().replace('>', '><clipPath id="r"><rect x="56.5" y="28" width="262" height="262" rx="58"/></clipPath><g clip-path="url(#r)">').replace('</svg>', '</g></svg>'));

const tmp = mkdtempSync(join(tmpdir(), 'mm-icons-'));
try {
  for (const [name, size, pad] of [['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable-512', 512, 32], ['apple-touch-icon', 180, 0]]) {
    const page = join(tmp, `${name}.html`);
    writeFileSync(page, `<!doctype html><style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(pad)}`);
    execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${join(tmp, 'profile')}`, `--window-size=${size},${size}`, `--screenshot=${join(process.cwd(), out, `${name}.png`)}`, pathToFileURL(page).href], { stdio: 'ignore' });
  }
} finally {
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(`icons written to ${out}`);
