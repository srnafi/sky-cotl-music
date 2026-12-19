
import '@fontsource-variable/outfit';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/instrument-serif';
import './style.css';

import { parseMidiBuffer } from './parseMidi';
import { analyze, pitchHistogram, fmtSec } from './analyze';
import { buildSheet, toSpecySong, downloadJson, sanitizeName } from './convert';
import { INSTRUMENTS, midiName, getInstrument, SKY_ROWS } from './instruments';
import type { ParsedMidi, BuildResult, Presence, InstrumentId } from './types';
import type { Analysis } from './analyze';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

type Tab = 'build' | 'compare';

interface CompareSong {
  name: string;
  raw: any;
  tracks: { name: string; notes: [number, number, number][]; color: string }[];
}

const state: {
  midi: ParsedMidi | null;
  analysis: Analysis | null;
  result: BuildResult | null;
  lastSongJson: any | null;
  lastSongId: string | null;
  presence: Presence;
  compareA: CompareSong | null;
  compareB: CompareSong | null;
} = {
  midi: null,
  analysis: null,
  result: null,
  lastSongJson: null,
  lastSongId: null,
  presence: { piano: 90, violin: 55, cello: 0 },
  compareA: null,
  compareB: null,
};

function esc(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

function fmtMs(ms: number): string {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function clamp(n: number, a: number, b: number) { return Math.max(a, Math.min(b, n)); }

function setText(id: string, v: string) { const el = $(id); if (el) el.textContent = v; }
function setHtml(id: string, v: string) { const el = $(id); if (el) el.innerHTML = v; }

function switchTab(_tab: Tab) {
  // Single-page layout now; compare is an optional <details> section.
  renderCompare();
}

function renderSong() {
  const meta = $('file-meta');
  const nameEl = $('file-name');
  const stats = $('song-stats');
  if (!state.midi) {
    if (meta) meta.textContent = 'No file loaded';
    if (nameEl) { nameEl.hidden = true; nameEl.textContent = ''; }
    if (stats) stats.innerHTML = '';
    return;
  }
  const m = state.midi;
  if (meta) meta.textContent = `${m.notes.length} notes · ${fmtSec(m.duration)}`;
  if (nameEl) { nameEl.hidden = false; nameEl.textContent = m.fileName; }
  const a = state.analysis!;
  const range = a.notes ? `${midiName(a.minMidi)} – ${midiName(a.maxMidi)}` : '-';
  if (stats) stats.innerHTML = `
    <div class="stat"><div class="stat-k">Length</div><div class="stat-v">${fmtSec(m.duration)}</div></div>
    <div class="stat"><div class="stat-k">Tempo</div><div class="stat-v">${m.bpm ? Math.round(m.bpm) + ' BPM' : 'Unknown'}</div></div>
    <div class="stat"><div class="stat-k">Notes</div><div class="stat-v">${a.notes}</div></div>
    <div class="stat"><div class="stat-k">Range</div><div class="stat-v">${range}</div></div>
    <div class="stat"><div class="stat-k">Low (below C4)</div><div class="stat-v">${a.lowCount}</div></div>
    <div class="stat"><div class="stat-k">Middle (C4–C6)</div><div class="stat-v">${a.midCount}</div></div>
    <div class="stat"><div class="stat-k">High (above C6)</div><div class="stat-v">${a.highCount}</div></div>
    <div class="stat"><div class="stat-k">Long notes</div><div class="stat-v">${a.sustained}</div></div>
  `;
}

function describeDistance(id: InstrumentId, a: Analysis): string {
  const inst = getInstrument(id);
  const inR = a.fits[id].inRange;
  const near = a.fits[id].nearRange;
  const out = a.fits[id].outOfRange;
  const parts: string[] = [];
  parts.push(`${inR} notes fit directly`);
  if (near > 0) parts.push(`${near} close (small shift)`);
  if (out > 0) parts.push(`${out} far (need octave move)`);
  let distSemis = 0;
  if (id === 'Cello') {
    // cello covers 36-60
    if (a.minMidi < inst.low) distSemis = inst.low - a.minMidi;
    else if (a.minMidi > inst.high) distSemis = a.minMidi - inst.high;
    else distSemis = 0;
  } else {
    // piano/violin cover 60-84
    if (a.maxMidi > inst.high) distSemis = a.maxMidi - inst.high;
    else if (a.minMidi < inst.low) distSemis = inst.low - a.minMidi;
    else distSemis = 0;
  }
  const distText = distSemis === 0 ? 'Song range sits inside this instrument.' : `Song reaches ${distSemis} semitone${distSemis === 1 ? '' : 's'} outside this range (auto-fit will fold it).`;
  return parts.join(', ') + '. ' + distText;
}

function renderFit() {
  const summary = $('fit-summary');
  const cards = $('fit-cards');
  if (!state.midi || !state.analysis) {
    if (summary) summary.textContent = 'Load a MIDI to see the fit.';
    if (cards) cards.innerHTML = '';
    drawFitGraph(null);
    return;
  }
  const a = state.analysis;
  if (summary) summary.innerHTML = `<strong style="color:#eef3f5">Best fit:</strong> ${esc(a.reason)}`;

  const ids: InstrumentId[] = ['Piano', 'Violin', 'Cello'];
  if (cards) {
    cards.innerHTML = ids.map(id => {
      const f = a.fits[id];
      const dist = describeDistance(id, a);
      return `
        <div class="fit-card" style="--c:${f.color}">
          <div class="fit-top">
            <span class="fit-name"><span class="dot" style="background:${f.color}"></span>${esc(f.label)}</span>
            <span class="fit-pct">${f.fitPercent}% fit</span>
          </div>
          <div class="fit-bar"><div class="fit-bar-fill" style="width:${f.fitPercent}%;background:${f.color}"></div></div>
          <div class="fit-meta">${esc(dist)}</div>
          <div class="fit-meta muted">${esc(f.reason)}</div>
        </div>`;
    }).join('');
  }
  drawFitGraph(state.midi);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawFitGraph(midi: ParsedMidi | null) {
  const canvas = $('fit-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.clientWidth || 900;
  const cssH = 260;
  const W = Math.floor(cssW * dpr);
  const H = Math.floor(cssH * dpr);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = '#111a21';
  ctx.fillRect(0, 0, cssW, cssH);

  const pad = { l: 44, r: 90, t: 18, b: 34 };
  const pw = cssW - pad.l - pad.r;
  const ph = cssH - pad.t - pad.b;

  ctx.strokeStyle = '#22313c';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#8fa2ae';
  ctx.font = '11px Outfit, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  const rows = SKY_ROWS; // C4..C6 (15)
  const labels = ['C4','D4','E4','F4','G4','A4','B4','C5','D5','E5','F5','G5','A5','B5','C6'];
  const rowY = (i: number) => pad.t + ph - (i / (rows.length - 1)) * ph;

  for (let i = 0; i < rows.length; i++) {
    const y = rowY(i);
    ctx.strokeStyle = (i === 0 || i === 7 || i === 14) ? '#344a58' : '#1d2b35';
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
    ctx.fillStyle = (i === 0 || i === 7 || i === 14) ? '#c8d8e2' : '#7f93a1';
    ctx.fillText(labels[i], pad.l - 8, y);
  }

  const band = (name: string, color: string, lowRow: number, highRow: number, xOff: number) => {
    const y1 = rowY(highRow);
    const y2 = rowY(lowRow);
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(pad.l + pw + xOff, y1); ctx.lineTo(pad.l + pw + xOff, y2); ctx.stroke();
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = 1;
    ctx.fillStyle = color;
    ctx.font = '10px Outfit, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, pad.l + pw + xOff + 6, (y1 + y2) / 2);
    ctx.globalAlpha = 1;
  };
  band('Piano', '#7ed7d0', 0, 14, 8);
  band('Violin', '#f2c37b', 0, 14, 46);

  ctx.fillStyle = '#cfa6f3';
  ctx.font = '10px Outfit, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.globalAlpha = 0.95;
  ctx.fillText('Cello covers C2–C4 (low notes)', pad.l + 6, pad.t - 2);
  ctx.globalAlpha = 1;

  if (!midi || midi.notes.length === 0) {
    ctx.fillStyle = '#8fa2ae';
    ctx.font = '14px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Load a MIDI to see where the notes land.', pad.l + pw / 2, pad.t + ph / 2);
    ctx.restore();
    return;
  }

  const hist = pitchHistogram(midi);
  const maxCount = Math.max(1, ...hist.map(h => h.count));
  const barMaxW = pw - 24;

  for (let i = 0; i < hist.length; i++) {
    const h = hist[i];
    const y = rowY(i);
    const bw = (h.count / maxCount) * barMaxW;
    if (bw <= 0) continue;
    ctx.fillStyle = '#7ed7d0';
    ctx.globalAlpha = 0.75;
    const barH = Math.max(6, (ph / rows.length) - 4);
    roundRect(ctx, pad.l + 2, y - barH / 2, Math.max(2, bw), barH, 3);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#dce8ee';
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(h.count), pad.l + 2 + Math.max(2, bw) + 6, y);
  }

  ctx.fillStyle = '#8fa2ae';
  ctx.font = '11px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('number of notes (folded into C4–C6 to show fit)', pad.l + pw / 2, pad.t + ph + 10);

  ctx.restore();
}

function renderMix() {
  const box = $('mix-cards');
  if (!box) return;
  const ids: InstrumentId[] = ['Piano', 'Violin', 'Cello'];
  const a = state.analysis;
  box.innerHTML = ids.map(id => {
    const inst = getInstrument(id);
    const val = state.presence[id.toLowerCase() as keyof Presence];
    const on = val > 0;
    const fit = a ? a.fits[id].fitPercent : null;
    const note = id === 'Piano'
      ? 'Single taps (no hold). Carries rhythm and chords.'
      : id === 'Violin'
        ? 'Hold notes. Carries the singing melody line.'
        : 'Hold notes. Carries low sustained notes (C2–C4).';
    return `
      <div class="mix-card ${on ? 'is-on' : 'is-off'}" style="--c:${inst.color}">
        <div class="mix-top">
          <label class="mix-toggle">
            <input type="checkbox" data-mix-toggle="${id}" ${on ? 'checked' : ''} />
            <span class="dot" style="background:${inst.color}"></span>
            <span class="mix-name">${esc(inst.label)}</span>
          </label>
          <span class="mix-val" id="mix-val-${id}">${val}%</span>
        </div>
        <input class="mix-range" data-mix-range="${id}" type="range" min="0" max="100" value="${val}" />
        <div class="mix-meta">
          <span>${note}</span>
          ${fit !== null ? `<span class="mix-fit">${fit}% fit</span>` : ''}
        </div>
      </div>`;
  }).join('');

  box.querySelectorAll<HTMLInputElement>('input[data-mix-toggle]').forEach(inp => {
    inp.addEventListener('change', () => {
      const id = inp.dataset.mixToggle as InstrumentId;
      const key = id.toLowerCase() as keyof Presence;
      if (inp.checked) {
        state.presence[key] = state.presence[key] > 0 ? state.presence[key] : (state.analysis ? (state.analysis.suggested[key] || 50) : 50);
      } else {
        state.presence[key] = 0;
      }
      renderMix();
    });
  });
  box.querySelectorAll<HTMLInputElement>('input[data-mix-range]').forEach(inp => {
    inp.addEventListener('input', () => {
      const id = inp.dataset.mixRange as InstrumentId;
      const key = id.toLowerCase() as keyof Presence;
      state.presence[key] = clamp(Number(inp.value), 0, 100);
      const label = $(`mix-val-${id}`);
      if (label) label.textContent = `${state.presence[key]}%`;
      const toggle = box.querySelector<HTMLInputElement>(`input[data-mix-toggle="${id}"]`);
      if (toggle) toggle.checked = state.presence[key] > 0;
      const card = inp.closest('.mix-card');
      if (card) { card.classList.toggle('is-on', state.presence[key] > 0); card.classList.toggle('is-off', state.presence[key] === 0); }
    });
  });
}

function applySuggestedPresence() {
  if (state.analysis) {
    state.presence = { ...state.analysis.suggested };
  } else {
    state.presence = { piano: 90, violin: 55, cello: 0 };
  }
  renderMix();
}

function showError(msg: string) {
  const el = $('file-error');
  if (!el) return;
  if (!msg) { el.hidden = true; el.textContent = ''; (el as HTMLElement).innerHTML = ''; return; }
  el.hidden = false;
  (el as HTMLElement).innerHTML = msg;
}

async function handleFile(file: File) {
  showError('');
  setText('build-status', '');
  const lower = file.name.toLowerCase();
  const isMidi = /\.(mid|midi)$/i.test(lower);
  const isAudio = !isMidi && (/\.(mp3|wav|ogg|m4a|flac)$/i.test(lower) || ((file.type || '').startsWith('audio/') && !/midi/i.test(file.type || '')));

  if (isAudio) {
    // Try automatic conversion via the local server endpoint.
    setText('build-status', 'Converting audio to notes automatically... (this can take a minute)');
    const buildBtn0 = $('build-btn') as HTMLButtonElement | null;
    if (buildBtn0) buildBtn0.disabled = true;
    try {
      const res = await fetch(`/api/transcribe?name=${encodeURIComponent(file.name)}`, {
        method: 'POST',
        body: file,
        headers: { 'Content-Type': 'application/octet-stream' },
      });
      if (!res.ok) {
        let detail = '';
        try { const j = await res.json(); detail = (j as any)?.error || ''; } catch { detail = await res.text().catch(() => ''); }
        throw new Error(detail || `Server error (${res.status})`);
      }
      const buf = await res.arrayBuffer();
      const midi = parseMidiBuffer(buf, file.name.replace(/\.[^.]+$/, '') + '.mid');
      if (!midi.notes.length) throw new Error('No notes were found in this audio.');
      state.midi = midi;
      state.analysis = analyze(midi);
      state.result = null;
      state.presence = { ...state.analysis.suggested };
      renderSong();
      renderFit();
      renderMix();
      const buildBtn = $('build-btn') as HTMLButtonElement | null;
      if (buildBtn) buildBtn.disabled = false;
      setText('build-status', 'Audio converted to notes automatically. The mix is set to the best fit — press Build sheet.');
      return;
    } catch (err: any) {
      console.error(err);
      const msg = (err && err.message) ? String(err.message) : 'Unknown error';
      showError(
        `Could not auto-convert <b>${esc(file.name)}</b> to notes.<br><br>` +
        `<span class="muted">Reason: ${esc(msg)}</span><br><br>` +
        `You can still convert it manually:<br>` +
        `1. Open a terminal in the <code>sky-sheet-maker</code> folder.<br>` +
        `2. Run: <code>python transcribe_mp3.py "FULL_PATH_TO_${esc(file.name)}"</code><br>` +
        `3. Open the generated <code>.mid</code> file here.<br><br>` +
        `<span class="muted">Note: automatic audio-to-notes is a guess and can be messy on busy music. A MIDI file gives the cleanest result.</span>`
      );
      setText('build-status', 'Audio conversion failed (see message above).');
      state.midi = null;
      state.analysis = null;
      state.result = null;
      renderSong();
      renderFit();
      renderMix();
      return;
    }
  }

  if (!isMidi) {
    showError(`This file type is not supported. Please pick a MIDI (.mid / .midi) or an audio file (mp3/wav/ogg/m4a/flac).`);
    return;
  }

  try {
    setText('build-status', 'Reading MIDI...');
    const buf = await file.arrayBuffer();
    const midi = parseMidiBuffer(buf, file.name);
    state.midi = midi;
    state.analysis = analyze(midi);
    state.result = null;
    state.presence = { ...state.analysis.suggested };
    renderSong();
    renderFit();
    renderMix();
    const buildBtn = $('build-btn') as HTMLButtonElement | null;
    if (buildBtn) buildBtn.disabled = midi.notes.length === 0;
    setText('build-status', midi.notes.length ? 'Ready. The mix below is set to the best fit — you can change it, then press Build sheet.' : 'This MIDI has no notes.');
  } catch (err) {
    console.error(err);
    showError('Could not read this MIDI file. Make sure it is a valid .mid/.midi file.');
    setText('build-status', '');
  }
}

function currentSongName(): string {
  const base = state.midi ? state.midi.fileName.replace(/\.[^.]+$/, '') : (state.result?.name || 'song');
  const parts: string[] = [];
  if (state.presence.piano > 0) parts.push('Piano');
  if (state.presence.violin > 0) parts.push('Violin');
  if (state.presence.cello > 0) parts.push('Cello');
  const suffix = parts.length ? ` - ${parts.join('+')}` : '';
  return base + suffix;
}

function doBuild() {
  if (!state.midi) return;
  const autoFit = ($('opt-autofit') as HTMLInputElement | null)?.checked ?? true;
  setText('build-status', 'Building...');
  try {
    const result = buildSheet(state.midi, { presence: state.presence, transpose: autoFit ? 'auto' : 0 });
    // name override
    result.name = currentSongName();
    state.result = result;
    const song = toSpecySong(result);
    state.lastSongJson = song;

    const total = result.tracks.reduce((s, t) => s + t.notes.length, 0);
    const perTrack = result.tracks.map(t => `${t.instrument.label} ${t.notes.length}`).join(', ');
    const warn = result.warnings.length ? ` (${result.warnings.join(' ')})` : '';
    setText('build-status', total > 0 ? `Done: ${total} notes placed (${perTrack}). Loading into composer...${warn}` : `No notes placed.${warn}`);
    ($('download-btn') as HTMLButtonElement | null)!.disabled = total === 0;
    ($('open-newtab-btn') as HTMLButtonElement | null)!.disabled = total === 0;

    if (total > 0) {
      loadIntoComposer(song);
    }
  } catch (err) {
    console.error(err);
    setText('build-status', 'Something went wrong while building. Try different settings.');
  }
}


/* ---------------- Composer embedding ----------------
   The embedded composer is the real Sky Music Nightly app (cloned into public/).
   It stores songs in IndexedDB (database name = game storage id "Sky").
   We write the built song into that DB, then navigate the iframe to /composer/?songId=<id>.
-------------------------------------------------------- */

function openSkyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    // Open existing DB if present (no version force). Same origin as /composer/,
    // so this is the same DB the composer uses (name "Sky", v4).
    const req = indexedDB.open('Sky');
    req.onerror = () => {
      // Retry with version 4 for a fresh DB.
      const req2 = indexedDB.open('Sky', 4);
      req2.onerror = () => reject(req2.error || new Error('Could not open the Sky song database'));
      req2.onsuccess = () => resolve(req2.result);
      req2.onupgradeneeded = () => {
        const db = req2.result;
        for (const store of ['songs', 'themes', 'folders', 'translation']) {
          if (!db.objectStoreNames.contains(store)) {
            db.createObjectStore(store, { keyPath: '_id', autoIncrement: true });
          }
        }
      };
    };
    req.onsuccess = () => {
      const db = req.result;
      // If songs store is missing (unlikely), bump version to create it.
      if (!db.objectStoreNames.contains('songs')) {
        const v = db.version + 1;
        db.close();
        const req2 = indexedDB.open('Sky', v);
        req2.onerror = () => reject(req2.error || new Error('Could not open the Sky song database'));
        req2.onsuccess = () => resolve(req2.result);
        req2.onupgradeneeded = () => {
          const db2 = req2.result;
          for (const store of ['songs', 'themes', 'folders', 'translation']) {
            if (!db2.objectStoreNames.contains(store)) {
              db2.createObjectStore(store, { keyPath: '_id', autoIncrement: true });
            }
          }
        };
        return;
      }
      resolve(db);
    };
    req.onupgradeneeded = () => {
      // Fresh DB (no version specified => v1). Create stores; composer will upgrade later if needed.
      const db = req.result;
      for (const store of ['songs', 'themes', 'folders', 'translation']) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: '_id', autoIncrement: true });
        }
      }
    };
  });
}

