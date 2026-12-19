
import '@fontsource-variable/outfit';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/instrument-serif';
import './style.css';

import { parseMidiBuffer } from './parseMidi';
import { analyze, suggest, fmtDuration } from './analyze';
import { buildSheet, toSpecySong, toSpecySingleTrack, downloadJson, sanitizeName } from './convert';
import { INSTRUMENTS, getInstrument, midiName } from './instruments';
import type { ParsedMidi, Suggestion, BuildResult, InstrumentId } from './types';
import type { BuildOptions } from './convert';
import { PlayerEngine, parseSpecySong, tracksFromBuildResult, songDurationMs, mixToSpecySong } from './player';
import type { PlayerSong } from './player';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const state: {
  midi: ParsedMidi | null;
  suggestion: Suggestion | null;
  result: BuildResult | null;
  mode: 'auto' | 'single' | 'custom';
  selected: Set<InstrumentId>;
} = {
  midi: null,
  suggestion: null,
  result: null,
  mode: 'auto',
  selected: new Set(['Piano', 'Violin', 'Cello']),
};

const player = new PlayerEngine();

function setStatus(msg: string) { $('build-status').textContent = msg; }

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

function renderSong() {
  const meta = $('file-meta');
  const stats = $('song-stats');
  const nameEl = $('file-name');
  if (!state.midi) {
    meta.textContent = 'No file loaded';
    nameEl.hidden = true;
    stats.innerHTML = '';
    return;
  }
  const m = state.midi;
  meta.textContent = `${m.notes.length} notes · ${fmtDuration(m.duration)}`;
  nameEl.hidden = false;
  nameEl.textContent = m.fileName;
  const a = analyze(m);
  const range = m.notes.length ? `${midiName(a.minMidi)} – ${midiName(a.maxMidi)}` : '-';
  const tracks = m.tracks.filter(t => t.noteCount > 0).map(t => escapeHtml(t.name)).slice(0, 6);
  stats.innerHTML = `
    <div class="stat"><div class="stat-k">Length</div><div class="stat-v">${fmtDuration(m.duration)}</div></div>
    <div class="stat"><div class="stat-k">Tempo</div><div class="stat-v">${m.bpm ? Math.round(m.bpm) + ' BPM' : 'Unknown'}</div></div>
    <div class="stat"><div class="stat-k">Notes</div><div class="stat-v">${m.notes.length}</div></div>
    <div class="stat"><div class="stat-k">Range</div><div class="stat-v">${range}</div></div>
    <div class="stat"><div class="stat-k">Below C4</div><div class="stat-v">${a.belowC4}</div></div>
    <div class="stat"><div class="stat-k">C4–C6</div><div class="stat-v">${a.inC4C6}</div></div>
    <div class="stat"><div class="stat-k">Above C6</div><div class="stat-v">${a.aboveC6}</div></div>
    <div class="stat"><div class="stat-k">Sustained</div><div class="stat-v">${a.sustainedNotes}</div></div>
  ` + (tracks.length ? `<div class="tracks-line muted small">Tracks: ${tracks.join(', ')}${m.tracks.filter(t => t.noteCount > 0).length > 6 ? '…' : ''}</div>` : '');
}

function renderSuggestion() {
  const box = $('suggestion-box');
  const s = state.suggestion;
  if (!s || !state.midi) {
    box.innerHTML = `<p class="muted">Load a MIDI to see what instruments fit it best.</p>`;
    return;
  }
  const a = s.analysis;
  const chips = s.recommendedInstruments.map(id => {
    const inst = getInstrument(id);
    return `<span class="chip" style="--chip:${inst.color}"><span class="chip-dot"></span>${escapeHtml(inst.label)}</span>`;
  }).join('');
  const warns = s.warnings.map(w => `<li>${escapeHtml(w)}</li>`).join('');
  box.innerHTML = `
    <div class="suggestion-head">
      <div>
        <div class="eyebrow">Suggested</div>
        <div class="suggestion-title">${escapeHtml(s.headline)}</div>
      </div>
      <button id="use-suggested" class="btn ghost small" type="button">Use suggested</button>
    </div>
    <p class="suggestion-reason">${escapeHtml(s.reason)}</p>
    <div class="chips">${chips}</div>
    ${warns ? `<ul class="warn-list">${warns}</ul>` : ''}
    <div class="muted small" style="margin-top:10px">Detected: ${escapeHtml(a.likelyStyle)}${a.likelyMelodyProgram ? ` (MIDI program hints: ${escapeHtml(a.likelyMelodyProgram)})` : ''}. Range ${a.totalNotes ? midiName(a.minMidi) + '–' + midiName(a.maxMidi) : '—'}.</div>
  `;
  const btn = document.getElementById('use-suggested');
  if (btn) btn.addEventListener('click', () => {
    state.mode = s.recommendedMode === 'single' ? 'single' : 'auto';
    state.selected = new Set(s.recommendedInstruments);
    syncModeUI();
    ($('single-instrument') as HTMLSelectElement).value = s.recommendedSingle;
    ($('melody-only') as HTMLInputElement).checked = s.melodyOnlyRecommended;
    renderCustomPicks();
    setStatus('Suggested setup applied.');
  });
}

