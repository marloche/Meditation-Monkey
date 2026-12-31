import type { Pattern } from './logic/rules';

export const PRACTICES = ['box', 'p478', 'long', 'hum', 'spiral', 'deep', 'sit', 'best', 'co2', 'o2', 'power', 'own'] as const;
export type Practice = (typeof PRACTICES)[number];
/** The silent sit became the deep sit. Old sessions keep their name, but no new ones start. */
export type Offered = Exclude<Practice, 'sit'>;

export const NAMES: Record<Practice, string> = {
  box: 'Box breathing',
  p478: '4-7-8',
  long: 'Long exhale',
  hum: 'Humming breath',
  spiral: 'Slow spiral',
  deep: 'Deep sit',
  sit: 'Silent sit',
  best: 'Best hold',
  co2: 'CO₂ table',
  o2: 'O₂ table',
  power: 'Power rounds',
  own: 'My own pattern',
};

/** One finished practice in the log. Times are in seconds, `at` is when it started. */
export interface LogEntry {
  id: string;
  practice: Practice;
  at: number;
  secs: number;
  /** Tables, power rounds and long custom holds: each finished hold. */
  holds?: number[];
  /** Best-hold test only. */
  hold?: number;
  urge?: number | null;
  /** Custom pattern only. */
  name?: string;
}

export type CalmTimed = 'box' | 'p478' | 'long' | 'hum' | 'spiral' | 'deep';

export interface OwnPattern {
  name: string;
  steps: Pattern;
  rounds: number;
  saved: boolean;
}

/** Tones to hum along with, in Hz. "From" means octaves down from the famous number, low enough to hum. No claims about what they do. */
export const HUMS = [
  [108, 'Low', '108 Hz, from 432'],
  [136.1, 'Om', '136 Hz'],
  [174, 'Solfeggio', '174 Hz'],
  [264, 'High', '264 Hz, from 528'],
] as const;
export type Hum = (typeof HUMS)[number][0];

export interface Settings {
  sound: boolean;
  guide: 'auto' | 'on' | 'off';
  color: 'auto' | 'dark' | 'light';
  /** Longest power round hold in seconds. */
  cap: number;
  minutes: Record<CalmTimed, number>;
  /** Minutes between bells in a deep sit. */
  bell: number;
  /** The tone of the humming breath, in Hz. */
  hum: Hum;
  own: OwnPattern;
}

export const DEFAULTS: Settings = {
  sound: true,
  guide: 'auto',
  color: 'auto',
  cap: 30,
  minutes: { box: 5, p478: 3, long: 3, hum: 3, spiral: 3, deep: 15 },
  bell: 5,
  hum: 108,
  own: { name: '', steps: [4, 4, 8, 0], rounds: 12, saved: false },
};
