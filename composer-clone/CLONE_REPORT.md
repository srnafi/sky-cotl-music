# Sky Music Nightly Composer — Reverse-Engineering / Clone Report

## Target

- Requested target: `https://sky-music.specy.app/composer`
- Live page title observed: `Composer - write and edit Sky songs | Sky Music Nightly`
- Product branding observed: **Sky Music Nightly** ("Sky Music Nightly - Play and compose Sky: Children of the Light songs")
- Workspace output:
  - Clone: `E:\Sky Cotl Music\clone\`
  - Analysis artifacts: `E:\Sky Cotl Music\analysis\`
  - This report: `E:\Sky Cotl Music\CLONE_REPORT.md`

## What Was Done

1. **Live browser inspection** (Playwright/browser tooling) of `https://sky-music.specy.app/composer`.
   - Confirmed page load/title/DOM.
   - Captured accessibility snapshot/UI controls.
   - Captured console messages and network behavior.
   - Captured screenshots.
   - Inspected localStorage keys.
   - Fetched/inspected manifest and service worker.

2. **Static artifact capture** into `analysis/`.
   - Saved route HTML pages (`composer.html`, `page_*.html`, etc.).
   - Downloaded SvelteKit immutable JS/CSS assets into `analysis/src/_app__immutable__*`.
   - Saved `manifest.json`, `service-worker.js`, route map, asset URL inventories, and selected site assets.

3. **REA static analysis** (shipped-artifact JS analysis) over downloaded JS bundles.
   - Command used:
     - `npx -y rea-agents@6.7.0 analyze-javascript-application "E:\Sky Cotl Music\analysis\src" --json > "E:\Sky Cotl Music\analysis\rea-analysis.json" 2> "E:\Sky Cotl Music\analysis\rea-analysis.err.txt"` (exit 0)
   - Outputs:
     - `analysis/rea-analysis.json` (~189 MB)
     - `analysis/rea-analysis.formatted.json` (~242 MB formatted)
     - `analysis/rea-summary.json` (compact summary)

4. **Static clone assembly** in `clone/`.
   - Mirrored captured SvelteKit build artifacts (`_app/immutable/*`, fonts, css, js, icons, manifest, service worker, manifest screenshots).
   - Recreated route entrypoint HTML files for discovered routes.
   - Downloaded referenced runtime audio/model assets.
   - Downloaded missing referenced static assets (theme/donate/blog/specy images, robots/sitemap/version.json, extra immutable assets/chunks referenced by captured pages).

5. **Local smoke test** of clone.
   - Served `clone/` with `python -m http.server 4173 --bind 127.0.0.1`.
   - Verified key routes/assets returned HTTP 200.
   - Loaded `/composer/` in browser automation; UI rendered; Play triggered piano sample fetches (200).

## REA Evidence (Static Analysis)

From `analysis/rea-summary.json`:

- Evidence ID: `ev_347dd5f94f356159f31323bd2fb85f206fe5462ddf86b3239cd0036bb3a4c2c8`
- Provider: `rea-javascript-application` / "REA JavaScript application analyzer" v1
- Operation: `analyze_javascript_application`
- Confidence: `derived`
- Authority: `shipped-artifact`
- Subject: `E:\Sky Cotl Music\analysis\src` (directory), SHA256 `943b7bafe553a75d0024f8ce38faf749906d26e825d0745809d06daa22f89cf9`
- Inventory graph size (summary): 1003 nodes, 2424 edges

Important REA limitations (as reported by REA):
- CommonJS/ESM binding relationships recovered from inert syntax; resolved only within inventoried artifact container.
- Graph coverage incomplete; unavailable facts are not proof of absence.
- JS/HTML parsed as inert text; bundle bootstrap not executed.
- Static imports/entrypoints/workers/endpoints/storage relationships do not prove runtime execution.
- Dynamic/obfuscated paths may remain unresolved.

## Observed App Architecture (Live + Bundle Inspection)

