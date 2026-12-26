export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
/** Up to a minute as plain seconds, then m:ss. */
export const short = (sec: number) => (sec > 60 ? mmss(sec) : String(sec));

const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const date = (at: number, o: Intl.DateTimeFormatOptions) => new Date(at).toLocaleDateString('en-US', o);
export const shortDate = (at: number, now = Date.now()) =>
  date(at, { month: 'short', day: 'numeric', ...(new Date(at).getFullYear() !== new Date(now).getFullYear() ? { year: 'numeric' } : {}) });
export const longDate = (at: number, now = Date.now()) => (same(new Date(at), new Date(now)) ? 'Today' : date(at, { weekday: 'long', month: 'long', day: 'numeric' }));
export const time = (at: number) => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const minutes = (secs: number) => (secs < 60 ? `${Math.round(secs)} seconds` : secs < 90 ? '1 minute' : `${Math.round(secs / 60)} minutes`);
export const minShort = (secs: number) => (secs < 60 ? `${Math.round(secs)} s` : `${Math.round(secs / 60)} min`);