function makeSongId(): string {
  const s = () => Math.floor((1 + Math.random()) * 65536).toString(16).substring(1);
  return s() + s() + '-' + s() + '-' + s() + '-' + s();
}

async function saveSongToComposerDb(song: any): Promise<string> {
  // Ensure required fields exist
  const record: any = { ...song };
  if (!record.id) record.id = makeSongId();
  record.folderId = record.folderId ?? null;
  record.type = record.type || 'recorded';
  record.version = record.version || 4;
  record.pitch = record.pitch || 'C';
  record.bpm = typeof record.bpm === 'number' ? record.bpm : 120;
  record.data = record.data || { isComposed: false, isComposedVersion: false, appName: 'Sky' };

  const db = await openSkyDb();
  try {
    return await new Promise<string>((resolve, reject) => {
      const tx = db.transaction(['songs'], 'readwrite');
      const store = tx.objectStore('songs');
      // Insert (autoIncrement _id). This mirrors how the composer stores songs.
      const toPut = { ...record };
      delete toPut._id;
      const req = store.add(toPut);
      req.onsuccess = () => {
        resolve(record.id);
      };
      req.onerror = () => reject(req.error || new Error('Could not save the song into the composer database'));
      tx.onabort = () => reject(tx.error || new Error('Saving to the composer database was aborted'));
    });
  } finally {
    db.close();
  }
}

