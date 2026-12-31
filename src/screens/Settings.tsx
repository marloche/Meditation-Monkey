import { useRef, useState } from 'react';
import { sounds } from '../audio/sounds';
import { changeSettings, exportBackup, markBackedUp, restoreBackup, type State } from '../db/db';
import { readBackup, type Backup } from '../logic/backup';
import { shortDate } from '../logic/format';
import { go } from '../router';
import { bump, Header, home, Segments, Sheet, Stepper, Switch } from '../ui/parts';

const count = (n: number) => `${n} session${n === 1 ? '' : 's'}`;

/** On the phone this opens the share sheet, so the file can go to Files. On a computer it downloads. */
async function saveFile(text: string, name: string): Promise<boolean> {
  const file = new File([text], name, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false; // closed the share sheet
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return true;
}

export function Settings({ state, sessions, now }: { state: State; sessions: number; now: number }) {
  const { settings: s, lastBackup } = state;
  const [sheet, setSheet] = useState<Backup | 'bad' | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const save = async () => {
    const d = new Date();
    const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    if (await saveFile(await exportBackup(), `meditation-monkey-${day}.json`)) await markBackedUp();
  };
  const open = async (file: File | undefined) => {
    if (!file) return;
    try {
      setSheet(readBackup(await file.text()));
    } catch {
      setSheet('bad');
    }
  };
  const replace = async (b: Backup) => {
    try {
      await restoreBackup(b);
      setSheet(null);
    } catch {
      setSheet('bad');
    }
  };

  return (
    <>
      <div className="scr" inert={sheet !== null}>
        <Header title="Settings" back={home} />
        <main className="bd">
          <div className="patch saf row" style={{ paddingBlock: 9 }}>
            <p className="big">Sounds</p>
            <Switch
              on={s.sound}
              label="Sounds"
              onChange={(sound) => {
                void changeSettings({ sound });
                sounds.muted = !sound;
                if (!sound) return sounds.hush();
                sounds.unlock();
                setTimeout(() => sounds.play('ready'), 120); // so I hear that it works
              }}
            />
          </div>
          <div className="patch och">
            <p className="big">Breathing guide</p>
            <Segments label="Breathing guide" value={s.guide} onChange={(guide) => void changeSettings({ guide })} options={[['auto', 'Like phone'], ['on', 'Moving'], ['off', 'Still']]} />
          </div>
          <div className="patch saf">
            <p className="big">Colors</p>
            <Segments label="Colors" value={s.color} onChange={(color) => void changeSettings({ color })} options={[['auto', 'Like phone'], ['dark', 'Dark'], ['light', 'Light']]} />
          </div>
          <div className="patch och row" style={{ paddingBlock: 10 }}>
            <p className="big">Bell in a silent sit</p>
            <Stepper label="Minutes between bells" text={`${s.bell} min`} next={(d) => bump(s.bell, d, 1, 30, 5)} onChange={(bell) => void changeSettings({ bell })} />
          </div>
          <div className="patch brick row" style={{ paddingBlock: 10 }}>
            <p className="big">
              Power round holds
              <br />
              <span className="light">60 s at most</span>
            </p>
            <Stepper label="Power round holds, seconds" text={`${s.cap} s`} next={(d) => bump(s.cap, d, 10, 60, 5)} onChange={(cap) => void changeSettings({ cap })} />
          </div>
          <div className="patch mar">
            <p className="big">Backup</p>
            <p className="sub" style={{ marginBottom: 10 }}>
              {lastBackup ? `Last saved ${shortDate(lastBackup, now)}.` : 'Not saved yet.'} It’s a file you keep.
            </p>
            <div className="two">
              <button className="cbtn brick" onClick={() => void save()}>
                Save
              </button>
              <button className="cbtn brick" onClick={() => picker.current?.click()}>
                Restore
              </button>
            </div>
            <input
              ref={picker}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                void open(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
          <button className="patch mar grow" style={{ textAlign: 'left', minHeight: 64 }} onClick={() => go('safety')}>
            <b className="big">Read the safety page again</b>
            <span className="sub" style={{ display: 'block' }}>
              App version {__BUILD__}
            </span>
          </button>
        </main>
      </div>
      {sheet === 'bad' && (
        <Sheet title="That backup didn’t open">
          <p>The file is damaged or from another app. Nothing on this phone changed.</p>
          <button className="go" onClick={() => setSheet(null)}>
            OK
          </button>
        </Sheet>
      )}
      {sheet && sheet !== 'bad' && (
        <Sheet title="Replace everything?">
          <p>
            This backup has {count(sheet.sessions.length)}, saved {shortDate(sheet.savedAt, now)}. It replaces the {count(sessions)} on this phone.
          </p>
          <button className="go" onClick={() => void replace(sheet)}>
            Replace
          </button>
          <button className="cbtn brick" onClick={() => setSheet(null)}>
            Keep what’s here
          </button>
        </Sheet>
      )}
    </>
  );
}
