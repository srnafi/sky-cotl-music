# MIDI → Sky Sheet

A tiny standalone converter that turns a `.mid` / `.midi` file into a playable 15-key sheet in the style of Sky: Children of the Light's **Create from MIDI** sheet import.

It only does what the sheet importer does: **C major only**, **Piano** or **Guitar**, white keys only, MIDI files only.

## Run it

```bash
npm install
npm run dev
```

Open the printed URL (defaults to `http://localhost:5180`, picks the next free port if that one is taken).

Other commands:

```bash
npm test          # converter, demo and export tests (vitest)
npm run typecheck # tsc --noEmit
npm run build     # production build into dist/
npm run preview   # serve the production build on port 4173
```

## How to use it

1. Drop in a `.mid` / `.midi` file, or click **Try demo** for the built-in "Ode to Joy — demo.mid".
2. Pick **Piano** (C4–C6, MIDI 60–84) or **Guitar** (C3–C5, MIDI 48–72). Same 15 keys, one octave apart.
3. Optional: tick **Rescue out-of-range notes** to move far-away notes by whole octaves until they fit (off = drop them, like the default).
4. Press **Play** (or Space) to hear the sheet with the built-in Web Audio synth.
   - Click or drag on the ruler above the sheet to jump around.
   - Hover, tap or focus a pill to see which MIDI note(s) it came from and which key plays it.
   - Click the on-screen keys, or press `Q W E R T / A S D F G / Z X C V B` on your keyboard, to preview the 15 keys.
   - **Loop** repeats the sheet; **Restart** goes back to 0.
5. **Export JSON** downloads the converted sheet as plain JSON (columns, keys, notes, stats, timing).

## What the conversion does

The steps shown in the app's "What happened to your file" panel are the actual pipeline in `src/converter.ts`:

1. **Tempo.** Read the MIDI's first tempo. The sheet runs at `round(midiBpm × 4)` BPM, or `220` if the file has no tempo event. One full column is one beat and lasts `60000 / sheetBpm` ms; the smallest unit is `1/8` of a beat.
2. **Range.** Keep notes inside the instrument's 15-key range. With rescue on, first move out-of-range notes by whole octaves until they land inside; anything still outside is dropped.
3. **White keys only.** Every pitch is snapped *down* to the nearest white key in C major. Notes that started on a black key are flagged as accidentals (orange pills).
4. **Column grid.** Space between notes is filled with the largest columns that fit: `1`, `1/2`, `1/4`, `1/8` of a beat. Notes on the same key at the same moment merge into one press.

Sheet layout notes:

- Rows run highest to lowest: C6 (key `B`) at the top down to C4 (key `Q`) at the bottom for Piano; Guitar's rows are C5 down to C3.
- The keypad is Sky's 3 × 5 layout: `Q W E R T` / `A S D F G` / `Z X C V B`, low to high row by row.
- "Ode to Joy — demo.mid" is a 104 BPM, 39-note melody. It becomes 129 columns (~18.4 s) at 416 BPM.

## Project layout

| File | Purpose |
| --- | --- |
| `src/converter.ts` | MIDI → sheet conversion core, constants and pure helpers |
| `src/audio.ts` | Small Web Audio synth (additive piano, Karplus-Strong guitar) |
| `src/demo.ts` | Builds the built-in demo MIDI in memory |
| `src/exportJson.ts` | JSON export shape and filename |
| `src/main.ts` | Rendering, playback, inspection and all UI events |
| `src/style.css` | Styling and responsive layout |
| `src/converter.test.ts`, `src/demo.test.ts` | 26 unit tests |

## Scope and credits

- Only MIDI files, C major, Piano and Guitar. No audio transcription, other keys, other games or other instruments.
- Conversion behavior follows the public MIDI import behavior of [Specy/genshin-music](https://github.com/Specy/genshin-music) (AGPL-3.0; used only as a behavioral reference — no source or assets are copied here).
- Everything else — code, styles, demo melody, synth and sounds — is self-contained in this folder.