async function loadIntoComposer(song: any) {
  const status = $('composer-status');
  const frame = $('composer-frame') as HTMLIFrameElement | null;
  try {
    if (status) status.textContent = 'Loading into composer...';
    const id = await saveSongToComposerDb(song);
    state.lastSongId = id;
    if (frame) {
      // Navigate the composer to this song id. (Cache-bust avoids stale iframe state.)
      frame.src = `/composer/index.html?songId=${encodeURIComponent(id)}&t=${Date.now()}`;
    }
    if (status) status.textContent = 'Loaded. Press play in the composer below (give it a moment to load the sounds). If it does not appear, click "Open composer in new tab".';
  } catch (err) {
    console.error(err);
    if (status) status.textContent = 'Could not auto-load into the composer. Use "Download JSON" or "Open composer in new tab", then import the JSON there.';
  }
}

function downloadCurrent() {
  if (!state.lastSongJson) return;
  const name = sanitizeName(state.result?.name || state.lastSongJson.name || 'sky-sheet');
  downloadJson(state.lastSongJson, `${name}.json`);
}

async function openInNewTab() {
  if (!state.lastSongJson) return;
  try {
    const id = state.lastSongId || await saveSongToComposerDb(state.lastSongJson);
    state.lastSongId = id;
    window.open(`/composer/index.html?songId=${encodeURIComponent(id)}`, '_blank');
  } catch (err) {
    console.error(err);
    // fallback: just open composer
    window.open('/composer/index.html', '_blank');
  }
}

