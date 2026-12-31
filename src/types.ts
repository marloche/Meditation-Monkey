import type { Pattern } from './logic/rules';

export const PRACTICES = ['box', 'p478', 'long', 'hum', 'spiral', 'deep', 'sit', 'best', 'co2', 'o2', 'power', 'own'] as const;
export type Practice = (typeof PRACTICES)[number];
/** What can be started. The log and backups know more names, so they stay readable when a practice comes or goes. */
export type Offered = Exclude<Practice, 'hum' | 'spiral' | 'deep'>;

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

export type CalmTimed = 'box' | 'p478' | 'long' | 'sit';

export interface OwnPattern {
  name: string;
  steps: Pattern;
  rounds: number;
  saved: boolean;
}

export interface Settings {
  sound: boolean;
  guide: 'auto' | 'on' | 'off';
  color: 'auto' | 'dark' | 'light';
  /** Longest power round hold in seconds. */
  cap: number;
  minutes: Record<CalmTimed, number>;
  /** Minutes between bells in a silent sit. */
  bell: number;
  own: OwnPattern;
}

export const DEFAULTS: Settings = {
  sound: true,
  guide: 'auto',
  color: 'auto',
  cap: 30,
  minutes: { box: 5, p478: 3, long: 3, sit: 10 },
  bell: 5,
  own: { name: '', steps: [4, 4, 8, 0], rounds: 12, saved: false },
};