- **Framework/build**: SvelteKit prerendered/static app shell (client-side app). HTML contains `__sveltekit_1tm1w1m` bootstrap with `base: ""`.
- **Build/version marker**: `2026-11-24_18-40` (seen in `/_app/version.json`, service worker, and bundle constants such as `DhBc5yXN.js` `xe`).
- **App identity (bundle config)**:
  - `id: sky`
  - `storageId: Sky`
  - Display name: `Sky`
  - Company: `thatgamecompany` / `TGC`
  - Canonical origin: `https://sky-music.specy.app`
  - Analytics config in bundle: `tagId G-T3TJDT2NFS`, `configId G-BSC3PC58G4` (Sky config appears later in bundle; Genshin config also present in shared bundle)
  - Transfer origins include `https://sky-music.specy.app`, beta, and legacy GitHub pages URL.
- **Routing**: SvelteKit route nodes; route map captured in `analysis/route-map.json`.
- **PWA**: `manifest.json` + `service-worker.js` + apple-touch icon/favicon/logos.
- **Rendering/UI**: Canvas-based composer/editor surface plus DOM controls (compiled Svelte components).
- **Audio**: WebAudio/sample-based instrument playback. Audio files fetched from `/assets/audio/{appId}/{instrument}/{file}` (static analysis of loader in `weNjWfZz.js`).
- **MIDI/audio processing**: bundle references MIDI/audio conversion logic and `assets/audio-midi-model.json` (Basic Pitch model path observed in `GMuWcSfb.js`).

## Routes Discovered (from `analysis/route-map.json`)

- `/`
- `/backup`
- `/blog`
- `/blog/posts/add-to-home-screen`
- `/blog/posts/connect-midi-device`
- `/blog/posts/easyplay-1s`
- `/blog/posts/how-to-create-a-beatmap`
- `/blog/posts/how-to-use-composer`
- `/blog/posts/how-to-use-player`
- `/blog/posts/how-to-use-vsrg-composer`
- `/blog/posts/midi-transpose`
- `/blog/posts/video-audio-transpose`
- `/changelog`
- `/composer` (node 15)
- `/delete-cache`
- `/donate`
- `/error`
- `/keybinds`
- `/partners`
- `/player`
- `/privacy`
- `/sheet-visualizer`
- `/theme`
- `/transfer`
- `/vsrg-composer`
- `/vsrg-player`
- `/zen-keyboard`

All listed routes have corresponding static `index.html` entrypoints in `clone/`.

## Composer Page (Observed)

Observed UI/features (live + local clone smoke):

- Main controls: `Play`/pause, `Undo`/`Redo`, layer controls (Piano rows), `Settings`, `Hide`, `Solo`, add instrument.
- Column/page/breakpoint controls: previous/next breakpoint, add/remove column, add page, tools toggle.
- Note keyboard: 15 note buttons (C D E F G A B across 3 rows).
- Tempo controls/buttons: `1`, `1/2`, `1/4`, `1/8`.
- Song settings:
  - Tempo (BPM) numeric control (default observed 220)
  - Base Pitch selector (`C`..`B`, flats shown)
  - Base reverb (cave mode) toggle
- Composer settings:
  - Beat marks (`3` / `4`)
  - Note name type options: `Note name`, `Keyboard layout`, `Your Keyboard layout`, `Do Re Mi`, `ABC`, `No Text`, `Playstation`, `Switch`, `1 2 3`
  - Number of visible columns (`20..50`, default observed 35)
  - Autosave changes toggle
  - Side nav buttons around keyboard toggle
  - Smooth scrolling toggle
- Mode switch: `Normal composer` / `PRO composer`
- MIDI connect action (`Connect MIDI keyboard`)
- Theme/language/donate controls/links visible.
- Selection/tooling buttons: copy/paste/insert/erase/delete/move notes up/down, clear selection, layer scope controls.

Live storage keys observed during inspection:
- `Sky_Version`
- `Sky_Error_Logs`
- `Sky_visited_pages`
- `Sky_LastBackupWarningTime`
- `Sky_LastStateEdit`
- `Sky_MIDI_Settings`