/* ---------------- Compare ---------------- */

function normalizeSpecySong(raw: any, fallbackName: string): CompareSong | null {
  if (!raw || typeof raw !== 'object') return null;
  // accept either {tracks:[...]} or array-wrapped
  const obj = Array.isArray(raw) ? raw[0] : raw;
  if (!obj || typeof obj !== 'object') return null;
  // maybe it's a "song" wrapper
  const song = obj.song && obj.song.tracks ? obj.song : obj;
  const tracksRaw = Array.isArray(song.tracks) ? song.tracks : null;
  if (!tracksRaw) return null;
  const tracks = tracksRaw.map((t: any, i: number) => {
    const name = t?.instrument?.name || t?.name || `Track ${i + 1}`;
    const notes: [number, number, number][] = (Array.isArray(t?.notes) ? t.notes : [])
      .map((n: any) => {
        if (Array.isArray(n)) return [Number(n[0]), Number(n[1]), Number(n[2] ?? 120)] as [number, number, number];
        if (n && typeof n === 'object') {
          const key = Number(n.key ?? n.note ?? n.nominal ?? n[0] ?? 0);
          const time = Number(n.time ?? n.timeMs ?? n[1] ?? 0);
          const dur = Number(n.duration ?? n.durationMs ?? n[2] ?? 120);
          return [key, time, dur] as [number, number, number];
        }
        return null;
      })
      .filter(Boolean) as [number, number, number][];
    notes.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const color = name === 'Piano' ? '#7ed7d0' : name === 'Violin' ? '#f2c37b' : name === 'Cello' ? '#cfa6f3' : '#9fb0bc';
    return { name, notes, color };
  });
  return { name: song.name || fallbackName, raw: song, tracks };
}

