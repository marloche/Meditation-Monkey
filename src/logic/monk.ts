// What the monk says and what his beads show. He only ever suggests calm practices: holds wait to be picked.
import { DEFAULTS, type CalmTimed, type LogEntry, type Practice } from '../types';

const DAY = 86_400_000;
export const STRING = 17; // beads on his necklace

type Part = 'morning' | 'day' | 'evening' | 'night';
export function partOfDay(at: number): Part {
  const h = new Date(at).getHours();
  return h < 5 || h >= 22 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'day' : 'evening';
}

const FIRST: Record<Part, CalmTimed> = { morning: 'box', day: 'long', evening: 'long', night: 'p478' };
const HELLO: Record<Part, string> = { morning: 'Good morning.', day: 'Hello.', evening: 'Good evening.', night: 'Still up?' };
/** What to offer after this practice, or null if it isn't a calm one with a set length. */
const calmOf = (p: Practice): CalmTimed | null => (p === 'sit' ? 'deep' : p in DEFAULTS.minutes ? (p as CalmTimed) : null);
const day = (at: number) => new Date(at).toDateString();

/** The calm practice you last did at this time of day, or a fixed one while there is nothing to go by. */
export function suggest(log: LogEntry[], now: number): CalmTimed {
  let last: LogEntry | null = null;
  for (const e of log) {
    if (calmOf(e.practice) && now - e.at < 30 * DAY && partOfDay(e.at) === partOfDay(now) && (!last || e.at > last.at)) last = e;
  }
  return (last && calmOf(last.practice)) ?? FIRST[partOfDay(now)];
}

const WORDS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const word = (n: number) => WORDS[n] ?? { 30: 'thirty', 40: 'forty', 45: 'forty-five', 50: 'fifty', 60: 'sixty' }[n] ?? String(n);
const up = (s: string) => s[0].toUpperCase() + s.slice(1);
const KIND: Partial<Record<Practice, string>> = { long: 'slow', box: 'steady', p478: 'soft', hum: 'humming', spiral: 'curly', deep: 'deep', sit: 'quiet' };

function stretch(p: Practice, minutes: number): string {
  const kind = KIND[p] ? `${KIND[p]} ` : '';
  return `${word(minutes)} ${kind}minute${minutes === 1 ? '' : 's'}`;
}

/** Never mentions days missed. */
export function greeting(log: LogEntry[], now: number, practice: CalmTimed, minutes: number): string {
  const hello = !log.length ? 'Hi, good to meet you.' : log.some((e) => day(e.at) === day(now)) ? 'Welcome back.' : HELLO[partOfDay(now)];
  return `${hello} ${up(stretch(practice, minutes))}?`;
}

/** Says what happened, not how well it went. */
export function farewell(e: LogEntry): string {
  if (e.practice === 'best') return 'That was your hold.';
  if (e.holds) {
    const what = e.practice === 'power' ? 'round' : 'hold';
    return `That was ${word(e.holds.length)} ${what}${e.holds.length === 1 ? '' : 's'}.`;
  }
  const minutes = Math.round(e.secs / 60);
  return minutes ? `That was ${stretch(e.practice, minutes)}.` : 'That was a short one.';
}

/** Days with any practice in the log. Length and holds make no difference. */
export const daysPracticed = (log: LogEntry[]) => new Set(log.map((e) => day(e.at))).size;

export const isFirstToday = (e: LogEntry, log: LogEntry[]) => !log.some((x) => x.id !== e.id && day(x.at) === day(e.at));

/** How often each bead was lit. A full string starts over in a new color, so a lit bead never goes dark. */
export const beads = (days: number) => Array.from({ length: STRING }, (_, i) => Math.floor(days / STRING) + (i < days % STRING ? 1 : 0));
