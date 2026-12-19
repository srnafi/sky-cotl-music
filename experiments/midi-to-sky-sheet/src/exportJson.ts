import { COLUMN_SIZES, noteName, type ConversionResult } from './converter'

export interface ExportNote {
  key: string
  note: string
  midi: number
  /** True when the note came from a black key that was bent down one step. */
  bent: boolean
  /** MIDI note numbers as written in the source file. */
  sourceMidis: number[]
}

export interface ExportColumn {
  index: number
  /** Column length as a fraction of a beat: "1", "1/2", "1/4" or "1/8". */
  length: '1' | '1/2' | '1/4' | '1/8'
  startMs: number
  durationMs: number
  notes: ExportNote[]
}

export interface SheetExport {
  format: 'midi-to-sky-sheet'
  version: 1
  generatedAt: string
  source: {
    file: string
    midiTempoBpm: number | null
    tracksWithNotes: number
    totalTracks: number
    rawMidiRange: { min: number; max: number } | null
  }
  sheet: {
    instrument: ConversionResult['instrument']
    key: 'C major'
    bpm: number
    beatMs: number
    tickMs: number
    totalMs: number
    totalColumns: number
    rowsTopToBottom: Array<{ key: string; note: string; midi: number }>
  }
  stats: ConversionResult['stats']
  columns: ExportColumn[]
}

const round = (value: number, digits = 2): number => {
  const factor = Math.pow(10, digits)
  return Math.round(value * factor) / factor
}

/** Build a plain, stable JSON document of the converted sheet. */
export function buildExport(result: ConversionResult, generatedAt = new Date().toISOString()): SheetExport {
  return {
    format: 'midi-to-sky-sheet',
    version: 1,
    generatedAt,
    source: {
      file: result.fileName,
      midiTempoBpm: result.sourceBpm != null ? round(result.sourceBpm, 2) : null,
      tracksWithNotes: result.trackCount,
      totalTracks: result.totalTracks,
      rawMidiRange: result.sourceRange ? { ...result.sourceRange } : null,
    },
    sheet: {
      instrument: result.instrument,
      key: 'C major',
      bpm: result.bpm,
      beatMs: round(result.beatMs, 4),
      tickMs: round(result.unitMs, 4),
      totalMs: round(result.totalMs, 2),
      totalColumns: result.columns.length,
      rowsTopToBottom: result.rows.map((row) => ({ key: row.key, note: row.name, midi: row.midi })),
    },
    stats: { ...result.stats },
    columns: result.columns.map<ExportColumn>((column) => ({
      index: column.index,
      length: COLUMN_SIZES[column.tempoChanger].label,
      startMs: round(column.timeMs, 2),
      durationMs: round(column.durationMs, 2),
      notes: column.notes.map<ExportNote>((note) => ({
        key: note.key,
        note: note.name,
        midi: note.midi,
        bent: note.accidental,
        sourceMidis: [...note.sourceMidis],
      })),
    })),
  }
}

/** File name for the downloaded JSON, e.g. "ode-to-joy-piano-sky-sheet.json". */
export function exportFileName(result: ConversionResult): string {
  const base = result.fileName
    .replace(/\.[^.]+$/, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${base || 'sheet'}-${result.instrument.toLowerCase()}-sky-sheet.json`
}

/** Simple "MIDI 66 → F4" style label for a raw source note. */
export function describeSource(midi: number): string {
  return `${noteName(midi)} (${midi})`
}
