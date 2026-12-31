import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { dueCues } from '../audio/cues';
import { sounds } from '../audio/sounds';
import { NAMES } from '../types';
import { mountScene } from '../ui/art';
import { Disp, Icon, Sheet } from '../ui/parts';
import { live } from './live';
import { view, type View } from './view';
import { useWakeLock } from './wakeLock';

const LOOKAHEAD_MS = 200;
const TIMER_MS = 50;

export function Player({ moving }: { moving: boolean }) {
  const s = useSyncExternalStore(live.subscribe, live.get);
  const svg = useRef<SVGSVGElement>(null);
  const [shown, setShown] = useState<View | null>(() => (s ? view(s, s.status === 'paused' ? s.startedAt + s.elapsed : Date.now(), moving) : null));
  const running = s?.status === 'running';
  const wake = useWakeLock(!!running);

  useEffect(() => {
    const draw = mountScene(svg.current!);
    const played = new Set<string>();
    let key = '';
    let frame = 0;

    // The timer keeps time and sound going, the frame loop only draws.
    const beat = () => {
      live.dispatch('tick');
      const now = live.get();
      if (!now) return;
      const t = Date.now();
      for (const c of dueCues(now, t, LOOKAHEAD_MS, played)) if (sounds.play(c.sound, c.when, c.len, c.vol, c.hz)) played.add(c.key);
    };
    const paint = () => {
      const now = live.get();
      if (now && now.status !== 'done') {
        const v = view(now, now.status === 'paused' ? now.startedAt + now.elapsed : Date.now(), moving);
        draw(v);
        const k = [v.word, v.num, v.label, v.hint, v.tap].join('|');
        if (k !== key) {
          key = k;
          setShown(v);
        }
      }
      frame = requestAnimationFrame(paint);
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') live.dispatch('leave');
    };
    const leave = () => live.dispatch('leave');

    beat();
    paint();
    const timer = setInterval(beat, TIMER_MS);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', leave);
    return () => {
      clearInterval(timer);
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', leave);
    };
  }, [moving]);

  if (!s || !shown) return <div className="player" />;
  const paused = s.status === 'paused';
  const { practice, name } = s.plan;
  const thing = practice === 'co2' || practice === 'o2' ? 'hold' : 'round';
  const size = shown.num.length > 4 ? 'l5' : shown.num.length > 3 ? 'l4' : '';
  // Only worth saying before the first hold, while there is time to change it.
  const warn = wake === 'refused' && (s.steps[s.i].kind === 'ease' || s.steps[s.i].kind === 'ready');
  const lock = 'Your screen may lock. Set Auto-Lock to Never.';
  // A deep sit opens with its own safety line, so there the warning takes the other line.
  const [label, hint] = !warn ? [shown.label, shown.hint] : practice === 'deep' ? [lock, shown.hint] : [shown.label, lock];

  return (
    <div className={`player ${shown.dusk ? 'dusk' : ''} ${moving ? 'moves' : ''}`}>
      <div inert={paused} style={{ position: 'absolute', inset: 0 }}>
        <div className="stage">
          <svg ref={svg} viewBox="0 0 375 812" aria-hidden="true" />
          <div className="words">
            <div className={`word disp ${shown.word.length > 5 ? 'long' : ''}`} aria-live="polite">
              {shown.word}
            </div>
            <div className={`num ${size}`}>{shown.num}</div>
          </div>
          <div className="low">
            {label}
            <small>{hint}</small>
          </div>
        </div>
        <div className="top">
          <button aria-label="Stop" onClick={() => live.dispatch('pause')}>
            <Icon name="x" />
          </button>
          <span>
            <Disp text={name || NAMES[practice]} />
          </span>
          <button aria-label="Pause" onClick={() => live.dispatch('pause')}>
            <Icon name="pause" />
          </button>
        </div>
        {shown.tap && <button className="tapall" aria-label={shown.tap} onPointerDown={() => live.dispatch('tap')} onClick={(e) => e.detail === 0 && live.dispatch('tap')} />}
      </div>
      {paused && (
        <Sheet title="Paused">
          <p>
            {s.dropped === null
              ? s.left
                ? 'You left, so the session paused.'
                : 'Take your time.'
              : practice === 'best'
                ? `${s.left ? 'You left during the hold, so it' : 'This hold'} isn’t counted. Easy breathing comes first again.`
                : `${s.left ? `You left during ${thing} ${s.dropped}, so it` : `${thing === 'hold' ? 'Hold' : 'Round'} ${s.dropped}`} isn’t counted. Carry on from the rest before it.`}
          </p>
          <button
            className="go"
            onClick={() => {
              sounds.unlock();
              live.dispatch('resume');
            }}
          >
            {s.dropped !== null && practice === 'best' ? 'Start again' : 'Carry on'}
          </button>
          <button className="cbtn brick" onClick={() => live.dispatch('end')}>
            End session
          </button>
        </Sheet>
      )}
    </div>
  );
}
