import { useEffect, useState } from 'react';

// Hash routing (#/log, #/before/co2): GitHub Pages only ever serves index.html, so reloads never 404.
const parse = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);

export function useRoute(): string[] {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const onChange = () => setRoute(parse());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export const href = (...parts: string[]) => `#/${parts.map(encodeURIComponent).join('/')}`;
export function go(...parts: string[]): void {
  location.hash = href(...parts);
}
/** Goes there without leaving the current page in the back history. */
export function swap(...parts: string[]): void {
  location.replace(href(...parts));
}
