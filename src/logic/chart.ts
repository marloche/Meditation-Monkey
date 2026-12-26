import type { LogEntry } from '../types';
import { countsAsBest } from './rules';

export interface Point {
  id: string;
  at: number;
  hold: number;
  urge: number | null;
}

export const testPoints = (log: LogEntry[]): Point[] =>
  log
    .filter(countsAsBest)
    .map((e) => ({ id: e.id, at: e.at, hold: e.hold!, urge: e.urge ?? null }))
    .sort((a, b) => a.at - b.at);

/** Round gridlines that hold every value, at most 5 of them. */
export function timeAxis(values: number[]): number[] {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const step = [10, 15, 30, 60, 120, 300, 600, 1200].find((s) => Math.ceil(hi / s) - Math.floor(lo / s) <= 4) ?? 3600;
  const from = Math.floor(lo / step) * step;
  const n = Math.max(1, Math.ceil(hi / step) - Math.floor(lo / step));
  return Array.from({ length: n + 1 }, (_, i) => from + i * step);
}