function syncModeUI() {
  document.querySelectorAll<HTMLButtonElement>('#mode-seg .seg-btn').forEach(btn => {
    const on = btn.dataset.mode === state.mode;
    btn.classList.toggle('is-active', on);
  });
  $('single-options').style.display = state.mode === 'single' ? 'block' : 'none';
  $('custom-options').style.display = state.mode === 'custom' ? 'block' : 'none';
}

function renderInstrumentSelect() {
  const sel = $('single-instrument') as HTMLSelectElement;
  sel.innerHTML = INSTRUMENTS.map(i => `<option value="${i.id}">${i.label} — ${i.description}</option>`).join('');
  sel.value = 'Piano';
}

function renderCustomPicks() {
  const box = $('instrument-picks');
  box.innerHTML = INSTRUMENTS.map(i => {
    const on = state.selected.has(i.id);
    return `
      <label class="pick ${on ? 'is-on' : ''}" style="--chip:${i.color}">
        <input type="checkbox" data-inst="${i.id}" ${on ? 'checked' : ''} />
        <span class="pick-dot"></span>
        <span class="pick-name">${escapeHtml(i.label)}</span>
        <span class="pick-meta">${i.register} · ${i.supportsHold ? 'holds' : 'taps'}</span>
      </label>`;
  }).join('');
  box.querySelectorAll<HTMLInputElement>('input[data-inst]').forEach(inp => {
    inp.addEventListener('change', () => {
      const id = inp.dataset.inst as InstrumentId;
      if (inp.checked) state.selected.add(id); else state.selected.delete(id);
      renderCustomPicks();
    });
  });
}

function getBuildOptions(): BuildOptions {
  const instruments = [...state.selected];
  const pres = (($('opt-violin-presence') as HTMLSelectElement)?.value as 'normal' | 'more' | 'max') || 'more';
  const celloPres = (($('opt-cello-presence') as HTMLSelectElement)?.value as 'normal' | 'more') || 'normal';
  const preset = (($('preset') as HTMLSelectElement)?.value) || 'balanced';
  const tSel = (($('opt-transpose-semis') as HTMLSelectElement)?.value) ?? 'auto';
  const transposeSemis = tSel === 'auto' ? 'auto' : Number(tSel);
  return {
    mode: state.mode,
    instruments,
    singleInstrument: (($('single-instrument') as HTMLSelectElement).value as InstrumentId) || 'Piano',
    melodyOnly: ($('melody-only') as HTMLInputElement).checked,
    autoFit: ($('opt-transpose') as HTMLInputElement).checked,
    transposeSemis,
    holds: ($('opt-holds') as HTMLInputElement).checked,
    pianoTaps: ($('opt-piano-taps') as HTMLInputElement).checked,
    melodyLineOnly: ($('opt-melody-line') as HTMLInputElement).checked,
    preferCello: ($('opt-prefer-cello') as HTMLInputElement).checked,
    violinPresence: pres,
    celloPresence: celloPres,
    preset,
  };
}