async function readCompareFile(file: File): Promise<CompareSong | null> {
  const text = await file.text();
  const json = JSON.parse(text);
  return normalizeSpecySong(json, file.name.replace(/\.json$/i, ''));
}

function songStats(song: CompareSong) {
  let total = 0;
  let maxTime = 0;
  const per: { name: string; count: number; holds: number; taps: number; minDur: number; maxDur: number; minNom: number; maxNom: number }[] = [];
  for (const t of song.tracks) {
    let holds = 0, taps = 0, minDur = Infinity, maxDur = 0, minNom = Infinity, maxNom = -Infinity;
    for (const n of t.notes) {
      total++;
      const dur = n[2] ?? 120;
      if (dur > 200) holds++; else taps++;
      if (dur < minDur) minDur = dur;
      if (dur > maxDur) maxDur = dur;
      if (n[0] < minNom) minNom = n[0];
      if (n[0] > maxNom) maxNom = n[0];
      const end = (n[1] ?? 0) + dur;
      if (end > maxTime) maxTime = end;
    }
    per.push({ name: t.name, count: t.notes.length, holds, taps, minDur: isFinite(minDur)?minDur:0, maxDur, minNom: isFinite(minNom)?minNom:0, maxNom: isFinite(maxNom)?maxNom:0 });
  }
  return { total, maxTime, per };
}

