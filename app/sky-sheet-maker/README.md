# Sky Sheet Maker

Turn a MIDI (or MP3/audio) into a playable Sky: Children of the Light sheet (Specy/Sky Music Nightly format), with a fit view and the real composer player embedded.

## Run

```powershell
npm install
npm run dev
```

Open http://127.0.0.1:5175/

## Use

1. **Song file** — drop/choose a `.mid/.midi` (or `.mp3`/audio; audio is converted to notes automatically).
2. **How it fits** — see how notes land in the Sky range and how well Piano / Violin / Cello fit.
3. **Instruments** — turn Piano / Violin / Cello on or off. The app assigns notes by role: Piano carries the full melody and rhythm, Violin takes the string or sustained line, Cello takes sustained low notes.
4. **Build sheet** — loads the sheet into the real Sky Music Nightly composer player below (and you can download the JSON).

The embedded player is the real Specy/Sky composer (from `../../composer-clone/specy-sky-nightly`), so playback/sound match the real composer.
