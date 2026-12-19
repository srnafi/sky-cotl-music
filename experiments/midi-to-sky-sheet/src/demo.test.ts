import { describe, expect, it } from 'vitest'
import { Midi } from '@tonejs/midi'
import { convertMidi, convertMidiBuffer, noteName } from './converter'
import { DEMO_FILE_NAME, DEMO_SOURCE_BPM, createDemoMidiBytes } from './demo'
import { buildExport, describeSource, exportFileName } from './exportJson'

describe('built-in demo', () => {
  it('produces real MIDI bytes that convert cleanly on Piano', () => {
    const bytes = createDemoMidiBytes()
    expect(bytes.byteLength).toBeGreaterThan(100)

    const res = convertMidiBuffer(bytes, DEMO_FILE_NAME, { instrument: 'Piano' })
    expect(res.sourceBpm).toBeCloseTo(DEMO_SOURCE_BPM, 3)
    expect(res.bpm).toBe(416)
    expect(res.stats.totalNotes).toBe(39)
    expect(res.stats.accidentals).toBe(0)
    expect(res.stats.outOfRange).toBe(0)
    expect(res.stats.merged).toBe(0)
    expect(res.stats.onSheet).toBe(39)
    expect(res.trackCount).toBe(1)
    expect(res.sourceRange).toEqual({ min: 60, max: 67 })
    expect(res.totalMs).toBeGreaterThan(17000)
    expect(res.columns[0].notes.map((note) => note.midi).sort()).toEqual([60, 64])
    expect(res.placedNotes.every((note) => note.key && note.name === noteName(note.midi))).toBe(true)
  })

  it('also keeps every note on Guitar (same keys, one octave lower)', () => {
    const res = convertMidiBuffer(createDemoMidiBytes(), DEMO_FILE_NAME, { instrument: 'Guitar' })
    expect(res.stats.totalNotes).toBe(39)
    expect(res.stats.outOfRange).toBe(0)
    expect(res.stats.onSheet).toBe(39)
    expect(res.rows[0]).toMatchObject({ midi: 72, name: 'C5', key: 'B' })
    expect(res.rows[14]).toMatchObject({ midi: 48, name: 'C3', key: 'Q' })
    // MIDI 60 sits on the D key in Guitar's C3–C5 register.
    expect(res.placedNotes.find((note) => note.midi === 60)).toMatchObject({ key: 'D', name: 'C4' })
  })
})

describe('JSON export', () => {
  it('builds a plain, stable document from a converted sheet', () => {
    const res = convertMidiBuffer(createDemoMidiBytes(), DEMO_FILE_NAME, { instrument: 'Piano' })
    const doc = buildExport(res, '2026-01-01T00:00:00.000Z')

    expect(doc.format).toBe('midi-to-sky-sheet')
    expect(doc.version).toBe(1)
    expect(doc.source.file).toBe(DEMO_FILE_NAME)
    expect(doc.source.midiTempoBpm).toBe(104)
    expect(doc.sheet).toMatchObject({ instrument: 'Piano', key: 'C major', bpm: 416, totalColumns: res.columns.length })
    expect(doc.sheet.rowsTopToBottom).toHaveLength(15)
    expect(doc.sheet.rowsTopToBottom[0]).toEqual({ key: 'B', note: 'C6', midi: 84 })
    expect(doc.sheet.rowsTopToBottom[14]).toEqual({ key: 'Q', note: 'C4', midi: 60 })
    expect(doc.columns).toHaveLength(res.columns.length)
    expect(doc.columns[0].length).toBe('1')
    expect(doc.columns[0].notes.map((note) => note.key).sort()).toEqual(['E', 'Q'])
    expect(doc.columns[0].notes.every((note) => note.bent === false)).toBe(true)
    expect(doc.stats.onSheet).toBe(39)

    // Pure JSON data: round-trips without loss and has no undefined fields.
    expect(JSON.parse(JSON.stringify(doc))).toEqual(doc)
    expect(exportFileName(res)).toBe('ode-to-joy-demo-piano-sky-sheet.json')
  })

  it('records bent black keys and merged source notes per column', () => {
    const midi = new Midi()
    midi.header.setTempo(120)
    const track = midi.addTrack()
    track.addNote({ midi: 60, time: 0, duration: 0.2, velocity: 0.8 })
    track.addNote({ midi: 61, time: 0, duration: 0.2, velocity: 0.8 }) // C#4 merges into C4
    track.addNote({ midi: 66, time: 0.5, duration: 0.2, velocity: 0.8 }) // F#4 -> F4

    const res = convertMidi(midi, 'black keys.mid', { instrument: 'Piano' })
    const doc = buildExport(res, '2026-01-01T00:00:00.000Z')

    expect(doc.columns[0].notes).toEqual([
      { key: 'Q', note: 'C4', midi: 60, bent: true, sourceMidis: [60, 61] },
    ])
    // 0.5 s is 32 grid steps at 480 sheet BPM, so 4 full columns of gap come first.
    expect(doc.columns.slice(1, 4).every((column) => column.notes.length === 0)).toBe(true)
    const fColumn = doc.columns.find((column) => column.notes.some((note) => note.midi === 65))
    expect(fColumn?.length).toBe('1')
    expect(fColumn?.notes).toEqual([{ key: 'R', note: 'F4', midi: 65, bent: true, sourceMidis: [66] }])
    expect(doc.stats).toMatchObject({ totalNotes: 3, accidentals: 2, merged: 1, onSheet: 2 })
    expect(doc.source.rawMidiRange).toEqual({ min: 60, max: 66 })
    expect(exportFileName(res)).toBe('black-keys-piano-sky-sheet.json')
    expect(describeSource(61)).toBe('C#4 (61)')
  })
})
