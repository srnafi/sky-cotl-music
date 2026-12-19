import '@fontsource-variable/outfit'
import '@fontsource/instrument-serif/400.css'
// Styles: UI sans (Outfit), editorial serif (Instrument Serif), numbers/code mono (JetBrains Mono).
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource-variable/jetbrains-mono'
import './style.css'

import { Midi } from '@tonejs/midi'
import { Synth, warmupInstrument } from './audio'
import {
  COLUMN_SIZES,
  INSTRUMENTS,
  KEY_LABELS,
  convertMidi,
  noteName,
  type ConversionResult,
  type ConversionStats,
  type InstrumentId,
  type SheetNote,
} from './converter'
import { DEMO_FILE_NAME, createDemoMidiBytes } from './demo'
import { buildExport, exportFileName } from './exportJson'

/* ————— Layout constants (must match style.css) ————— */
const UNIT_PX = 8
const LANE_H = 26
const RULER_H = 24
const LABEL_W = 138
const SHEET_H = RULER_H + 15 * LANE_H
const OCTAVE_RESCUE = 5

type PlayState = 'stopped' | 'playing' | 'paused'

interface LoadedMidi {
  fileName: string
  midi: Midi
  isDemo: boolean
  sizeLabel: string
}

interface PlayGroup {
  timeMs: number
  columnIndex: number
  keys: number[]
}

interface PlaybackClock {
  /** Audio-context time (seconds) that maps to `fromMs`. */
  base: number
  /** Wall clock reading (ms) taken at the same moment, for when audio is locked. */
  basePerf: number
  fromMs: number
}

const state = {
  file: null as LoadedMidi | null,
  instrument: 'Piano' as InstrumentId,
  octaveFit: 0,
  result: null as ConversionResult | null,
  error: '',
  playState: 'stopped' as PlayState,
  positionMs: 0,
  loop: false,
  hovering: null as SheetNote | null,
  selected: null as SheetNote | null,
  loadToken: 0,
}

const synth = new Synth()
let groups: PlayGroup[] = []
const noteByKey = new Map<string, SheetNote>()
let playheadEl: HTMLElement | null = null
let pillsLayer: HTMLElement | null = null
let activeCol: number | null = null
let playback: PlaybackClock | null = null
let rafId = 0
let scrubbing = false
let lastScrubPreviewCol = -1
const previewTimers = new Map<number, number>()

const PLAY_SVG = `<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M7 4.8v14.4c0 .9 1 1.5 1.8 1L20 12.9c.8-.5.8-1.6 0-2.1L8.8 3.8C8 3.3 7 3.9 7 4.8z"/></svg>`
const PAUSE_SVG = `<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4.4" height="16" rx="1.3"/><rect x="13.6" y="4" width="4.4" height="16" rx="1.3"/></svg>`
const NOTE_ICON = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>`

/* ————— Tiny helpers ————— */

function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id)
  if (!el) throw new Error(`Missing #${id}`)
  return el as T
}

const plural = (n: number): string => (n === 1 ? '' : 's')
const wasWere = (n: number): string => (n === 1 ? 'was' : 'were')

function fmtNum(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100)
}

function fmtMs(ms: number): string {
  if (ms >= 100) return String(Math.round(ms))
  if (ms >= 10) return String(Math.round(ms * 10) / 10)
  return String(Math.round(ms * 100) / 100)
}

function fmtSec(ms: number): string {
  return (ms / 1000).toFixed(1)
}