## Audio / Asset Findings

- Confirmed runtime audio assets used by composer/player:
  - `/assets/audio/reverb4.wav`
  - `/assets/audio/MetronomeSFX/bar.mp3`
  - `/assets/audio/MetronomeSFX/quarter.mp3`
  - `/assets/audio/sky/Piano/0..14.mp3` (loaded on composer Play in smoke test)
- Instrument sample URL pattern (static analysis): `/assets/audio/${app.id}/${instrumentName}/${fileName}`
- `app.id` for Sky is `sky`; therefore Sky runtime expects Sky samples under `/assets/audio/sky/...`.
- `assets/audio-midi-model.json` is referenced by MIDI/audio conversion logic (GMuWcSfb chunk); downloaded into clone.
- Sky instrument list (from bundle): 44 instruments.
  - Includes: Piano, GrandPiano, Contrabass, Cello, Violin, Guitar, LightGuitar, Harp, Horn, KrillHorn, Trumpet, Saxophone, Pipa, WinterPiano, Xylophone, Flute, TransverseFlute, Panflute, Ocarina, MantaOcarina, Harmonica, Aurora, Kalimba, ToyUkulele, Drum, FortuneDrum, Cymbals, Bells, SmallBell, DunDun, HandPan, TriumphHandPan, SFX_SineSynth, SFX_BassSynth, SFX_ChimeSynth, SFX_TR-909, SFX_Dance, SFX_BirdCall, SFX_CrabCall, SFX_FishCall, SFX_SpiritMantaCall, SFX_JellyCall, SFX_MantaCall, SFX_MothCall.
- Shared bundle also contains Genshin instrument definitions/maps and cross-app transfer mappings (same codebase family), but the active Sky app config/list is Sky-specific.

### Clone Audio Coverage

- Sky instrument sample files present: **570 mp3 files** across 44 Sky instrument folders (expected files present for Sky instrument defs, including Aurora named variant files).
- Aurora note: preset default note file names (`0..14.mp3`) are not the ones used by Aurora's variant config; Aurora uses named variant files (e.g. `C4-C.mp3`), which are present.
- Genshin instrument sample files were also downloaded into `clone/assets/audio/genshin/...` (212 files) for completeness/reference; Sky runtime does not request them by default.

## PWA / Service Worker / Manifest

Manifest (`clone/manifest.json`) matches captured manifest:
- name/short_name: `Sky Music Nightly`
- display: `fullscreen`, orientation: `landscape`
- theme/background: `#63aea7` / `#495466`
- icons: favicon + 192 + 512
- screenshots: player/composer/zen keyboard (narrow/wide)
- file handlers for `.skysheet`, `.skybackup`, `.skytheme`, `.skyfolder`

Service worker (`clone/service-worker.js`):
- App id/storageId: `sky` / `Sky`
- Build version: `2026-11-24_18-40`
- Cache naming includes precache/runtime with app/build suffix
- `precacheEntries: []` (no explicit precache manifest list embedded)
- Runtime caching configured (cache-first strategy class used); special handling for mp3/wav and JSON/manifest paths
- `skipWaiting: false`, `clientsClaim: true` (minified flags observed)

## Clone Contents / How To Run

### Run locally (recommended)

The app uses absolute asset paths (`/_app/...`, `/assets/...`) and should be served from the clone root.

```powershell
cd "E:\Sky Cotl Music\clone"
python -m http.server 4173 --bind 127.0.0.1
# open http://127.0.0.1:4173/composer/
```

### What the clone is

- A **static mirror** of the deployed SvelteKit build artifacts/routes/assets captured from the live site.
- This preserves the observed deployed frontend behavior/assets without source reconstruction.

### Clone size snapshot

- Files: 1030
- Total bytes: ~48,781,828
- Includes: 27 route HTML entrypoints, 122 JS chunks, 38 CSS files, 784 mp3 samples, fonts/images/manifest/sw/model/wav/etc.

