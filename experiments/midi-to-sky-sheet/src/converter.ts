import { Midi } from '@tonejs/midi'

/**
 * The 15 white keys of Sky's standard instrument, in the order the game lays out its
 * 3 × 5 keypad (low to high, row by row).
 */
export const STANDARD_15 = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84] as const

/** Physical keyboard letters for Sky's 3 × 5 keypad, matching the official layout. */
export const KEY_LABELS = [
  'Q', 'W', 'E', 'R', 'T',
  'A', 'S', 'D', 'F', 'G',
  'Z', 'X', 'C', 'V', 'B',
] as const

export type InstrumentId = 'Piano' | 'Guitar'

export interface InstrumentDef {
  id: InstrumentId
  label: string
  /** Short description of the sounding range, e.g. C4–C6. */
  rangeText: string
  /** Inclusive sounding MIDI range. */
  low: number
  high: number
  /** Sounding MIDI numbers of the 15 keys, low to high, matching KEY_LABELS. */
  notes: readonly number[]
}

export const INSTRUMENTS: Record<InstrumentId, InstrumentDef> = {
  Piano: {
    id: 'Piano',
    label: 'Piano',
    rangeText: 'C4–C6',
    low: 60,
    high: 84,
    notes: STANDARD_15,
  },
  Guitar: {
    id: 'Guitar',
    label: 'Guitar',
    rangeText: 'C3–C5',
    low: 48,
    high: 72,
    // Sky's Guitar has the same 15 keys, registered one octave lower.
    notes: STANDARD_15.map((note) => note - 12),
  },
}

export type TempoChanger = 0 | 1 | 2 | 3

/** Sky's column lengths: 1, 1/2, 1/4 and 1/8 of a full column. */
export const COLUMN_SIZES: readonly {
  tempoChanger: TempoChanger
  label: '1' | '1/2' | '1/4' | '1/8'
  units: number
  changer: number
}[] = [
  { tempoChanger: 0, label: '1', units: 8, changer: 1 },
  { tempoChanger: 1, label: '1/2', units: 4, changer: 0.5 },
  { tempoChanger: 2, label: '1/4', units: 2, changer: 0.25 },
  { tempoChanger: 3, label: '1/8', units: 1, changer: 0.125 },
]

/** One 1/8 column is the finest grid step; a full column is 8 of these units. */
export const UNITS_PER_BEAT = 8
export const DEFAULT_SHEET_BPM = 220

const C_MAJOR_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11] as const
const C_MAJOR_SET: ReadonlySet<number> = new Set(C_MAJOR_PITCH_CLASSES)
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

/** A note as read from a MIDI track: @tonejs/midi gives seconds. */
export interface RawNote {
  midi: number
  time: number
  duration: number
}

export interface ConvertOptions {
  instrument: InstrumentId
  /**
   * How many octaves a note outside the instrument's range may be moved before snapping.
   * 0 (default) never folds, matching Sky Music's MIDI importer defaults.
   */
  octaveFit?: number
}

export interface SheetRow {
  midi: number
  /** Scientific pitch name, e.g. C4. */
  name: string
  /** Keyboard key that plays this row, e.g. Q. */
  key: string
  /** Index of the key in the instrument's low-to-high table (0..14). */
  keyIndex: number
  /** Row index on screen: 0 is the highest pitch, 14 the lowest. */
  rowIndex: number
}

export interface SheetNote {
  midi: number
  name: string
  key: string
  keyIndex: number
  rowIndex: number
  columnIndex: number
  startUnits: number
  /** True when at least one source note sat on a black key and was bent down. */
  accidental: boolean
  /** Original MIDI numbers consolidated into this press (only differs when duplicates merge). */
  sourceMidis: number[]
  /** Length of the longest source note, in ms (not used for Sky taps; informational). */
  sourceDurationMs: number
}

export interface SheetColumn {
  index: number
  tempoChanger: TempoChanger
  label: '1' | '1/2' | '1/4' | '1/8'
  units: number
  startUnits: number
  /** Start of the column on the sheet timeline, in ms. */
  timeMs: number
  /** Column duration, in ms. */
  durationMs: number
  notes: SheetNote[]
}