function renderResult() {
  const box = $('result-box');
  const meta = $('result-meta');
  const actions = $('download-actions');
  const r = state.result;
  if (!r) {
    meta.textContent = 'Nothing built yet';
    box.innerHTML = `<p class="muted">Build a sheet to preview and download it.</p>`;
    actions.style.display = 'none';
    return;
  }
  const total = r.tracks.reduce((s, t) => s + t.notes.length, 0);
  meta.textContent = `${r.tracks.length} track${r.tracks.length === 1 ? '' : 's'} · ${total} notes placed`;
  const warns = r.warnings.map(w => `<li>${escapeHtml(w)}</li>`).join('');
  const trackCards = r.tracks.map((t, idx) => {
    const notes = t.notes;
    const first = notes[0]?.timeMs ?? 0;
    const last = notes.length ? (notes[notes.length - 1].timeMs + notes[notes.length - 1].durationMs) : 0;
    const role = t.role === 'melody' ? 'Melody / lead' : t.role === 'bass' ? 'Bass / low bed' : t.role === 'accompaniment' ? 'Accompaniment' : 'Single part';
    const holdInfo = notes.some(n => n.durationMs > 200) ? 'holds' : 'taps';
    return `
      <div class="track-card">
        <div class="track-top">
          <span class="chip" style="--chip:${t.instrument.color}"><span class="chip-dot"></span>${escapeHtml(t.instrument.label)}</span>
          <span class="muted small">${escapeHtml(role)}</span>
        </div>
        <div class="track-stats">
          <span><strong>${notes.length}</strong> notes</span>
          <span><strong>${fmtDuration(first / 1000)}</strong> start</span>
          <span><strong>${fmtDuration(last / 1000)}</strong> end</span>
          <span><strong>${holdInfo}</strong></span>
        </div>
        <button class="btn ghost small dl-part" data-idx="${idx}" type="button">Download this part</button>
      </div>`;
  }).join('');

  box.innerHTML = `
    <div class="result-summary">
      <div class="result-line"><strong>${escapeHtml(r.name)}</strong> · ${r.bpm} BPM · ${r.stats.totalSourceNotes} source notes → ${r.stats.placedNotes} placed</div>
      <div class="muted small">Lifted to fit range: ${r.stats.liftedNotes} · black-key snaps: ${r.stats.snappedNotes}</div>
      ${warns ? `<ul class="warn-list">${warns}</ul>` : ''}
    </div>
    <div class="track-grid">${trackCards}</div>
  `;

  actions.style.display = 'flex';
  box.querySelectorAll<HTMLButtonElement>('.dl-part').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const t = r.tracks[idx];
      if (!t) return;
      const obj = toSpecySingleTrack(r, t);
      downloadJson(obj, `${sanitizeName(r.name)}_${sanitizeName(t.instrument.label)}_SkySheet.json`);
    });
  });
}

async function handleFile(file: File) {
  $('file-error').hidden = true;
  const lower = file.name.toLowerCase();
  const isAudio = lower.endsWith('.mp3') || lower.endsWith('.wav') || lower.endsWith('.ogg') || lower.endsWith('.m4a') || lower.endsWith('.flac') || (file.type || '').startsWith('audio/');
  if (isAudio) {
    $('file-error').hidden = false;
    $('file-error').innerHTML = `This is an audio file (<b>${escapeHtml(file.name)}</b>). This app reads MIDI notes directly — it can't turn audio into notes by itself.<br><br>` +
      `To use an MP3/audio: open a terminal in the <code>sky-sheet-maker</code> folder and run:<br>` +
      `<code>python transcribe_mp3.py "${escapeHtml(file.name)}"</code><br><br>` +
      `It will create a <code>.mid</code> file next to your audio. Drop that .mid here. ` +
      `<span class="muted">(Install once: <code>pip install basic-pitch</code>. Auto-transcribed audio is usually messier than a hand-made sheet, so you'll still want to pick a preset / tweak.)</span>`;
    setStatus('MP3 needs transcription first (see message above).');
    return;
  }
  setStatus('Reading MIDI…');
  try {
    const buf = await file.arrayBuffer();
    const midi = parseMidiBuffer(buf, file.name);
    state.midi = midi;
    state.suggestion = suggest(midi);
    state.result = null;
    // Keep the proven default mix/preset; the suggestion is shown but not forced (user can click "Use suggested").
    if (!state.selected || state.selected.size === 0) state.selected = new Set(['Piano','Violin','Cello']);
    state.mode = 'custom';
    ($('single-instrument') as HTMLSelectElement).value = state.suggestion.recommendedSingle;
    ($('melody-only') as HTMLInputElement).checked = state.suggestion.melodyOnlyRecommended;
    const tsel = $('opt-transpose-semis') as HTMLSelectElement | null;
    if (tsel) tsel.value = 'auto';
    renderSong();
    renderSuggestion();
    syncModeUI();
    renderCustomPicks();
    renderResult();
    ($('build-btn') as HTMLButtonElement).disabled = midi.notes.length === 0;
    setStatus(midi.notes.length ? 'Ready to build. (Tip: for this song the "Balanced" preset is the cleanest starting point.)' : 'This MIDI has no notes.');
  } catch (err: any) {
    console.error(err);
    $('file-error').hidden = false;
    $('file-error').textContent = 'Could not read this MIDI file. Make sure it is a valid .mid/.midi file.';
    setStatus('');
  }
}