## Parity / Smoke Checks Performed

- `analysis/` reference presence checks for all local composer asset refs: passed (84/84 local refs in `clone/composer/index.html` resolved during earlier check).
- Re-audit of cloned HTML/JS/CSS/JSON absolute refs: only remaining "missing" is a template string literal (`/blog/posts/${e.relativeUrl}` inside a JS chunk), not a real static asset file.
- Local HTTP 200 checks (served clone):
  - `/`, `/composer/`, `/player/`, `/vsrg-composer/`
  - `/manifest.json`, `/service-worker.js`, `/_app/version.json`
  - `/assets/audio-midi-model.json`, `/assets/audio/reverb4.wav`, `/assets/audio/MetronomeSFX/bar.mp3`
  - `/assets/audio/sky/Piano/0.mp3`, `/assets/audio/sky/Aurora/C4-C.mp3`
  - `/assets/images/specy.png`, `/robots.txt`, `/sitemap.xml`
- Browser smoke test on local clone (`http://127.0.0.1:4173/composer/`):
  - Page loaded and rendered composer UI.
  - Title matched (`Composer - write and edit Sky songs | Sky Music Nightly`).
  - Play button triggered fetches for Piano samples (`/assets/audio/sky/Piano/0..14.mp3`, 200).
  - Screenshot captured: `analysis/clone-composer.png`.

## Known Limitations / Parity Gaps

1. **Not a source-code reconstruction**. This is a deployed-artifact clone (minified bundles + prerendered HTML). Exact runtime behavior should closely match the captured build when served statically, but source is not recovered.
2. **External dependencies remain external** (same as original):
   - Cloudflare beacon script (`static.cloudflareinsights.com`) is embedded in HTML.
   - Google analytics config exists in bundle (may load external gtag depending on runtime path).
   - Update check fetches `https://raw.githubusercontent.com/Specy/genshin-music/main/public/updates.json` (observed 404 on live; local smoke also showed 404 + parse error from root node). This is an upstream/site-side behavior, not introduced by the clone.
3. **Local static server differences**:
   - Python `http.server` returns `501` for POST `/cdn-cgi/rum?` (Cloudflare beacon telemetry) — harmless for app functionality.
4. **No full interactive parity suite was executed** (e.g., MIDI device integration, audio recording/export across all formats, every import/export flow, IndexedDB song/folder/theme persistence edge cases, every route interaction). Basic composer load/play/audio-fetch smoke passed.
5. **Canonical/OG URLs still point to original domain** by design (captured as-is).
6. **Genshin-only instrument audio** is not part of the Sky app runtime path (`/assets/audio/sky/...`) but was included under `assets/audio/genshin/` as supplemental reference material.

## Evidence / Important Files

- Clone entrypoint: `clone/composer/index.html`
- Clone assets/runtime: `clone/_app/immutable/`, `clone/assets/`, `clone/manifest.json`, `clone/service-worker.js`
- Route map: `analysis/route-map.json`
- REA summary: `analysis/rea-summary.json`
- REA full output: `analysis/rea-analysis.json` (large)
- Captured original composer HTML: `analysis/composer.html`
- Key composer bundles:
  - `analysis/src/_app__immutable__nodes__15.DVbM6hFk.js` (composer route node)
  - `analysis/src/_app__immutable__chunks__GMuWcSfb.js` (composer logic; includes audio-midi model ref)
  - `analysis/src/_app__immutable__chunks__IpQVcm8m.js` (composer renderer/runtime)
  - `analysis/src/_app__immutable__chunks__weNjWfZz.js` (instrument/audio loader)
  - `analysis/src/_app__immutable__chunks__BSP62GTY.js` (app config/instrument defs/metadata)
  - `analysis/src/_app__immutable__nodes__0.BqAZDWYe.js` (root layout/service worker/update logic)
- Smoke screenshot (local clone): `analysis/clone-composer.png`
