# Meditation-Monkey

A breathwork, breath-hold and meditation app for one person, on an iPhone's Home Screen. Sound leads each session, so it works with closed eyes. A monkey monk breathes along on screen.

Calm practices: long exhale, box breathing, 4-7-8, a humming breath (four tones to pick from), a slow spiral (in 2, out 3, then 3 and 5, then 5 and 8), a deep sit (3 guided minutes, then quiet with bells) and one pattern of your own.

Home makes one suggestion that starts in one tap. He picks it from the time of day and what was last done at that hour, and he only ever suggests calm practices. Holds wait on their own button, and everything else is under "Something else", with the four hold practices behind one row. Each day with any practice lights one bead on his string. Length and holds make no difference, and a lit bead never goes dark.

It works offline and keeps everything on the device: no accounts, no analytics, no server.

**Live:** https://marloche.github.io/Meditation-Monkey/

On the iPhone: open it in Safari, then Share > Add to Home Screen. Needs iOS 18.4 or later so the screen stays awake.

## Safety

Breath holding can cause a blackout with no warning. Sit or lie down, never in or near water, never while driving. The app shows this on the first run and before every hold session. This is a personal project, not medical advice.

Rules built into the code, each with a test:

- One hold practice a day in total, at least 6 hours apart around midnight.
- Leaving the app or locking the phone pauses the session, and that hold isn't logged.
- Power rounds never count toward the best hold, and their holds stop at 60 s at most.
- O2 tables stop at 80% of the best hold.
- In a custom pattern, both holds together stop at half of the best hold (20 s without a recent test).
- A best-hold test that stops within 20 s changes nothing.
- The suggestion on Home is never a hold.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install packages |
| `npm run dev` | Run it while editing |
| `npm test` | Run the tests |
| `npm run build` | Type check, then build into `dist/` |
| `npm run preview` | Serve the build, with offline support |
| `npm run icons` | Redraw the app icons (needs Chrome, and only after changing the monk) |

Every push to `main` runs the tests, builds, and deploys to GitHub Pages (`.github/workflows/pages.yml`).

## Where things are

```
src/
  logic/    rules, tables, backup file, chart axis   no React, all plain functions
            monk.ts     what he suggests and says, and the beads
  engine/   plan.ts     a practice -> a list of timed steps
            session.ts  the clock: ticks, taps, pausing, leaving
  audio/    cues.ts     which sound plays when
            sounds.ts   makes the sounds with Web Audio
  player/   view.ts     session + time -> word, number, beads, belly
            live.ts     the one running session, saved while paused
            Player.tsx  the screen
  screens/  one file per screen
  ui/       art.ts (every drawing), shared parts, hooks
  db/       Dexie database: sessions and settings
```

How a session runs:

```
plan -> session -> cues -> sounds
              \-> view -> screen
```

Steps end at a timestamp, not after a number of ticks, so late timers can't make a session drift. Sounds are booked 200 ms ahead on the audio clock.

## Data

IndexedDB `meditation-monkey`. A paused session also sits in localStorage as `meditation-monkey-session`. Every name starts with the slug, because apps on the same address share storage.

Settings > Backup saves one JSON file with all sessions and settings. Restoring replaces what is on the device. iOS can clear a web app's data, so the file is the only real backup.

## Credits

Built with Vite, React, TypeScript, Dexie and vite-plugin-pwa. Headings use [Mochiy Pop One](https://fonts.google.com/specimen/Mochiy+Pop+One) under the SIL Open Font License, included in `public/fonts/`.