function formatTime(ms: number): string {
  const totalTenths = Math.max(0, Math.round(ms / 100))
  const tenths = totalTenths % 10
  const totalSeconds = Math.floor(totalTenths / 10)
  const seconds = totalSeconds % 60
  const minutes = Math.floor(totalSeconds / 60)
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/* ————— Playback ————— */

function cancelRaf(): void {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function resetPlayback(): void {
  cancelRaf()
  playback = null
  synth.stopAll()
  state.playState = 'stopped'
  state.positionMs = 0
}

function activeGroupAt(ms: number): PlayGroup | null {
  const res = state.result
  if (!res || groups.length === 0) return null
  let lo = 0
  let hi = groups.length - 1
  let idx = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (groups[mid].timeMs <= ms + 0.5) {
      idx = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  if (idx < 0) return null
  const group = groups[idx]
  const next = groups[idx + 1]
  const holdEnd = next ? next.timeMs : group.timeMs + Math.max(res.beatMs, 420)
  return ms < holdEnd + 0.5 ? group : null
}

function applyActiveGroup(group: PlayGroup | null): void {
  const newCol = group ? group.columnIndex : null
  if (newCol !== activeCol) {
    pillsLayer?.querySelectorAll('.pill.is-playing').forEach((el) => el.classList.remove('is-playing'))
    if (group && pillsLayer) {
      pillsLayer
        .querySelectorAll(`.pill[data-col="${group.columnIndex}"]`)
        .forEach((el) => el.classList.add('is-playing'))
    }
    activeCol = newCol
  }
  const keys = new Set(group ? group.keys : [])
  $('keypad')
    .querySelectorAll<HTMLElement>('.key')
    .forEach((el) => el.classList.toggle('is-active', keys.has(Number(el.dataset.key))))
}

function updatePlayhead(ms: number): void {
  const res = state.result
  if (!res) return
  const clamped = Math.max(0, Math.min(res.totalMs, ms))
  state.positionMs = clamped
  if (playheadEl) {
    playheadEl.style.transform = `translate3d(${(clamped / res.unitMs) * UNIT_PX}px, 0, 0)`
  }
  $('time-display').textContent = `${formatTime(clamped)} / ${formatTime(res.totalMs)}`
  applyActiveGroup(state.playState === 'stopped' ? null : activeGroupAt(clamped))
}

function updateTransportUI(): void {
  const res = state.result
  const hasNotes = !!res && res.placedNotes.length > 0
  const playBtn = $<HTMLButtonElement>('play-btn')
  playBtn.disabled = !hasNotes
  $<HTMLButtonElement>('restart-btn').disabled = !hasNotes
  $<HTMLButtonElement>('loop-btn').disabled = !hasNotes
  $<HTMLButtonElement>('export-btn').disabled = !res || res.stats.onSheet === 0
  const playing = state.playState === 'playing'
  playBtn.classList.toggle('is-playing', playing)
  $('play-label').textContent = playing ? 'Pause' : 'Play'
  $('play-icon').innerHTML = playing ? PAUSE_SVG : PLAY_SVG
  playBtn.setAttribute('aria-label', playing ? 'Pause playback' : 'Play sheet')
  playBtn.title = playing ? 'Pause (Space)' : 'Play (Space)'
  $('loop-btn').setAttribute('aria-pressed', String(state.loop))
}

function visibleTimelineWidth(): number {
  const sc = $('sheet-scroll')
  return Math.max(120, sc.clientWidth - LABEL_W)
}

function maxSheetScroll(): number {
  const sc = $('sheet-scroll')
  return Math.max(0, sc.scrollWidth - sc.clientWidth)
}

function playheadX(ms: number): number {
  const res = state.result
  return res ? (ms / res.unitMs) * UNIT_PX : 0
}

function scrollToStart(): void {
  $('sheet-scroll').scrollLeft = 0
}

function revealPlayhead(ms: number, alignLeft = false): void {
  const res = state.result
  if (!res) return
  const sc = $('sheet-scroll')
  const visibleW = visibleTimelineWidth()
  const x = playheadX(ms)
  const max = maxSheetScroll()
  if (alignLeft) {
    sc.scrollLeft = Math.max(0, Math.min(max, x - visibleW * 0.04))
  } else if (x < sc.scrollLeft + 16 || x > sc.scrollLeft + visibleW - 36) {
    sc.scrollLeft = Math.max(0, Math.min(max, x - visibleW * 0.35))
  }
}

function followPlayhead(ms: number): void {
  const sc = $('sheet-scroll')
  const visibleW = visibleTimelineWidth()
  const x = playheadX(ms)
  const threshold = sc.scrollLeft + visibleW * 0.68
  if (x > threshold && sc.scrollLeft < maxSheetScroll()) {
    sc.scrollLeft = Math.min(maxSheetScroll(), x - visibleW * 0.68)
  }
}

function previewGroup(group: PlayGroup): void {
  const res = state.result
  if (!res) return
  const column = res.columns[group.columnIndex]
  if (!column) return
  for (const note of column.notes) synth.preview(state.instrument, note.midi, 0.85)
}

function beginPlayback(fromMs: number): void {
  const res = state.result
  if (!res || res.placedNotes.length === 0) return
  cancelRaf()
  synth.stopAll()
  const ctx = synth.ensure()
  const lead = 0.08
  const base = ctx.currentTime + lead
  for (const note of res.placedNotes) {
    const noteMs = note.startUnits * res.unitMs
    if (noteMs < fromMs - 0.5) continue
    const when = base + Math.max(0, noteMs - fromMs) / 1000
    synth.playAt(state.instrument, note.midi, when)
  }
  state.playState = 'playing'
  state.positionMs = fromMs
  playback = { base, basePerf: performance.now(), fromMs }
  updateTransportUI()
  revealPlayhead(fromMs, true)
  updatePlayhead(fromMs)
  rafId = requestAnimationFrame(tickPlayback)
}

/** Sheet position in ms, driven by the audio clock when it runs and wall time otherwise. */
function playbackPosition(clock: PlaybackClock): number {
  const elapsedMs = synth.isRunning()
    ? (synth.time() - clock.base) * 1000
    : performance.now() - clock.basePerf
  return clock.fromMs + elapsedMs
}

function tickPlayback(): void {
  const res = state.result
  if (state.playState !== 'playing' || !playback || !res) return
  const raw = playbackPosition(playback)
  if (raw >= res.totalMs) {
    if (state.loop) {
      beginPlayback(0)
      return
    }
    finishPlayback()
    return
  }
  const ms = Math.max(playback.fromMs, Math.min(res.totalMs, raw))
  updatePlayhead(ms)
  followPlayhead(ms)
  rafId = requestAnimationFrame(tickPlayback)
}

function finishPlayback(): void {
  cancelRaf()
  playback = null
  const res = state.result
  state.playState = 'stopped'
  state.positionMs = res ? res.totalMs : 0
  updateTransportUI()
  updatePlayhead(state.positionMs)
}

function pausePlayback(): void {
  const res = state.result
  if (state.playState !== 'playing' || !playback || !res) return
  const elapsed = Math.max(0, Math.min(res.totalMs, playbackPosition(playback)))
  cancelRaf()
  playback = null
  synth.stopAll()
  state.playState = 'paused'
  updateTransportUI()
  updatePlayhead(elapsed)
}

function togglePlay(): void {
  const res = state.result
  if (!res || res.placedNotes.length === 0) return
  if (state.playState === 'playing') {
    pausePlayback()
    return
  }
  const from = state.playState === 'paused' ? state.positionMs : state.positionMs >= res.totalMs - 1 ? 0 : state.positionMs
  beginPlayback(Math.max(0, Math.min(res.totalMs - 0.5, from)))
}

function restartPlayback(): void {
  const res = state.result
  if (!res || res.placedNotes.length === 0) return
  const wasPlaying = state.playState === 'playing'
  cancelRaf()
  playback = null
  synth.stopAll()
  state.positionMs = 0
  if (wasPlaying) {
    beginPlayback(0)
    return
  }
  state.playState = 'stopped'
  updateTransportUI()
  updatePlayhead(0)
  scrollToStart()
}

function seekTo(ms: number, previewChord: boolean): void {
  const res = state.result
  if (!res || res.placedNotes.length === 0) return
  if (state.playState === 'playing') {
    cancelRaf()
    playback = null
    synth.stopAll()
  }
  const clamped = Math.max(0, Math.min(res.totalMs, ms))
  state.playState = clamped <= 0.001 ? 'stopped' : 'paused'
  updateTransportUI()
  updatePlayhead(clamped)
  revealPlayhead(clamped)
  if (previewChord && clamped > 0) {
    const group = activeGroupAt(clamped)
    const col = group ? group.columnIndex : -1
    if (group && col !== lastScrubPreviewCol) {
      lastScrubPreviewCol = col
      synth.stopAll()
      previewGroup(group)
    }
  }
}

/* ————— Inspection (hover / tap a pill) ————— */

function defaultInspectorHtml(withNotes: boolean): string {
  return `<span class="insp-dot hint"></span><div class="insp-body"><span class="insp-text">Hover or tap a note on the sheet to see the MIDI note it came from and which key plays it.${
    withNotes ? ' Press <b>Play</b> or <b>Space</b> to hear the whole sheet.' : ''
  }</span></div>`
}

function inspectorHtmlFor(note: SheetNote, res: ConversionResult): string {
  const col = res.columns[note.columnIndex]
  const size = COLUMN_SIZES[col.tempoChanger]
  const when = (col.timeMs / 1000).toFixed(2)
  const sources = note.sourceMidis
  const unique = [...new Set(sources)]
  const label = (m: number) => `<b>${m} (${noteName(m)})</b>`
  let text: string
  if (sources.length === 1) {
    text = note.accidental
      ? `${label(sources[0])} is a <span class="acc-word">black key</span>. Sky's 15 keys are all white keys, so it slid down 1 step to <b>${note.name}</b>.`
      : `${label(sources[0])} is already a white key, so it stays put.`
  } else if (unique.length === 1) {
    text = `${label(unique[0])} arrived ${sources.length} times at the same moment, so they merge into one press.${
      note.accidental ? ' The note was a <span class="acc-word">black key</span> and slid down 1 step to a white key.' : ''
    }`
  } else {
    const list = unique.map(label).join(' + ')
    text = `${list} landed together. ${
      note.accidental ? '<span class="acc-word">Black-key notes</span> slid down 1 step, and everything' : 'Everything'
    } that lands on <b>${note.name}</b> at the same moment becomes one press.`
  }
  return `<span class="insp-dot ${note.accidental ? 'acc' : ''}"></span>
    <div class="insp-body">
      <span class="insp-title">Key ${note.key} → ${note.name}</span><span class="insp-midi">MIDI ${note.midi}</span>
      <div class="insp-text">${text}</div>
    </div>
    <span class="insp-time">plays at ${when} s · ${size.label} column (${fmtMs(col.durationMs)} ms)</span>`
}

function refreshInspect(): void {
  pillsLayer?.querySelectorAll('.pill.is-inspected').forEach((el) => el.classList.remove('is-inspected'))
  $('keypad')
    .querySelectorAll('.key.is-hint')
    .forEach((el) => el.classList.remove('is-hint'))
  const res = state.result
  const note = state.hovering ?? state.selected
  const box = $('inspector')
  if (!res || !note) {
    box.innerHTML = defaultInspectorHtml(!!res && res.placedNotes.length > 0)
    return
  }
  const key = `${note.columnIndex}:${note.midi}`
  pillsLayer?.querySelector(`.pill[data-note-key="${key}"]`)?.classList.add('is-inspected')
  $('keypad').querySelector(`.key[data-key="${note.keyIndex}"]`)?.classList.add('is-hint')
  box.innerHTML = inspectorHtmlFor(note, res)
}

function clearInspectSelection(): void {
  state.hovering = null
  state.selected = null
}

/* ————— Rendering ————— */

function renderDrop(): void {
  const zone = $('dropzone')
  const file = state.file
  zone.classList.toggle('has-file', !!file)
  $('drop-title').textContent = file ? 'Swap in another MIDI' : 'Drop a MIDI file'
  $('drop-sub').textContent = file ? `${file.sizeLabel} · click or drop to replace` : 'or click to browse · .mid / .midi'
  const chip = $('drop-file')
  if (file) {
    $('drop-file-name').textContent = file.fileName
    chip.hidden = false
    chip.title = file.fileName
  } else {
    chip.hidden = true
  }
  const err = $('file-error')
  err.hidden = !state.error
  err.textContent = state.error
}

function renderInstrumentControls(): void {
  document.querySelectorAll<HTMLButtonElement>('.seg-btn').forEach((btn) => {
    const active = btn.dataset.instrument === state.instrument
    btn.classList.toggle('is-active', active)
    btn.setAttribute('aria-pressed', String(active))
  })
  $<HTMLInputElement>('fold-check').checked = state.octaveFit > 0
}

const EMPTY_STATS: ConversionStats = { totalNotes: 0, kept: 0, onSheet: 0, accidentals: 0, outOfRange: 0, merged: 0 }

function renderStats(res: ConversionResult | null): void {
  const s = res?.stats ?? EMPTY_STATS
  $('stat-onsheet').textContent = String(s.onSheet)
  $('stat-total').textContent = String(s.totalNotes)
  $('stat-bent').textContent = String(s.accidentals)
  $('stat-dropped').textContent = String(s.outOfRange)
  $('stat-merged').textContent = String(s.merged)
  $('stat-onsheet-sub').textContent =
    res && s.totalNotes > 0
      ? `${s.kept} fit the instrument → ${s.onSheet} press${s.onSheet === 1 ? '' : 'es'}`
      : 'after drops and merges'
  $('stat-dropped-sub').textContent = res
    ? `outside ${res.instrument}'s ${res.rangeText} range`
    : "outside the instrument's range"
  $('stats-source').textContent = res ? `${res.instrument} · ${res.rangeText}` : '—'
  $('stat-bent-tile').classList.toggle('has-value', s.accidentals > 0)
  $('stat-dropped-tile').classList.toggle('has-value', s.outOfRange > 0)
}

function renderSteps(res: ConversionResult | null): void {
  const ol = $('steps')
  if (!res) {
    ol.innerHTML = `<li><span class="step-num">i</span><span class="step-body">Load a MIDI file — or press <b>Try demo</b> — and this list will show exactly what happened to every note.</span></li>`
    return
  }
  const s = res.stats
  const def = INSTRUMENTS[res.instrument]
  const steps: string[] = []

  // 1. Tempo
  const tempoPart =
    res.sourceBpm != null
      ? `The MIDI's tempo is <b>${fmtNum(res.sourceBpm)} BPM</b>. The sheet runs at 4× that: <b>${res.bpm} BPM</b>, so a full column (1 beat) lasts <b>${fmtMs(res.beatMs)} ms</b> and the smallest 1/8 step is <span class="cool">${fmtMs(res.unitMs)} ms</span>.`
      : `The file has no tempo event, so the sheet uses the default <b>${res.bpm} BPM</b>. A full column lasts <b>${fmtMs(res.beatMs)} ms</b>; the smallest 1/8 step is <span class="cool">${fmtMs(res.unitMs)} ms</span>.`
  steps.push(
    `<b>Read the MIDI.</b> Found <b>${s.totalNotes}</b> note${plural(s.totalNotes)} in the file. ${tempoPart}`,
  )

  // 2. Range
  const rangeLine = `${res.instrument}'s 15 keys cover <b>${def.rangeText}</b> (MIDI ${def.low}–${def.high}).`
  let fitPart: string
  if (res.octaveFit > 0) {
    fitPart =
      s.outOfRange > 0
        ? `Octave rescue is on: far-away notes were moved by whole octaves first, and <b class="drop">${s.outOfRange}</b> still could not fit, so ${wasWere(s.outOfRange)} dropped.`
        : s.totalNotes > 0
          ? `Octave rescue is on: notes outside that range were moved by whole octaves, so <b>all ${s.totalNotes} fit</b>.`
          : 'There are no notes to fit.'
  } else if (s.outOfRange > 0) {
    fitPart = `<b class="drop">${s.outOfRange}</b> note${plural(s.outOfRange)} fell outside and ${wasWere(s.outOfRange)} dropped.`
  } else {
    fitPart = s.totalNotes > 0 ? 'Every note fit inside.' : 'There are no notes to fit.'
  }
  steps.push(`${rangeLine} ${fitPart}`)

  // 3. Black keys
  const bendPart =
    s.accidentals > 0
      ? `<b class="warm">${s.accidentals}</b> note${plural(s.accidentals)} sat on a black key. Sky's keys are all white keys, so each one slid down 1 step to its white-key neighbour.`
      : `No black-key notes — every playable note was already on a white key.`
  steps.push(`<b>Use white keys only.</b> ${bendPart}`)

  // 4. Grid
  let gridPart: string
  if (s.onSheet === 0) {
    gridPart = `Nothing was left to place on the sheet.`
  } else {
    gridPart = `The <b>${s.onSheet}</b> remaining press${s.onSheet === 1 ? '' : 'es'} became <b>${res.columns.length} column${plural(res.columns.length)}</b> across <b>${fmtSec(res.totalMs)} s</b> of sheet. Empty space between notes is filled with the biggest columns that fit: 1, 1/2, 1/4 and 1/8 of a beat.`
    if (s.merged > 0) {
      gridPart += ` <b class="warm">${s.merged}</b> duplicate${plural(s.merged)} on the same key at the same moment merged into one press.`
    }
  }
  steps.push(`<b>Snap to the column grid.</b> ${gridPart}`)

  ol.innerHTML = steps
    .map((body, index) => `<li><span class="step-num">${index + 1}</span><span class="step-body">${body}</span></li>`)
    .join('')
}

function renderKeypad(): void {
  const def = INSTRUMENTS[state.instrument]
  $('keypad').innerHTML = def.notes
    .map((midi, index) => {
      const name = noteName(midi)
      const label = KEY_LABELS[index]
      return `<button class="key" type="button" data-key="${index}" data-midi="${midi}" title="${label} · ${name} · MIDI ${midi}" aria-label="Key ${label}: ${name}, MIDI ${midi}"><span class="k-letter">${label}</span><span class="k-note">${name}</span></button>`
    })
    .join('')
  $('kb-range').textContent = `${def.label} · ${def.rangeText} · MIDI ${def.low}–${def.high}`
}

function sheetMeta(res: ConversionResult): string {
  const tempo =
    res.sourceBpm != null
      ? `${res.bpm} BPM (4 × ${fmtNum(res.sourceBpm)})`
      : `${res.bpm} BPM (default — no tempo in MIDI)`
  return `${res.columns.length} column${plural(res.columns.length)} · ${fmtSec(res.totalMs)} s on sheet · ${tempo} · 1/8 step ${fmtMs(res.unitMs)} ms`
}

function emptySheetHtml(kind: 'no-file' | 'no-notes', res?: ConversionResult): string {
  if (kind === 'no-file' || !res) {
    return `<div class="sheet-empty">
      <span class="sheet-empty-icon">${NOTE_ICON}</span>
      <h3>The sheet is waiting for a MIDI file</h3>
      <p>Drop a .mid file on this page, or open the demo to watch a melody get squeezed onto Sky's 15 white keys.</p>
      <div class="sheet-empty-actions">
        <button class="btn btn-primary" type="button" data-action="open">Open MIDI</button>
        <button class="btn btn-ghost" type="button" data-action="demo">Try demo</button>
      </div>
    </div>`
  }
  if (res.stats.totalNotes === 0) {
    return `<div class="sheet-empty">
      <span class="sheet-empty-icon">${NOTE_ICON}</span>
      <h3>This MIDI has no notes</h3>
      <p>It parsed fine, but there are no note events in any track. Try another file, or load the demo.</p>
      <div class="sheet-empty-actions">
        <button class="btn btn-primary" type="button" data-action="open">Open another MIDI</button>
        <button class="btn btn-ghost" type="button" data-action="demo">Try demo</button>
      </div>
    </div>`
  }
  const def = INSTRUMENTS[res.instrument]
  const other: InstrumentId = res.instrument === 'Piano' ? 'Guitar' : 'Piano'
  return `<div class="sheet-empty">
    <span class="sheet-empty-icon">${NOTE_ICON}</span>
    <h3>No notes fit the ${res.instrument}</h3>
    <p>All ${res.stats.totalNotes} notes in this file fall outside ${def.rangeText} (MIDI ${def.low}–${def.high}). Switch to ${other}, or rescue them by moving them whole octaves into range.</p>
    <div class="sheet-empty-actions">
      <button class="btn btn-ghost" type="button" data-action="other-instrument">Switch to ${other}</button>
      <button class="btn btn-primary" type="button" data-action="rescue">Rescue notes by octaves</button>
    </div>
  </div>`
}

function renderSheet(): void {
  const res = state.result
  const scroll = $('sheet-scroll')
  groups = []
  noteByKey.clear()
  activeCol = null
  playheadEl = null
  pillsLayer = null
  for (const timer of previewTimers.values()) window.clearTimeout(timer)
  previewTimers.clear()

  if (!res) {
    $('sheet-title').textContent = 'No file yet'
    $('sheet-inst-tag').textContent = state.instrument
    $('sheet-meta').textContent = 'Load a MIDI file to see its sheet.'
    scroll.innerHTML = emptySheetHtml('no-file')
    return
  }

  $('sheet-title').textContent = res.fileName
  $('sheet-title').title = res.fileName
  $('sheet-inst-tag').textContent = res.instrument
  $('sheet-meta').textContent = sheetMeta(res)

  if (res.placedNotes.length === 0) {
    scroll.innerHTML = emptySheetHtml('no-notes', res)
    return
  }

  // Labels
  const labelRows = res.rows
    .map(
      (row) =>
        `<div class="row-label"><span class="rl-chip">${row.key}</span><span class="rl-note">${row.name}</span><span class="rl-midi">${row.midi}</span></div>`,
    )
    .join('')

  // Columns (also draw the ruler blocks above them)
  const totalPx = res.totalUnits * UNIT_PX
  const colsHtml = res.columns
    .map((col) => {
      const isBeat = col.startUnits % 8 === 0
      const alt = Math.floor(col.startUnits / 8) % 2 === 1
      const cls = `col c${col.tempoChanger}${isBeat ? ' beat' : ''}${alt ? ' alt' : ''}`
      return `<div class="${cls}" style="left:${col.startUnits * UNIT_PX}px;width:${col.units * UNIT_PX}px"></div>`
    })
    .join('')

  // Pills
  const pillsHtml = res.placedNotes
    .map((note) => {
      const col = res.columns[note.columnIndex]
      const left = col.startUnits * UNIT_PX + 1
      const width = col.units * UNIT_PX - 2
      const top = note.rowIndex * LANE_H + 4
      const showText = width >= 26
      const shape = col.units === 1 ? ' is-thin' : col.units === 2 ? ' is-slim' : ''
      const cls = `pill${note.accidental ? ' is-acc' : ''}${showText ? ' has-text' : ''}${shape}`
      const timeSec = (col.timeMs / 1000).toFixed(2)
      const aria = `${note.name}, key ${note.key}, MIDI ${note.midi}${note.accidental ? ', bent from a black key' : ''}, at ${timeSec} seconds`
      return `<button class="${cls}" type="button" style="left:${left}px;top:${top}px;width:${width}px" data-note-key="${note.columnIndex}:${note.midi}" data-col="${note.columnIndex}" aria-label="${aria}">${
        showText ? note.name : ''
      }</button>`
    })
    .join('')

  // Playback groups: one per column that holds notes, in time order.
  const groupMap = new Map<number, PlayGroup>()
  for (const note of res.placedNotes) {
    let group = groupMap.get(note.columnIndex)
    if (!group) {
      group = { timeMs: res.columns[note.columnIndex].timeMs, columnIndex: note.columnIndex, keys: [] }
      groupMap.set(note.columnIndex, group)
    }
    if (!group.keys.includes(note.keyIndex)) group.keys.push(note.keyIndex)
    noteByKey.set(`${note.columnIndex}:${note.midi}`, note)
  }
  groups = [...groupMap.values()].sort((a, b) => a.timeMs - b.timeMs)

  scroll.innerHTML = `<div class="sheet-inner" style="height:${SHEET_H}px">
    <div class="row-labels" style="width:${LABEL_W}px">
      <div class="row-labels-head"><span class="rl-key">Key</span><span class="rl-note">Note</span><span class="rl-midi">MIDI</span></div>
      ${labelRows}
    </div>
    <div class="timeline" id="timeline" style="width:${totalPx}px;height:${SHEET_H}px">
      ${colsHtml}
      <div class="lane-lines"><i class="lane-mark" style="top:${8 * LANE_H}px"></i></div>
      <div class="pills-layer" id="pills-layer">${pillsHtml}</div>
      <div class="ruler-hit" id="ruler-hit" title="Click or drag to jump to that moment"></div>
      <div class="playhead" id="playhead"><span class="playhead-grip"></span></div>
    </div>
  </div>`
  pillsLayer = $('pills-layer')
  playheadEl = $('playhead')
}

function renderAll(): void {
  renderDrop()
  renderInstrumentControls()
  renderStats(state.result)
  renderSteps(state.result)
  renderKeypad()
  renderSheet()
  updateTransportUI()
  updatePlayhead(state.positionMs)
  refreshInspect()
  scrollToStart()
}

/* ————— Loading and converting ————— */

function recompute(): void {
  resetPlayback()
  clearInspectSelection()
  state.error = ''
  state.positionMs = 0
  const file = state.file
  state.result = file
    ? convertMidi(file.midi, file.fileName, { instrument: state.instrument, octaveFit: state.octaveFit })
    : null
  renderAll()
  if (state.result && state.result.placedNotes.length > 0) warmupInstrument(state.instrument)
}

function showFileError(message: string): void {
  state.error = message
  renderDrop()
}

function loadBytes(bytes: ArrayBuffer, fileName: string, meta: { isDemo: boolean; sizeLabel: string }): void {
  let midi: Midi
  try {
    midi = new Midi(bytes)
  } catch {
    showFileError(`Couldn't read “${fileName}”. That doesn't look like a standard MIDI file — try a .mid or .midi.`)
    return
  }
  if (!midi || !Array.isArray(midi.tracks)) {
    showFileError(`Couldn't read “${fileName}” as MIDI. Try a different .mid or .midi file.`)
    return
  }
  state.file = { fileName, midi, isDemo: meta.isDemo, sizeLabel: meta.sizeLabel }
  recompute()
}

function loadDemo(): void {
  try {
    const bytes = createDemoMidiBytes()
    loadBytes(bytes, DEMO_FILE_NAME, { isDemo: true, sizeLabel: 'Built-in demo' })
  } catch {
    showFileError('The built-in demo could not be created in this browser.')
  }
}

function readFile(file: File): void {
  const token = ++state.loadToken
  file
    .arrayBuffer()
    .then((buffer) => {
      if (token !== state.loadToken) return
      loadBytes(buffer, file.name, { isDemo: false, sizeLabel: formatBytes(file.size) })
    })
    .catch(() => {
      if (token !== state.loadToken) return
      showFileError(`Couldn't open “${file.name}”.`)
    })
}

function setInstrument(instrument: InstrumentId): void {
  if (state.instrument === instrument) return
  state.instrument = instrument
  recompute()
}

function setOctaveFit(enabled: boolean): void {
  const next = enabled ? OCTAVE_RESCUE : 0
  if (state.octaveFit === next) return
  state.octaveFit = next
  recompute()
}

function openFilePicker(): void {
  const input = $<HTMLInputElement>('file-input')
  input.value = ''
  input.click()
}

function flashKey(keyIndex: number): void {
  const el = $('keypad').querySelector<HTMLElement>(`.key[data-key="${keyIndex}"]`)
  if (!el) return
  el.classList.add('is-preview')
  const prev = previewTimers.get(keyIndex)
  if (prev) window.clearTimeout(prev)
  previewTimers.set(
    keyIndex,
    window.setTimeout(() => {
      el.classList.remove('is-preview')
      previewTimers.delete(keyIndex)
    }, 190),
  )
}

/* ————— Events ————— */

function wireEvents(): void {
  const dropzone = $('dropzone')
  const fileInput = $<HTMLInputElement>('file-input')
  const sheetScroll = $('sheet-scroll')

  // File picking / dropping
  $('open-btn').addEventListener('click', openFilePicker)
  $('demo-btn').addEventListener('click', loadDemo)
  dropzone.addEventListener('click', openFilePicker)
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      e.stopPropagation()
      openFilePicker()
    }
  })
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0]
    if (file) readFile(file)
  })

  let dragDepth = 0
  window.addEventListener('dragenter', (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return
    e.preventDefault()
    dragDepth++
    dropzone.classList.add('is-drag')
  })
  window.addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    dropzone.classList.add('is-drag')
  })
  window.addEventListener('dragleave', (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return
    dragDepth = Math.max(0, dragDepth - 1)
    if (dragDepth === 0 || e.relatedTarget === null) {
      dragDepth = 0
      dropzone.classList.remove('is-drag')
    }
  })
  window.addEventListener('drop', (e) => {
    dragDepth = 0
    dropzone.classList.remove('is-drag')
    const file = e.dataTransfer?.files?.[0]
    if (!file) return
    e.preventDefault()
    state.loadToken++
    readFile(file)
  })

  // Instrument + octave rescue
  document.querySelectorAll<HTMLButtonElement>('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => setInstrument(btn.dataset.instrument as InstrumentId))
  })
  $<HTMLInputElement>('fold-check').addEventListener('change', (e) => {
    setOctaveFit((e.currentTarget as HTMLInputElement).checked)
  })

  // Transport
  $('play-btn').addEventListener('click', togglePlay)
  $('restart-btn').addEventListener('click', restartPlayback)
  $('loop-btn').addEventListener('click', () => {
    state.loop = !state.loop
    updateTransportUI()
  })

  // Export
  $('export-btn').addEventListener('click', () => {
    const res = state.result
    if (!res || res.stats.onSheet === 0) return
    const json = JSON.stringify(buildExport(res), null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = exportFileName(res)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1500)
  })

  // Sheet: clicks on pills and empty-state actions
  sheetScroll.addEventListener('click', (e) => {
    const target = e.target as HTMLElement
    const actionEl = target.closest<HTMLElement>('[data-action]')
    if (actionEl) {
      const action = actionEl.dataset.action
      if (action === 'open') openFilePicker()
      else if (action === 'demo') loadDemo()
      else if (action === 'rescue') setOctaveFit(true)
      else if (action === 'other-instrument') setInstrument(state.instrument === 'Piano' ? 'Guitar' : 'Piano')
      return
    }
    const pill = target.closest<HTMLElement>('.pill')
    if (!pill) return
    const note = noteByKey.get(pill.dataset.noteKey ?? '')
    if (!note) return
    state.hovering = null
    state.selected = state.selected === note ? null : note
    refreshInspect()
    synth.preview(state.instrument, note.midi, 0.95)
  })

  // Hover / focus a pill to inspect it
  sheetScroll.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return
    const pill = (e.target as HTMLElement).closest<HTMLElement>('.pill')
    if (!pill) return
    const note = noteByKey.get(pill.dataset.noteKey ?? '')
    if (!note || state.hovering === note) return
    state.hovering = note
    refreshInspect()
  })
  sheetScroll.addEventListener('pointerout', (e) => {
    const pill = (e.target as HTMLElement).closest<HTMLElement>('.pill')
    if (!pill) return
    const related = (e as PointerEvent).relatedTarget as Node | null
    if (related && pill.contains(related)) return
    if (state.hovering) {
      state.hovering = null
      refreshInspect()
    }
  })
  sheetScroll.addEventListener('focusin', (e) => {
    const pill = (e.target as HTMLElement).closest<HTMLElement>('.pill')
    const note = pill ? noteByKey.get(pill.dataset.noteKey ?? '') : null
    if (!note) return
    state.hovering = note
    refreshInspect()
  })
  sheetScroll.addEventListener('focusout', (e) => {
    const pill = (e.target as HTMLElement).closest<HTMLElement>('.pill')
    if (!pill || !state.hovering) return
    state.hovering = null
    refreshInspect()
  })

  // Ruler: click or drag to jump around the sheet
  const seekFromPointer = (e: PointerEvent): void => {
    const res = state.result
    const ruler = document.getElementById('ruler-hit')
    if (!res || !ruler) return
    const rect = ruler.getBoundingClientRect()
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left))
    seekTo((x / UNIT_PX) * res.unitMs, true)
  }
  sheetScroll.addEventListener('pointerdown', (e) => {
    const ruler = (e.target as HTMLElement).closest('#ruler-hit')
    if (!ruler || (e.pointerType === 'mouse' && e.button !== 0)) return
    if (!state.result || state.result.placedNotes.length === 0) return
    e.preventDefault()
    scrubbing = true
    lastScrubPreviewCol = -1
    try {
      ;(ruler as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      /* pointer capture is best-effort */
    }
    seekFromPointer(e)
  })
  sheetScroll.addEventListener('pointermove', (e) => {
    if (!scrubbing) return
    seekFromPointer(e)
  })
  const endScrub = (): void => {
    scrubbing = false
    lastScrubPreviewCol = -1
  }
  sheetScroll.addEventListener('pointerup', endScrub)
  sheetScroll.addEventListener('pointercancel', endScrub)

  // Keypad taps
  $('keypad').addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('.key')
    if (!btn) return
    const index = Number(btn.dataset.key)
    const midi = Number(btn.dataset.midi)
    synth.preview(state.instrument, midi, 1)
    flashKey(index)
  })

  // Physical keyboard: Space plays/pauses, QWERTY letters play the 15 keys
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return
    const target = e.target as HTMLElement | null
    const typing =
      !!target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    if (e.code === 'Space' && !typing) {
      e.preventDefault()
      togglePlay()
      return
    }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return
    const letter = e.key.length === 1 ? e.key.toUpperCase() : ''
    const index = (KEY_LABELS as readonly string[]).indexOf(letter)
    if (index < 0 || e.repeat) return
    synth.preview(state.instrument, INSTRUMENTS[state.instrument].notes[index], 1)
    flashKey(index)
  })

  // Space on a focused ruler-drag etc. is handled above. Prevent a focused button
  // from also firing on Space keyup: keydown preventDefault already suppresses the click.
}

function init(): void {
  wireEvents()
  renderDrop()
  loadDemo()
}

init()