function loadDemo() {
  const bytes = buildDemoMidi();
  const bytesArr = new Uint8Array(bytes);
  const blob = new Blob([bytesArr.buffer as ArrayBuffer], { type: 'audio/midi' });
  const file = new File([blob], 'demo-arpeggio.mid', { type: 'audio/midi' });
  handleFile(file);
}

function buildDemoMidi(): Uint8Array {
  function vl(v: number): number[] { const out: number[] = []; let buffer = v & 0x7f; while ((v >>= 7)) { buffer <<= 8; buffer |= ((v & 0x7f) | 0x80); } while (true) { out.push(buffer & 0xff); if (buffer & 0x80) buffer >>= 8; else break; } return out; }
  function u16(n: number) { return [(n >> 8) & 255, n & 255]; }
  function u32(n: number) { return [(n >> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function str(s: string) { return Array.from(s).map(c => c.charCodeAt(0)); }
  const events: number[] = [];
  const push = (...xs: number[]) => events.push(...xs);
  push(0, 0xFF, 0x51, 3, 0x07, 0xA1, 0x20); // 120bpm
  const name = str('Demo');
  push(0, 0xFF, 0x03, name.length, ...name);
  const seq: Array<[number, number, number, number]> = [
    [0, 480, 60, 90], [0, 480, 64, 80], [0, 480, 67, 80],
    [480, 480, 62, 90], [480, 480, 65, 80], [480, 480, 69, 80],
    [960, 480, 64, 90], [960, 480, 67, 80], [960, 480, 71, 80],
    [1440, 960, 65, 90], [1440, 960, 69, 80], [1440, 960, 72, 85],
    [2400, 480, 67, 95], [2880, 480, 69, 95], [3360, 960, 72, 100],
    [4320, 480, 71, 90], [4800, 480, 69, 90], [5280, 960, 67, 95],
    [6240, 960, 60, 90], [6240, 960, 64, 85], [6240, 960, 67, 85], [6240, 960, 72, 90],
  ];
  type Ev = { tick: number; on: boolean; midi: number; vel: number };
  const evs: Ev[] = [];
  for (const [t, d, m, v] of seq) { evs.push({ tick: t, on: true, midi: m, vel: v }); evs.push({ tick: t + d, on: false, midi: m, vel: 64 }); }
  evs.sort((a, b) => a.tick - b.tick || (a.on ? 1 : -1));
  let last = 0;
  for (const e of evs) { const dt = e.tick - last; last = e.tick; push(...vl(dt)); push(e.on ? 0x90 : 0x80, e.midi, e.on ? e.vel : 0); }
  push(0, 0xFF, 0x2F, 0);
  const header = [...str('MThd'), ...u32(6), ...u16(0), ...u16(1), ...u16(480)];
  const track = [...str('MTrk'), ...u32(events.length), ...events];
  return new Uint8Array([...header, ...track]);
}

/* ---------------- Player UI ---------------- */

function fmtTimeMs(ms: number): string {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  const t = Math.floor((total * 10) % 10);
  return `${m}:${String(s).padStart(2, '0')}.${t}`;
}

function renderPlayer() {
  const meta = $('player-meta');
  const list = $('track-list');
  const tracks = player.tracks;
  const dur = player.durationMs;
  if (tracks.length === 0) {
    meta.textContent = 'Build a sheet or import a sheet JSON to play it here';
    list.innerHTML = `<div class="muted small">No tracks loaded.</div>`;
  } else {
    const totalNotes = tracks.reduce((s, t) => s + t.notes.length, 0);
    meta.textContent = `${tracks.length} track${tracks.length === 1 ? '' : 's'} · ${totalNotes} notes · ${fmtTimeMs(dur)}`;
    list.innerHTML = tracks.map(t => renderTrackRow(t)).join('');
    wireTrackRowEvents();
  }
  const exportBtn = $('pl-export') as HTMLButtonElement | null;
  if (exportBtn) exportBtn.disabled = tracks.length === 0;
  syncTransport();
  drawViz();
}

function renderTrackRow(t: { id: string; name: string; instrumentId: InstrumentId; volume: number; muted: boolean; solo: boolean; notes: any[]; color: string; source?: string }): string {
  const instOptions = INSTRUMENTS.map(i => `<option value="${i.id}" ${i.id === t.instrumentId ? 'selected' : ''}>${escapeHtml(i.label)}</option>`).join('');
  const src = t.source && t.source !== t.name ? ` · from ${t.source}` : '';
  return `
    <div class="track-row ${t.muted ? 'is-muted' : ''} ${t.solo ? 'is-solo' : ''}" data-track-id="${t.id}">
      <span class="track-color" style="background:${t.color}"></span>
      <div class="track-main">
        <div class="track-name" title="${escapeHtml(t.name)}">${escapeHtml(t.name)}</div>
        <div class="track-sub muted small" title="${escapeHtml(t.source ?? '')}">${t.notes.length} notes${escapeHtml(src)}</div>
      </div>
      <select class="select small-select track-inst" data-action="inst" data-id="${t.id}" title="Instrument">${instOptions}</select>
      <div class="track-vol">
        <label class="muted small">Vol</label>
        <input class="vol-range" data-action="vol" data-id="${t.id}" type="range" min="0" max="100" value="${Math.round(t.volume * 100)}" />
      </div>
      <button class="btn ghost tiny ${t.muted ? 'is-on' : ''}" data-action="mute" data-id="${t.id}" type="button" title="Mute">M</button>
      <button class="btn ghost tiny ${t.solo ? 'is-on' : ''}" data-action="solo" data-id="${t.id}" type="button" title="Solo">S</button>
      <button class="btn ghost tiny danger" data-action="remove" data-id="${t.id}" type="button" title="Remove track">×</button>
    </div>`;
}

function wireTrackRowEvents() {
  const list = $('track-list');
  list.querySelectorAll<HTMLSelectElement>('select[data-action="inst"]').forEach(sel => {
    sel.onchange = () => { player.setTrackInstrument(sel.dataset.id!, sel.value as InstrumentId); renderPlayer(); };
  });
  list.querySelectorAll<HTMLInputElement>('input[data-action="vol"]').forEach(inp => {
    inp.oninput = () => { player.setTrackVolume(inp.dataset.id!, Number(inp.value) / 100); };
  });
  list.querySelectorAll<HTMLButtonElement>('button[data-action="mute"]').forEach(btn => {
    btn.onclick = () => { player.toggleMute(btn.dataset.id!); renderPlayer(); };
  });
  list.querySelectorAll<HTMLButtonElement>('button[data-action="solo"]').forEach(btn => {
    btn.onclick = () => { player.toggleSolo(btn.dataset.id!); renderPlayer(); };
  });
  list.querySelectorAll<HTMLButtonElement>('button[data-action="remove"]').forEach(btn => {
    btn.onclick = () => { player.removeTrack(btn.dataset.id!); renderPlayer(); };
  });
}

function syncTransport() {
  const cur = player.getPositionMs();
  const dur = Math.max(player.durationMs, 1);
  $('pl-time-cur').textContent = fmtTimeMs(cur);
  $('pl-time-dur').textContent = fmtTimeMs(player.durationMs);
  const seek = $('pl-seek') as HTMLInputElement;
  if (!seek.matches(':active')) {
    seek.max = String(Math.max(1, Math.floor(dur)));
    seek.value = String(Math.floor(Math.min(cur, dur)));
  }
  const icon = $('pl-play-icon');
  icon.innerHTML = player.playing
    ? '<path d="M7 5h3v14H7zm7 0h3v14h-3z"/>'
    : '<path d="M8 5v14l11-7z"/>';
  ($('pl-play') as HTMLButtonElement).title = player.playing ? 'Pause' : 'Play';
  ($('pl-loop') as HTMLInputElement).checked = player.loop;
}

function drawViz() {
  const canvas = $('viz-canvas') as HTMLCanvasElement;
  const wrap = $('viz-wrap');
  const empty = $('viz-empty');
  const tracks = player.tracks;
  if (tracks.length === 0) {
    empty.style.display = 'flex';
    canvas.style.display = 'none';
    return;
  }
  empty.style.display = 'none';
  canvas.style.display = 'block';

  const rect = wrap.getBoundingClientRect();
  const cssW = Math.max(300, Math.floor(rect.width - 2));
  const cssH = 260;
  const dpr = window.devicePixelRatio || 1;
  const W = Math.floor(cssW * dpr);
  const H = Math.floor(cssH * dpr);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';

  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);

  // background
  ctx.fillStyle = '#0f181f';
  ctx.fillRect(0, 0, cssW, cssH);

  const padL = 46;
  const padR = 10;
  const padT = 10;
  const padB = 24;
  const plotW = cssW - padL - padR;
  const plotH = cssH - padT - padB;
  const dur = Math.max(player.durationMs, 1000);

  // pitch range from notes
  let minP = 127; let maxP = 0;
  for (const t of tracks) for (const n of t.notes) { if (n.nominal < minP) minP = n.nominal; if (n.nominal > maxP) maxP = n.nominal; }
  if (minP > maxP) { minP = 48; maxP = 84; }
  minP = Math.max(0, minP - 2);
  maxP = Math.min(127, maxP + 2);
  const pRange = Math.max(1, maxP - minP);

  const xForMs = (ms: number) => padL + (ms / dur) * plotW;
  const yForPitch = (p: number) => padT + (1 - (p - minP) / pRange) * plotH;

  // grid lines (pitch)
  ctx.strokeStyle = '#22313c';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#7f93a1';
  ctx.font = '10px Outfit, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let p = Math.ceil(minP / 12) * 12; p <= maxP; p += 12) {
    const y = yForPitch(p);
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(cssW - padR, y); ctx.stroke();
    ctx.fillText(midiName(p), padL - 6, y);
  }

  // time grid
  const step = dur > 120000 ? 15000 : dur > 60000 ? 10000 : dur > 20000 ? 5000 : 2000;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let t = 0; t <= dur; t += step) {
    const x = xForMs(t);
    ctx.strokeStyle = '#1c2a33';
    ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
    ctx.fillStyle = '#7f93a1';
    ctx.fillText(fmtTimeMs(t), x, padT + plotH + 4);
  }

  // notes
  const anySolo = tracks.some(t => t.solo);
  for (const track of tracks) {
    const active = !track.muted && (!anySolo || track.solo);
    ctx.globalAlpha = active ? 0.9 : 0.18;
    ctx.fillStyle = track.color;
    ctx.strokeStyle = track.color;
    for (const n of track.notes) {
      const x = xForMs(n.timeMs);
      const w = Math.max(2, xForMs(n.timeMs + Math.max(60, n.durationMs)) - x);
      const y = yForPitch(n.nominal) - 3;
      const h = 6;
      roundRect(ctx, x, y, w, h, 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // playhead
  const pos = player.getPositionMs();
  const px = xForMs(pos);
  ctx.strokeStyle = '#f6f3ea';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + plotH); ctx.stroke();
  ctx.fillStyle = '#f6f3ea';
  ctx.beginPath();
  ctx.moveTo(px - 5, padT); ctx.lineTo(px + 5, padT); ctx.lineTo(px, padT + 8); ctx.closePath();
  ctx.fill();

  // border
  ctx.strokeStyle = '#314452';
  ctx.lineWidth = 1;
  ctx.strokeRect(padL, padT, plotW, plotH);

  ctx.restore();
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

function loadSongIntoPlayer(song: PlayerSong) {
  player.loadSong(song);
  renderPlayer();
}

function addSongToPlayer(song: PlayerSong) {
  // if empty, load as main
  if (player.tracks.length === 0) { loadSongIntoPlayer(song); return; }
  player.addTracks(song.tracks, song.name);
  renderPlayer();
}

async function handleImportSheet(files: FileList | null) {
  if (!files || files.length === 0) return;
  for (const file of Array.from(files)) {
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const song = parseSpecySong(json, file.name);
      if (!song) {
        alert(`Could not read "${file.name}" as a Sky/Specy sheet JSON.`);
        continue;
      }
      addSongToPlayer(song);
    } catch (err) {
      console.error(err);
      alert(`Could not read "${file.name}".`);
    }
  }
}

function wire() {
  const applyPreset = (name: string) => {
    const mel = $('opt-melody-line') as HTMLInputElement;
    const cello = $('opt-prefer-cello') as HTMLInputElement;
    const pres = $('opt-violin-presence') as HTMLSelectElement;
    const celloPres = $('opt-cello-presence') as HTMLSelectElement;
    const holds = $('opt-holds') as HTMLInputElement;
    const taps = $('opt-piano-taps') as HTMLInputElement;
    // defaults (balanced / "good")
    mel.checked = true; cello.checked = true; pres.value = 'more'; celloPres.value = 'normal'; holds.checked = true; taps.checked = true;
    // presets force custom mode so the chosen instruments are actually used
    state.mode = 'custom';
    state.selected = new Set(['Piano','Violin','Cello'] as any);
    if (name === 'more-violin') { pres.value = 'max'; }
    else if (name === 'less-violin') { pres.value = 'normal'; }
    else if (name === 'piano-violin') { state.selected = new Set(['Piano','Violin'] as any); }
    else if (name === 'piano-violin-cello') { pres.value = 'more'; celloPres.value = 'normal'; }
    else if (name === 'more-cello') { celloPres.value = 'more'; pres.value = 'more'; }
    else if (name === 'raw') { mel.checked = false; pres.value = 'max'; celloPres.value = 'more'; }
    else { /* balanced */ pres.value = 'more'; celloPres.value = 'normal'; }
    syncModeUI();
    renderCustomPicks();
  };
  ($('preset') as HTMLSelectElement).addEventListener('change', (e) => applyPreset((e.target as HTMLSelectElement).value));
  applyPreset('balanced');

  const input = $('file-input') as HTMLInputElement;
  input.addEventListener('change', () => { const f = input.files?.[0]; if (f) handleFile(f); });
  const input2 = document.getElementById('file-input-2') as HTMLInputElement | null;
  if (input2) input2.addEventListener('change', async () => {
    const f = input2.files?.[0];
    if (!f) return;
    if (!state.midi) { await handleFile(f); input2.value=''; return; }
    try {
      setStatus('Merging second MIDI…');
      const buf = await f.arrayBuffer();
      const midi2 = parseMidiBuffer(buf, f.name);
      // merge notes; keep base name
      const merged = { ...state.midi, notes: [...state.midi.notes, ...midi2.notes], tracks: [...state.midi.tracks, ...midi2.tracks] , duration: Math.max(state.midi.duration, midi2.duration) };
      merged.notes.sort((a:any,b:any)=>a.time-b.time || a.midi-b.midi);
      state.midi = merged as any;
      state.suggestion = suggest(state.midi as any);
      renderSong();
      renderSuggestion();
      setStatus(`Merged ${f.name}. Total notes: ${merged.notes.length}. Now build.`);
    } catch (e) { console.error(e); setStatus('Could not merge that MIDI.'); }
    input2.value = '';
  });
  const dz = $('dropzone');
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('is-drag'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('is-drag'));
  dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('is-drag'); const f = e.dataTransfer?.files?.[0]; if (f) handleFile(f); });
  dz.addEventListener('click', () => input.click());
  dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  $('demo-btn').addEventListener('click', loadDemo);
  document.querySelectorAll<HTMLButtonElement>('#mode-seg .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.mode = (btn.dataset.mode as any) || 'auto'; syncModeUI(); });
  });

  $('build-btn').addEventListener('click', () => {
    if (!state.midi) return;
    try {
      setStatus('Building…');
      const opts = getBuildOptions();
      if (opts.mode === 'auto' && state.suggestion) {
        // keep the proven default mix for generic MIDI unless the user picked a preset/mode explicitly
        opts.instruments = ['Piano', 'Violin', 'Cello'] as any;
      } else if (opts.mode === 'custom') {
        opts.instruments = [...state.selected];
        if (opts.instruments.length === 0) { setStatus('Pick at least one instrument.'); return; }
      }
      const result = buildSheet(state.midi, opts);
      state.result = result;
      renderResult();
      if (result.tracks.length === 0) {
        setStatus('No notes could be placed. Try a different instrument or turn on auto-fit.');
      } else {
        setStatus(`Done — ${result.tracks.length} track(s), ${result.stats.placedNotes} notes. Loaded into the player below.`);
        loadSongIntoPlayer(tracksFromBuildResult(result));
      }
    } catch (err) {
      console.error(err);
      setStatus('Something went wrong while building. Try a different setting.');
    }
  });

  $('dl-combined').addEventListener('click', () => {
    const r = state.result; if (!r) return;
    downloadJson(toSpecySong(r), `${sanitizeName(r.name)}_SkySheet.json`);
  });

  // player controls
  $('pl-play').addEventListener('click', () => { player.togglePlay(); syncTransport(); drawViz(); });
  $('pl-stop').addEventListener('click', () => { player.stop(); syncTransport(); drawViz(); });
  $('pl-restart').addEventListener('click', () => { player.seek(0); syncTransport(); drawViz(); });
  ($('pl-seek') as HTMLInputElement).addEventListener('input', (e) => {
    const ms = Number((e.target as HTMLInputElement).value);
    player.seek(ms);
    syncTransport();
    drawViz();
  });
  ($('pl-speed') as HTMLSelectElement).addEventListener('change', (e) => {
    player.setSpeed(Number((e.target as HTMLSelectElement).value));
  });
  ($('pl-loop') as HTMLInputElement).addEventListener('change', (e) => {
    player.setLoop((e.target as HTMLInputElement).checked);
  });

  // click on viz to seek
  const canvas = $('viz-canvas') as HTMLCanvasElement;
  canvas.addEventListener('click', (e) => {
    if (player.durationMs <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const padL = 46; const padR = 10;
    const plotW = rect.width - padL - padR;
    const ratio = Math.max(0, Math.min(1, (x - padL) / Math.max(1, plotW)));
    player.seek(ratio * player.durationMs);
    syncTransport();
    drawViz();
  });

  // import sheet json
  const importInput = $('import-sheet-input') as HTMLInputElement;
  importInput.addEventListener('change', async () => {
    await handleImportSheet(importInput.files);
    importInput.value = '';
  });

  $('pl-clear').addEventListener('click', () => { player.clearTracks(); renderPlayer(); });
  $('pl-load-good').addEventListener('click', async () => {
    try {
      setStatus('Loading reference…');
      const res = await fetch('/examples/Surinukeru_Kokoro_good_reference.json');
      if (!res.ok) throw new Error('not found');
      const json = await res.json();
      const song = parseSpecySong(json, 'Surinukeru_Kokoro_good_reference.json');
      if (!song) throw new Error('bad file');
      loadSongIntoPlayer(song);
      setStatus('Loaded the known-good hand-made reference (Piano+Violin+Cello). This is the target sound.');
    } catch (e) {
      console.error(e);
      setStatus('Could not load the reference file.');
    }
  });
  $('pl-export-mix').addEventListener('click', () => {
    if (player.tracks.length === 0) { setStatus('Nothing to export yet.'); return; }
    const obj = {
      name: `${player.songName || 'Mixed'} (Sky sheet)`,
      type: 'recorded',
      version: 4,
      folderId: null,
      pitch: 'C',
      bpm: player.bpm || 120,
      reverb: false,
      data: { isComposed: false, isComposedVersion: false, appName: 'Sky' },
      tracks: player.tracks.map(t => ({
        instrument: { name: getInstrument(t.instrumentId).name, volume: Math.round(t.volume * 100), pitch: '', visible: true, icon: 'circle', alias: t.name, muted: !!t.muted, solo: !!t.solo, reverbOverride: null },
        notes: t.notes.map(n => [n.nominal, n.timeMs, n.durationMs]),
      })),
      id: null,
    };
    downloadJson(obj, `${sanitizeName(player.songName || 'mixed')}_SkySheet.json`);
  });

  $('pl-export').addEventListener('click', () => {
    const audible = player.activeTracks;
    if (audible.length === 0) {
      setStatus('Nothing to export — all tracks are muted.');
      return;
    }
    const sources = new Set(audible.map(t => t.source).filter(Boolean) as string[]);
    const mixName = sources.size === 1 ? [...sources][0] : 'Sky mix';
    const obj = mixToSpecySong(player.tracks, mixName, player.bpm);
    downloadJson(obj, `${sanitizeName(mixName)}_SkyMix.json`);
  });

  // keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea' || (e.target as HTMLElement)?.isContentEditable) return;
    if (e.code === 'Space') { e.preventDefault(); player.togglePlay(); syncTransport(); drawViz(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); player.seek(player.getPositionMs() - 2000); syncTransport(); drawViz(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); player.seek(player.getPositionMs() + 2000); syncTransport(); drawViz(); }
    if (e.key === 'Home') { e.preventDefault(); player.seek(0); syncTransport(); drawViz(); }
  });

  window.addEventListener('resize', () => drawViz());
}

player.onChange(() => {
  syncTransport();
  drawViz();
});

function init() {
  renderInstrumentSelect();
  renderCustomPicks();
  syncModeUI();
  wire();
  renderSong();
  renderSuggestion();
  renderResult();
  renderPlayer();
}

init();