function renderCompareSide(which: 'a' | 'b') {
  const song = which === 'a' ? state.compareA : state.compareB;
  const meta = $(`cmp-${which}-meta`);
  const body = $(`cmp-${which}-body`);
  const name = $(`cmp-${which}-name`);
  if (name) name.textContent = song ? song.name : 'No file';
  if (!song) {
    if (meta) meta.textContent = '';
    if (body) body.innerHTML = '<span class="muted">Load a JSON.</span>';
    return;
  }
  const st = songStats(song);
  if (meta) meta.textContent = `${st.total} notes · ${fmtMs(st.maxTime)}`;
  if (body) {
    body.innerHTML = `
      <div class="cmp-tracks">
        ${st.per.map(p => `
          <div class="cmp-track">
            <div class="cmp-track-name"><span class="dot" style="background:${p.name==='Piano'?'#7ed7d0':p.name==='Violin'?'#f2c37b':p.name==='Cello'?'#cfa6f3':'#9fb0bc'}"></span>${esc(p.name)}</div>
            <div class="cmp-track-stats">
              <span><b>${p.count}</b> notes</span>
              <span><b>${p.holds}</b> holds</span>
              <span><b>${p.taps}</b> taps</span>
              <span>range ${p.count ? midiName(p.minNom) + '–' + midiName(p.maxNom) : '-'}</span>
              <span>dur ${p.count ? p.minDur + '–' + p.maxDur + 'ms' : '-'}</span>
            </div>
          </div>`).join('')}
      </div>`;
  }
}