export interface ConversionStats {
  /** Every note found in the file. */
  totalNotes: number
  /** Notes that passed the range check (before duplicate merging). */
  kept: number
  /** Key presses written to the sheet. */
  onSheet: number
  /** Kept notes that sat on a black key and were snapped down. */
  accidentals: number
  /** Notes the chosen instrument cannot play, dropped. */
  outOfRange: number
  /** Kept notes absorbed by another note on the same key and column. */
  merged: number
}

export interface ConversionResult {
  fileName: string
  instrument: InstrumentId
  rangeText: string
  octaveFit: number
  /** Sheet tempo: 4 × the MIDI tempo, or 220 when the file has no tempo. */
  bpm: number
  /** First tempo written in the MIDI, or null if none. */
  sourceBpm: number | null
  /** One grid step (a 1/8 column), in ms. */
  unitMs: number
  /** A full column, in ms. */
  beatMs: number
  totalUnits: number
  totalMs: number
  /** All 15 rows of the chosen instrument, highest pitch first. */
  rows: SheetRow[]
  columns: SheetColumn[]
  placedNotes: SheetNote[]
  stats: ConversionStats
  /** Note-bearing MIDI tracks merged onto the one sheet. */
  trackCount: number
  totalTracks: number
  /** Raw MIDI range written in the file, if it had any notes. */
  sourceRange: { min: number; max: number } | null
}

/** Scientific pitch name with sharps, C4 = 60. */
export function noteName(midi: number): string {
  const pc = ((Math.round(midi) % 12) + 12) % 12
  return `${SHARP_NAMES[pc]}${Math.floor(Math.round(midi) / 12) - 1}`
}

export function isBlackKey(midi: number): boolean {
  const pc = ((midi % 12) + 12) % 12
  return !C_MAJOR_SET.has(pc)
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}

/**
 * The sheet tempo the importer uses: 4× the MIDI's first tempo, rounded, falling back to 220.
 * (Sky Music exports write `bpm / 4` to MIDI, so ×4 is the inverse.)
 */
export function sheetBpmFromSource(sourceBpm: number | null | undefined): number {
  const raw = typeof sourceBpm === 'number' && Number.isFinite(sourceBpm) ? sourceBpm : 0
  const bpm = Math.round(raw * 4)
  return Number.isFinite(bpm) && bpm > 0 ? bpm : DEFAULT_SHEET_BPM
}

/**
 * Snap any pitch down to the nearest C-major white key on the repeating 12-semitone cycle.
 * A note already on C major stays put; a black key moves down one semitone.
 */
export function snapToCMajor(midi: number): { id: number; accidental: boolean } {
  if (!Number.isFinite(midi)) return { id: Number.NaN, accidental: false }
  let nearestDistance = Infinity
  for (const pitchClass of C_MAJOR_PITCH_CLASSES) {
    const distance = positiveModulo(midi - pitchClass, 12)
    if (distance < nearestDistance) nearestDistance = distance
  }
  return {
    id: midi - nearestDistance,
    accidental: isBlackKey(midi),
  }
}

/**
 * Sky Music's octave fold, for our two full-range instruments: if a pitch sits outside the
 * instrument's range, move it by whole octaves toward the nearest in-range pitch, limited to
 * `maxOctaves` moves. With 0 (the default) the note is returned untouched.
 */
export function foldIntoRange(instrument: InstrumentId, midi: number, maxOctaves: number): number {
  if (!Number.isFinite(midi)) return midi
  const { low: min, high: max } = INSTRUMENTS[instrument]
  if (midi >= min && midi <= max) return midi

  const distanceToSpan = (candidate: number) =>
    candidate < min ? min - candidate : candidate > max ? candidate - max : 0

  let target: number
  if (midi > max) {
    const atOrBelow = max - positiveModulo(max - midi, 12)
    const stillAbove = atOrBelow + 12
    target = distanceToSpan(stillAbove) <= distanceToSpan(atOrBelow) ? stillAbove : atOrBelow
  } else {
    const atOrAbove = min + positiveModulo(midi - min, 12)
    const stillBelow = atOrAbove - 12
    target = distanceToSpan(stillBelow) <= distanceToSpan(atOrAbove) ? stillBelow : atOrAbove
  }

  const cap = Number.isFinite(maxOctaves) && maxOctaves > 0 ? Math.floor(maxOctaves) : 0
  if (cap === 0) return midi
  const requiredMoves = Math.round(Math.abs(target - midi) / 12)
  if (cap >= requiredMoves) return target
  return midi + Math.sign(target - midi) * cap * 12
}

