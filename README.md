# Sky Cotl Music (workspace)

This workspace holds the Sky: Children of the Light music sheet tools and reference material.

## Structure

- `app/sky-sheet-maker/` — the main app (MIDI/MP3 -> Sky sheet, with fit graph + mix + embedded Specy/Sky composer player). This is the thing to run.
- `composer-clone/specy-sky-nightly/` — local clone of the Sky Music Nightly / Specy composer site (used by the app as the player). `CLONE_REPORT.md` and `analysis/` sit alongside it.
- `references/` — known-good reference sheets and analysis scripts.
  - `references/surinukeru-kokoro/` — Surinukeru Kokoro reference outputs + analysis/build scripts (and the `.venv` with `basic-pitch` used for MP3->notes).
  - `references/fonte/` — Fonte reference material.
- `experiments/` — older/experimental converters (e.g. `midi-to-sky-sheet`).
- `docs/` — notes and screenshots.

## Run the app

```powershell
cd "E:\Sky Cotl Music\app\sky-sheet-maker"
npm install
npm run dev
```

Then open http://127.0.0.1:5175/

## How the app behaves

- Load a `.mid/.midi` (or an `.mp3`/audio — it is converted to notes automatically).
- It shows how notes fit Piano / Violin / Cello (C4-C6 / C4-C6 / C2-C4) and picks the most-fitting instruments by default (you can turn each one on or off).
- Piano = full melody and rhythm with single taps. Violin = string or sustained line with holds. Cello = low sustained notes with holds.
- Build sheet -> loads into the real Specy/Sky composer player embedded in the app.

Note: `node_modules/` and Python `.venv/` are kept local (not something to commit).