function renderCompare() {
  renderCompareSide('a');
  renderCompareSide('b');
  drawCompare();
  renderCompareDiff();
}

function renderCompareDiff() {
  const box = $('cmp-diff');
  if (!box) return;
  const A = state.compareA;
  const B = state.compareB;
  if (!A || !B) { box.innerHTML = '<span class="muted">Load two sheets to see the differences.</span>'; return; }
  const sa = songStats(A);
  const sb = songStats(B);
  const lines: string[] = [];
  lines.push(`<div class="diff-row"><span>Total notes</span><b>${sa.total}</b><span class="muted">vs</span><b>${sb.total}</b></div>`);
  const names = Array.from(new Set([...sa.per.map(p=>p.name), ...sb.per.map(p=>p.name)]));
  for (const n of names) {
    const pa = sa.per.find(p=>p.name===n);
    const pb = sb.per.find(p=>p.name===n);
    lines.push(`<div class="diff-row"><span>${esc(n)}</span><b>${pa?pa.count:0} notes (${pa?pa.holds:0} holds)</b><span class="muted">vs</span><b>${pb?pb.count:0} notes (${pb?pb.holds:0} holds)</b></div>`);
  }
  // pitch range diff
  const range = (s: CompareSong) => {
    let min=999,max=0; for (const t of s.tracks) for (const n of t.notes) { if(n[0]<min)min=n[0]; if(n[0]>max)max=n[0]; }
    return min===999?'-':`${midiName(min)}–${midiName(max)}`;
  };
  lines.push(`<div class="diff-row"><span>Pitch range</span><b>${range(A)}</b><span class="muted">vs</span><b>${range(B)}</b></div>`);
  lines.push(`<div class="diff-row"><span>Length</span><b>${fmtMs(sa.maxTime)}</b><span class="muted">vs</span><b>${fmtMs(sb.maxTime)}</b></div>`);
  box.innerHTML = lines.join('');
}