/** Greedy change-making with columns worth 8, 4, 2 and 1 units. */
export function fillWithColumns(units: number): TempoChanger[] {
  const result: TempoChanger[] = []
  let remaining = Math.max(0, Math.round(units))
  for (const size of COLUMN_SIZES) {
    while (remaining >= size.units) {
      result.push(size.tempoChanger)
      remaining -= size.units
    }
  }
  return result
}

export function rowsForInstrument(instrument: InstrumentId): SheetRow[] {
  const def = INSTRUMENTS[instrument]
  return def.notes
    .map((midi, keyIndex) => ({ midi, keyIndex }))
    .reverse()
    .map(({ midi, keyIndex }, rowIndex) => ({
      midi,
      name: noteName(midi),
      key: KEY_LABELS[keyIndex],
      keyIndex,
      rowIndex,
    }))
}

interface WorkingNote {
  timeMs: number
  durationMs: number
  /** Snapped, in-range MIDI number that will be stored on the sheet. */
  midi: number
  /** MIDI number as written in the file. */
  sourceMidi: number
  accidental: boolean
}

/**
 * Convert raw MIDI notes into Sky columns. This is the minimal, fixed-C-major version of the
 * Sky Music importer for Piano and Guitar, both of which are one-shot instruments (all notes
 * are taps with no sustain spans).
 */
