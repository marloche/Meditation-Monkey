import { useEffect } from 'react';
import { sounds } from './audio/sounds';
import { allSessions, readState } from './db/db';
import { daysPracticed, isFirstToday } from './logic/monk';
import { currentBest } from './logic/rules';
import { live } from './player/live';
import { Player } from './player/Player';
import { go, swap, useRoute } from './router';
import { Before, type HoldPractice } from './screens/Before';
import { Done } from './screens/Done';
import { Holds } from './screens/Holds';
import { Home } from './screens/Home';
import { Log, LogDetail, Missing } from './screens/Log';
import { More } from './screens/More';
import { Own } from './screens/Own';
import { Safety } from './screens/Safety';
import { Settings } from './screens/Settings';
import { useLive, useMedia, useNow } from './ui/hooks';
import { UpdateToast } from './ui/UpdateToast';

export function App() {
  const [page = '', arg = '', from = ''] = useRoute();
  const state = useLive(readState);
  const log = useLive(allSessions);
  const now = useNow();
  const phoneDark = useMedia('(prefers-color-scheme: dark)');
  const phoneStill = useMedia('(prefers-reduced-motion: reduce)');

  const color = state?.settings.color ?? 'auto';
  const dark = color === 'dark' || (color === 'auto' && phoneDark);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#12231a' : '#bcd9a6');
  }, [dark]);

  const sound = state?.settings.sound ?? true;
  useEffect(() => void (sounds.muted = !sound), [sound]);

  // Swiping back out of a session counts as leaving it: it pauses and waits for an answer.
  useEffect(() => {
    if (live.get()) {
      if (page !== 'play') {
        live.dispatch('leave');
        go('play');
      }
    } else if (page === 'play') swap();
  }, [page]);

  const screen = () => {
    if (!state || !log) return null;
    if (page === 'play') return <Player moving={state.settings.guide === 'on' || (state.settings.guide === 'auto' && !phoneStill)} />;
    if (state.safety === null) return <Safety again={false} />;
    const best = currentBest(log, now);
    const days = daysPracticed(log);
    const entry = log.find((e) => e.id === arg);
    switch (page) {
      case 'before':
        if (arg === 'own') return <Own state={state} best={best?.hold ?? null} now={now} />;
        if (['best', 'co2', 'o2', 'power'].includes(arg)) return <Before key={arg} practice={arg as HoldPractice} state={state} best={best} days={days} from={from} now={now} />;
        break;
      case 'more':
        return <More state={state} best={best?.hold ?? null} now={now} />;
      case 'holds':
        return <Holds state={state} best={best?.hold ?? null} now={now} />;
      case 'done':
        return entry ? <Done entry={entry} days={days} fresh={isFirstToday(entry, log)} /> : <Missing />;
      case 'log':
        if (!arg) return <Log log={log} now={now} />;
        return entry ? <LogDetail entry={entry} inUse={best?.at === entry.at} now={now} /> : <Missing />;
      case 'settings':
        return <Settings state={state} sessions={log.length} now={now} />;
      case 'safety':
        return <Safety again />;
    }
    return <Home state={state} log={log} days={days} best={best?.hold ?? null} now={now} />;
  };
  return (
    <>
      {screen()}
      <UpdateToast hidden={!state?.safety || !['', 'log', 'settings'].includes(page)} />
    </>
  );
}