function drawCompare() {
  const canvas = $('cmp-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.clientWidth || 1100;
  const cssH = 360;
  const W = Math.floor(cssW * dpr);
  const H = Math.floor(cssH * dpr);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = '#111a21';
  ctx.fillRect(0, 0, cssW, cssH);

  const A = state.compareA;
  const B = state.compareB;
  if (!A && !B) {
    ctx.fillStyle = '#8fa2ae'; ctx.font = '14px Outfit, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText('Load two JSON files to compare them.', cssW/2, cssH/2);
    ctx.restore(); return;
  }

  const pad = { l: 50, r: 16, t: 16, b: 28 };
  const pw = cssW - pad.l - pad.r;
  const ph = cssH - pad.t - pad.b;
  const mid = pad.t + ph / 2;

  // collect range/time
  let minP = 999, maxP = 0, maxT = 1;
  const scan = (s: CompareSong | null) => { if (!s) return; for (const t of s.tracks) for (const n of t.notes) { if(n[0]<minP)minP=n[0]; if(n[0]>maxP)maxP=n[0]; const end=n[1]+(n[2]||120); if(end>maxT)maxT=end; } };
  scan(A); scan(B);
  if (minP===999) { minP=48; maxP=84; }
  minP = Math.max(24, minP - 2); maxP = Math.min(96, maxP + 2);
  const pRange = Math.max(1, maxP - minP);

  const xFor = (ms: number) => pad.l + (ms / maxT) * pw;
  const yFor = (p: number, top: boolean) => {
    const bandTop = top ? pad.t : mid + 6;
    const bandH = ph / 2 - 10;
    return bandTop + bandH - ((p - minP) / pRange) * bandH;
  };

  // divider
  ctx.strokeStyle = '#3a4d5a'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(pad.l, mid); ctx.lineTo(pad.l + pw, mid); ctx.stroke();
  ctx.fillStyle = '#9fb0bc'; ctx.font = '11px Outfit, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline='bottom';
  ctx.fillText('A: ' + (A?A.name:'-'), pad.l + 4, mid - 2);
  ctx.textBaseline='top';
  ctx.fillText('B: ' + (B?B.name:'-'), pad.l + 4, mid + 2);

  // grid
  ctx.strokeStyle = '#1c2a33';
  const step = maxT > 120000 ? 15000 : maxT > 60000 ? 10000 : 5000;
  for (let t=0; t<=maxT; t+=step) {
    const x=xFor(t); ctx.beginPath(); ctx.moveTo(x,pad.t); ctx.lineTo(x,pad.t+ph); ctx.stroke();
    ctx.fillStyle='#7f93a1'; ctx.font='10px Outfit, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText(fmtMs(t), x, pad.t+ph+6);
  }

  const drawSong = (s: CompareSong | null, top: boolean) => {
    if (!s) return;
    for (const tr of s.tracks) {
      ctx.fillStyle = tr.color;
      ctx.globalAlpha = 0.85;
      for (const n of tr.notes) {
        const x = xFor(n[1]);
        const w = Math.max(2, xFor(n[1] + Math.max(60, n[2]||120)) - x);
        const y = yFor(n[0], top) - 2;
        ctx.fillRect(x, y, w, 4);
      }
      ctx.globalAlpha = 1;
    }
  };
  drawSong(A, true);
  drawSong(B, false);

  // labels
  ctx.fillStyle='#8fa2ae'; ctx.font='10px Outfit, sans-serif'; ctx.textAlign='right'; ctx.textBaseline='middle';
  for (const p of [minP, Math.round((minP+maxP)/2), maxP]) {
    ctx.fillText(midiName(p), pad.l-6, yFor(p,true));
    ctx.fillText(midiName(p), pad.l-6, yFor(p,false));
  }

  ctx.restore();
}


/* ---------------- Wiring ---------------- */

function wire() {

  // file input
  const fileInput = $('file-input') as HTMLInputElement | null;
  if (fileInput) fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (f) handleFile(f);
    fileInput.value = '';
  });

  // dropzone
  const dz = $('dropzone');
  if (dz) {
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('is-drag'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('is-drag'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault(); dz.classList.remove('is-drag');
      const f = (e as DragEvent).dataTransfer?.files?.[0];
      if (f) handleFile(f);
    });
    dz.addEventListener('click', (e) => {
      // avoid double-trigger when clicking the label/button itself
      if ((e.target as HTMLElement).closest('label') || (e.target as HTMLElement).closest('button')) return;
      fileInput?.click();
    });
    dz.addEventListener('keydown', (e) => {
      if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); fileInput?.click(); }
    });
  }

  // build
  $('build-btn')?.addEventListener('click', doBuild);
  $('reset-fit-btn')?.addEventListener('click', () => { applySuggestedPresence(); setText('build-status', 'Reset to the best fit.'); });
  $('download-btn')?.addEventListener('click', downloadCurrent);
  $('open-newtab-btn')?.addEventListener('click', openInNewTab);

  // compare inputs
  const cmpA = $('cmp-a-input') as HTMLInputElement | null;
  if (cmpA) cmpA.addEventListener('change', async () => {
    const f = cmpA.files?.[0];
    if (!f) return;
    try {
      state.compareA = await readCompareFile(f);
      setText('compare-status', `Loaded A: ${f.name}`);
      renderCompare();
    } catch (e) { console.error(e); setText('compare-status', 'Could not read file A.'); }
    cmpA.value = '';
  });
  const cmpB = $('cmp-b-input') as HTMLInputElement | null;
  if (cmpB) cmpB.addEventListener('change', async () => {
    const f = cmpB.files?.[0];
    if (!f) return;
    try {
      state.compareB = await readCompareFile(f);
      setText('compare-status', `Loaded B: ${f.name}`);
      renderCompare();
    } catch (e) { console.error(e); setText('compare-status', 'Could not read file B.'); }
    cmpB.value = '';
  });

  $('cmp-a-good')?.addEventListener('click', async () => {
    try {
      const res = await fetch('/examples/Surinukeru_Kokoro_good_reference.json');
      const json = await res.json();
      state.compareA = normalizeSpecySong(json, 'Surinukeru Kokoro (good reference)');
      setText('compare-status', 'Loaded the good reference as A.');
      renderCompare();
    } catch (e) { console.error(e); setText('compare-status', 'Could not load the good reference.'); }
  });

  $('cmp-b-built')?.addEventListener('click', () => {
    if (!state.lastSongJson) { setText('compare-status', 'No built sheet yet. Build one first.'); return; }
    state.compareB = normalizeSpecySong(state.lastSongJson, state.result?.name || 'Built sheet');
    setText('compare-status', 'Loaded the last built sheet as B.');
    renderCompare();
  });

  $('compare-btn')?.addEventListener('click', () => { renderCompare(); setText('compare-status', 'Compared.'); });

  window.addEventListener('resize', () => {
    drawFitGraph(state.midi);
    drawCompare();
  });
}

function init() {
  wire();
  renderSong();
  renderFit();
  renderMix();
}

init();