export function convertNotes(
  rawNotes: readonly RawNote[],
  sourceBpm: number | null | undefined,
  options: ConvertOptions
): ConversionResult {
  const instrument = options.instrument
  const octaveFit = Number.isFinite(options.octaveFit) && (options.octaveFit as number) > 0
    ? Math.floor(options.octaveFit as number)
    : 0
  const def = INSTRUMENTS[instrument]
  const rows = rowsForInstrument(instrument)
  const rowByMidi = new Map(rows.map((row) => [row.midi, row]))
  const voiceable = new Set(def.notes)

  const detectedSourceBpm =
    typeof sourceBpm === 'number' && Number.isFinite(sourceBpm) && sourceBpm > 0 ? sourceBpm : null
  const bpm = sheetBpmFromSource(sourceBpm)
  const beatMs = 60000 / bpm
  const unitMs = beatMs / UNITS_PER_BEAT

  let accidentals = 0
  let outOfRange = 0
  const kept: WorkingNote[] = []

  // 1. Apply the per-note policy: optional octave fold → snap to C major → keep if voiceable.
  for (const raw of rawNotes) {
    if (!Number.isFinite(raw.midi)) {
      outOfRange++
      continue
    }
    const folded = foldIntoRange(instrument, raw.midi, octaveFit)
    const snapped = snapToCMajor(folded)
    if (!voiceable.has(snapped.id)) {
      outOfRange++
      continue
    }
    if (snapped.accidental) accidentals++
    const timeSeconds = Number.isFinite(raw.time) ? raw.time : 0
    const durationSeconds = Number.isFinite(raw.duration) && raw.duration > 0 ? raw.duration : 0
    kept.push({
      timeMs: Math.round(timeSeconds * 1000),
      durationMs: Math.round(durationSeconds * 1000),
      midi: snapped.id,
      sourceMidi: raw.midi,
      accidental: snapped.accidental,
    })
  }

  const base = {
    fileName: '',
    instrument,
    rangeText: def.rangeText,
    octaveFit,
    bpm,
    sourceBpm: detectedSourceBpm,
    unitMs,
    beatMs,
    totalUnits: 0,
    totalMs: 0,
    rows,
    columns: [] as SheetColumn[],
    placedNotes: [] as SheetNote[],
    stats: {
      totalNotes: rawNotes.length,
      kept: kept.length,
      onSheet: 0,
      accidentals,
      outOfRange,
      merged: 0,
    },
    trackCount: 0,
    totalTracks: 0,
    sourceRange: null as { min: number; max: number } | null,
  }

  if (kept.length === 0) return base

  kept.sort((a, b) => a.timeMs - b.timeMs)

  // 2. Gather notes that start within half a grid step of the first note into chords.
  const chordToleranceMs = unitMs / 2
  const groups: WorkingNote[][] = []
  for (const note of kept) {
    const current = groups[groups.length - 1]
    if (current && note.timeMs - current[0].timeMs < chordToleranceMs) current.push(note)
    else groups.push([note])
  }

  // 3. Place each chord on the absolute grid (column 0 = first kept note).
  const startTimeMs = groups[0][0].timeMs
  const slots: { slot: number; notes: WorkingNote[] }[] = []
  for (const group of groups) {
    const slot = Math.round((group[0].timeMs - startTimeMs) / unitMs)
    const previous = slots[slots.length - 1]
    if (previous && previous.slot === slot) previous.notes.push(...group)
    else slots.push({ slot, notes: group })
  }

  // 4. Fill every gap with the largest columns that fit. The last gap is at least one full
  //    column, or longer if the final note's source length reaches past that.
  const columns: SheetColumn[] = []
  const chordColumnIndex: number[] = []
  let cursorUnits = 0
  slots.forEach((entry, index) => {
    const next = slots[index + 1]
    const trailingUnits = Math.max(
      UNITS_PER_BEAT,
      ...entry.notes.map((note) => Math.round(note.durationMs / unitMs))
    )
    const gapUnits = next ? next.slot - entry.slot : trailingUnits
    const lengths = fillWithColumns(Math.max(gapUnits, 1))
    chordColumnIndex.push(columns.length)
    for (const tempoChanger of lengths) {
      const size = COLUMN_SIZES[tempoChanger]
      columns.push({
        index: columns.length,
        tempoChanger,
        label: size.label,
        units: size.units,
        startUnits: cursorUnits,
        timeMs: cursorUnits * unitMs,
        durationMs: size.units * unitMs,
        notes: [],
      })
      cursorUnits += size.units
    }
  })

  // 5. Attach notes to the first column of each gap; merge duplicates on the same key.
  const placedNotes: SheetNote[] = []
  let merged = 0
  slots.forEach((entry, index) => {
    const column = columns[chordColumnIndex[index]]
    if (!column) return
    const seen = new Map<number, SheetNote>()
    for (const note of entry.notes) {
      const existing = seen.get(note.midi)
      if (existing) {
        existing.sourceMidis.push(note.sourceMidi)
        existing.accidental = existing.accidental || note.accidental
        existing.sourceDurationMs = Math.max(existing.sourceDurationMs, note.durationMs)
        merged++
        continue
      }
      const row = rowByMidi.get(note.midi)
      if (!row) continue
      const sheetNote: SheetNote = {
        midi: note.midi,
        name: row.name,
        key: row.key,
        keyIndex: row.keyIndex,
        rowIndex: row.rowIndex,
        columnIndex: column.index,
        startUnits: column.startUnits,
        accidental: note.accidental,
        sourceMidis: [note.sourceMidi],
        sourceDurationMs: note.durationMs,
      }
      seen.set(note.midi, sheetNote)
      column.notes.push(sheetNote)
      placedNotes.push(sheetNote)
    }
  })

  return {
    ...base,
    totalUnits: cursorUnits,
    totalMs: cursorUnits * unitMs,
    columns,
    placedNotes,
    stats: {
      totalNotes: rawNotes.length,
      kept: kept.length,
      onSheet: placedNotes.length,
      accidentals,
      outOfRange,
      merged,
    },
  }
}

/** Parse MIDI bytes and run the whole conversion, merging every note-bearing track. */
export function convertMidi(
  midi: Midi,
  fileName: string,
  options: ConvertOptions
): ConversionResult {
  const rawNotes: RawNote[] = []
  let trackCount = 0
  let min = Infinity
  let max = -Infinity

  for (const track of midi.tracks) {
    if (track.notes.length === 0) continue
    trackCount++
    for (const note of track.notes) {
      rawNotes.push({ midi: note.midi, time: note.time, duration: note.duration })
      if (Number.isFinite(note.midi)) {
        if (note.midi < min) min = note.midi
        if (note.midi > max) max = note.midi
      }
    }
  }

  const result = convertNotes(rawNotes, midi.header.tempos[0]?.bpm, options)
  return {
    ...result,
    fileName,
    trackCount,
    totalTracks: midi.tracks.length,
    sourceRange: Number.isFinite(min) && Number.isFinite(max) ? { min, max } : null,
  }
}

/** Parse raw bytes into a Midi and convert them. Throws if the bytes are not a valid MIDI. */
export function convertMidiBuffer(
  data: ArrayBuffer,
  fileName: string,
  options: ConvertOptions
): ConversionResult {
  const midi = new Midi(data)
  return convertMidi(midi, fileName, options)
}
