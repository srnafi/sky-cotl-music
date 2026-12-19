import { describe, expect, it } from 'vitest'
import { Midi } from '@tonejs/midi'
import {
  COLUMN_SIZES,
  INSTRUMENTS,
  convertMidi,
  convertMidiBuffer,
  convertNotes,
  fillWithColumns,
  foldIntoRange,
  rowsForInstrument,
  sheetBpmFromSource,
  snapToCMajor,
  type RawNote,
} from './converter'

const spaced = (midis: number[], spacingSeconds = 0.5): RawNote[] =>
  midis.map((midi, index) => ({ midi, time: index * spacingSeconds, duration: 0.1 }))

function bytesOf(midi: Midi): ArrayBuffer {
  const bytes = midi.toArray()
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

describe('tempo', () => {
  it('uses 4× the MIDI tempo, rounded, and falls back to 220', () => {
    expect(sheetBpmFromSource(120)).toBe(480)
    expect(sheetBpmFromSource(55)).toBe(220)
    expect(sheetBpmFromSource(59.9)).toBe(240)
    expect(sheetBpmFromSource(undefined)).toBe(220)
    expect(sheetBpmFromSource(null)).toBe(220)
    expect(sheetBpmFromSource(0)).toBe(220)
    expect(sheetBpmFromSource(-10)).toBe(220)
  })

  it('reads the first tempo, beat length and grid step from a real MIDI file', () => {
    const midi = new Midi()
    midi.header.setTempo(120)
    const track = midi.addTrack()
    track.addNote({ midi: 60, time: 0, duration: 0.25, velocity: 0.8 })

    const result = convertMidiBuffer(bytesOf(midi), 'test.mid', { instrument: 'Piano' })
    expect(result.bpm).toBe(480)
    expect(result.sourceBpm).toBe(120)
    expect(result.beatMs).toBe(125)
    expect(result.unitMs).toBe(15.625)
  })

  it('falls back to 220 BPM when the file writes no tempo event', () => {
    const midi = new Midi()
    midi.addTrack().addNote({ midi: 60, time: 0, duration: 0.1, velocity: 0.8 })

    const result = convertMidiBuffer(bytesOf(midi), 'no-tempo.mid', { instrument: 'Piano' })
    expect(result.sourceBpm).toBeNull()
    expect(result.bpm).toBe(220)
    expect(result.unitMs).toBeCloseTo(60000 / 220 / 8, 10)
  })
})

describe('C-major snapping', () => {
  it('keeps white keys and moves black keys down one semitone', () => {
    const expected: Record<number, [number, boolean]> = {
      60: [60, false], // C
      61: [60, true], // C#
      62: [62, false], // D
      63: [62, true], // D#
      64: [64, false], // E
      65: [65, false], // F
      66: [65, true], // F#
      67: [67, false], // G
      68: [67, true], // G#
      69: [69, false], // A
      70: [69, true], // A#
      71: [71, false], // B
      72: [72, false], // C
    }
    for (const [input, [id, accidental]] of Object.entries(expected)) {
      expect(snapToCMajor(Number(input))).toEqual({ id, accidental })
    }
  })

  it('works periodically far outside the instrument range', () => {
    expect(snapToCMajor(25)).toEqual({ id: 24, accidental: true }) // C#1 -> C1
    expect(snapToCMajor(108)).toEqual({ id: 108, accidental: false }) // C8
  })
})

describe('Piano conversion', () => {
  it('keeps 60–84, bends black keys down, drops notes outside the range', () => {
    const raw = spaced([59, ...Array.from({ length: 27 }, (_, i) => 60 + i)])
    const result = convertNotes(raw, 120, { instrument: 'Piano' })
    const numbers = result.placedNotes.map((note) => note.midi)

    expect(numbers).toEqual([
      60, 60, 62, 62, 64, 65, 65, 67, 67, 69, 69, 71, 72, 72, 74, 74, 76, 77, 77, 79, 79, 81, 81,
      83, 84, 84,
    ])
    expect(result.stats).toEqual({
      totalNotes: 28,
      kept: 26,
      onSheet: 26,
      accidentals: 11,
      outOfRange: 2, // 59 and 86
      merged: 0,
    })
    // 85 (C#6) snaps down to 84 (C6) before the range check, so it is kept.
    const top = result.placedNotes[result.placedNotes.length - 1]
    expect(top).toMatchObject({ midi: 84, name: 'C6', key: 'B', accidental: true, sourceMidis: [85] })
  })

  it('reports the 15 piano rows highest first with the right keys', () => {
    const result = convertNotes([], 120, { instrument: 'Piano' })
    expect(result.rows.map((row) => `${row.name}:${row.key}`)).toEqual([
      'C6:B', 'B5:V', 'A5:C', 'G5:X', 'F5:Z',
      'E5:G', 'D5:F', 'C5:D', 'B4:S', 'A4:A',
      'G4:T', 'F4:R', 'E4:E', 'D4:W', 'C4:Q',
    ])
  })
})

describe('Guitar conversion', () => {
  it('sounds the same 15 keys one octave lower (C3–C5)', () => {
    const raw = spaced([47, 48, 49, 50, 71, 72, 73, 74])
    const result = convertNotes(raw, 120, { instrument: 'Guitar' })

    expect(result.placedNotes.map((note) => note.midi)).toEqual([48, 48, 50, 71, 72, 72])
    expect(result.stats).toMatchObject({
      totalNotes: 8,
      kept: 6,
      onSheet: 6,
      accidentals: 2, // 49 and 73
      outOfRange: 2, // 47 and 74
      merged: 0,
    })
    expect(result.rangeText).toBe('C3–C5')
    expect(result.rows[0]).toMatchObject({ midi: 72, name: 'C5', key: 'B' })
    expect(result.rows[14]).toMatchObject({ midi: 48, name: 'C3', key: 'Q' })
    expect(result.placedNotes[0]).toMatchObject({ midi: 48, name: 'C3', key: 'Q', rowIndex: 14 })
  })
})

describe('octave fit', () => {
  it('does nothing by default', () => {
    expect(foldIntoRange('Piano', 59, 0)).toBe(59)
    expect(foldIntoRange('Piano', 86, 0)).toBe(86)
    const result = convertNotes(spaced([59, 86]), 120, { instrument: 'Piano' })
    expect(result.stats.onSheet).toBe(0)
    expect(result.stats.outOfRange).toBe(2)
  })

  it('moves notes outside the range by whole octaves before snapping', () => {
    expect(foldIntoRange('Piano', 59, 1)).toBe(71) // B3 -> B4
    expect(foldIntoRange('Piano', 86, 1)).toBe(74) // D6 -> D5
    expect(foldIntoRange('Piano', 98, 1)).toBe(86) // D7 -> D6, still too high
    expect(foldIntoRange('Piano', 98, 2)).toBe(74)
    expect(foldIntoRange('Guitar', 36, 1)).toBe(48) // C2 -> C3
    expect(foldIntoRange('Guitar', 84, 1)).toBe(72) // C6 -> C5
  })

  it('folds before snapping (Sky Music behaviour), so a top-edge black key lands an octave lower', () => {
    const without = convertNotes([{ midi: 85, time: 0, duration: 0.1 }], 120, { instrument: 'Piano' })
    expect(without.placedNotes[0]).toMatchObject({ midi: 84, accidental: true })

    const folded = convertNotes([{ midi: 85, time: 0, duration: 0.1 }], 120, {
      instrument: 'Piano',
      octaveFit: 1,
    })
    expect(folded.placedNotes[0]).toMatchObject({ midi: 72, accidental: true })

    const rescued = convertNotes([{ midi: 98, time: 0, duration: 0.1 }], 120, {
      instrument: 'Piano',
      octaveFit: 2,
    })
    expect(rescued.placedNotes[0]).toMatchObject({ midi: 74, name: 'D5', accidental: false })
    expect(rescued.stats.outOfRange).toBe(0)
  })
})

describe('column layout', () => {
  it('fills gaps greedily with 1, 1/2, 1/4 and 1/8 columns', () => {
    expect(COLUMN_SIZES.map((size) => size.units)).toEqual([8, 4, 2, 1])
    expect(fillWithColumns(21)).toEqual([0, 0, 1, 3]) // 8 + 8 + 4 + 1
    expect(fillWithColumns(8)).toEqual([0])
    expect(fillWithColumns(4)).toEqual([1])
    expect(fillWithColumns(3)).toEqual([2, 3])
    expect(fillWithColumns(7)).toEqual([1, 2, 3])
    expect(fillWithColumns(1)).toEqual([3])
  })

  it('places chords on the absolute grid and fills the gap before each chord', () => {
    // 120 BPM -> sheet 480, unit = 15.625 ms. 0, 187.5 and 375 ms are 0, 12 and 24 units.
    const raw: RawNote[] = [
      { midi: 60, time: 0, duration: 0.1 },
      { midi: 64, time: 0.1875, duration: 0.1 },
      { midi: 67, time: 0.375, duration: 0.1 },
    ]
    const result = convertNotes(raw, 120, { instrument: 'Piano' })

    expect(result.columns.map((column) => column.label)).toEqual(['1', '1/2', '1', '1/2', '1'])
    expect(result.columns.map((column) => column.startUnits)).toEqual([0, 8, 12, 20, 24])
    expect(result.columns.map((column) => column.notes.map((note) => note.midi))).toEqual([
      [60], [], [64], [], [67],
    ])
    expect(result.columns[2].timeMs).toBeCloseTo(187.5, 10)
    expect(result.totalUnits).toBe(32)
    expect(result.totalMs).toBe(500)
  })

  it('extends the final gap to the last note length when it exceeds a full column', () => {
    // 200 ms / 15.625 ms = 12.8 -> 13 units = 8 + 4 + 1.
    const result = convertNotes([{ midi: 60, time: 0, duration: 0.2 }], 120, { instrument: 'Piano' })
    expect(result.columns.map((column) => column.label)).toEqual(['1', '1/2', '1/8'])
    expect(result.columns.map((column) => column.startUnits)).toEqual([0, 8, 12])
    expect(result.totalUnits).toBe(13)
    expect(result.columns[0].notes).toHaveLength(1)
    expect(result.columns[1].notes).toHaveLength(0)
    expect(result.columns[2].notes).toHaveLength(0)
  })

  it('gives the last note at least one full column even when its duration is tiny', () => {
    const result = convertNotes([{ midi: 60, time: 0, duration: 0.001 }], 120, { instrument: 'Piano' })
    expect(result.columns.map((column) => column.label)).toEqual(['1'])
    expect(result.totalUnits).toBe(8)
  })

  it('buckets a 21-unit gap into 1, 1, 1/2 and 1/8 columns, with the next chord on unit 21', () => {
    // 100 BPM -> sheet 400, beat = 150 ms, unit = 18.75 ms. 21 units = 393.75 ms.
    const raw: RawNote[] = [
      { midi: 60, time: 0, duration: 0.05 },
      { midi: 64, time: 0.39375, duration: 0.05 },
    ]
    const result = convertNotes(raw, 100, { instrument: 'Piano' })
    expect(result.columns.map((column) => column.label)).toEqual(['1', '1', '1/2', '1/8', '1'])
    expect(result.columns.map((column) => column.startUnits)).toEqual([0, 8, 16, 20, 21])
    expect(result.columns.map((column) => column.notes.map((note) => note.midi))).toEqual([
      [60], [], [], [], [64],
    ])
    expect(result.totalUnits).toBe(29) // 21 units of gap + one full trailing column
  })
})

describe('chords, tolerance and duplicate merging', () => {
  it('groups notes within half a grid step and keeps separate notes after it', () => {
    // 120 BPM -> unit 15.625 ms, tolerance 7.8125 ms. 7 ms joins, 8 ms does not.
    const raw: RawNote[] = [
      { midi: 60, time: 0, duration: 0.1 },
      { midi: 61, time: 0, duration: 0.1 }, // snaps to 60 -> duplicate
      { midi: 64, time: 0.001, duration: 0.1 },
      { midi: 65, time: 0.002, duration: 0.1 },
      { midi: 66, time: 0.003, duration: 0.1 }, // snaps to 65 -> duplicate
      { midi: 67, time: 0.007, duration: 0.1 }, // joins first chord
      { midi: 69, time: 0.008, duration: 0.1 }, // new group -> slot 1
    ]
    const result = convertNotes(raw, 120, { instrument: 'Piano' })

    expect(result.columns.map((column) => column.label)).toEqual(['1/8', '1'])
    expect(result.columns[0].notes.map((note) => note.midi)).toEqual([60, 64, 65, 67])
    expect(result.columns[0].notes[0]).toMatchObject({
      accidental: true, // one of its sources was C#
      sourceMidis: [60, 61],
    })
    expect(result.columns[0].notes[2]).toMatchObject({
      accidental: true,
      sourceMidis: [65, 66],
    })
    expect(result.columns[1].notes.map((note) => note.midi)).toEqual([69])
    expect(result.columns[1].startUnits).toBe(1)
    expect(result.stats).toEqual({
      totalNotes: 7,
      kept: 7,
      onSheet: 5,
      accidentals: 2,
      outOfRange: 0,
      merged: 2,
    })
  })

  it('merges different source pitches that snap to the same key at the same moment', () => {
    const result = convertNotes(
      [
        { midi: 65, time: 0, duration: 0.1 }, // F
        { midi: 66, time: 0.001, duration: 0.1 }, // F# -> F
      ],
      120,
      { instrument: 'Piano' }
    )
    expect(result.placedNotes).toHaveLength(1)
    expect(result.placedNotes[0]).toMatchObject({
      midi: 65,
      accidental: true,
      sourceMidis: [65, 66],
    })
    expect(result.stats.merged).toBe(1)
  })
})

describe('real MIDI files and multiple tracks', () => {
  it('merges all note-bearing tracks, ignores silent tracks, and uses fixed C-major Piano', () => {
    const midi = new Midi()
    midi.header.setTempo(100) // sheet 400 BPM, beat 150 ms, unit 18.75 ms
    midi.addTrack() // silent conductor-like track

    const melody = midi.addTrack()
    melody.name = 'Melody'
    melody.addNote({ midi: 60, time: 0, duration: 0.1, velocity: 0.8 })
    melody.addNote({ midi: 64, time: 0.6, duration: 0.1, velocity: 0.8 })
    melody.addNote({ midi: 67, time: 1.2, duration: 0.1, velocity: 0.8 })

    const harmony = midi.addTrack()
    harmony.name = 'Harmony'
    harmony.addNote({ midi: 48, time: 0, duration: 0.1, velocity: 0.7 }) // out of Piano range
    harmony.addNote({ midi: 72, time: 1.8, duration: 0.1, velocity: 0.7 })

    const result = convertMidiBuffer(bytesOf(midi), 'song.mid', { instrument: 'Piano' })

    expect(result.trackCount).toBe(2)
    expect(result.totalTracks).toBe(3)
    expect(result.placedNotes.map((note) => note.midi)).toEqual([60, 64, 67, 72])
    // 0, 0.6, 1.2, 1.8s are 0, 32, 64, 96 units; gaps are 32 units (4 full columns) each,
    // plus one trailing full column after the last note.
    expect(result.columns).toHaveLength(13)
    expect(result.columns.every((column) => column.tempoChanger === 0)).toBe(true)
    expect(result.columns[12].timeMs).toBe(1800)
    expect(result.totalUnits).toBe(104)
    expect(result.totalMs).toBe(1950)
    expect(result.stats).toEqual({
      totalNotes: 5,
      kept: 4,
      onSheet: 4,
      accidentals: 0,
      outOfRange: 1,
      merged: 0,
    })
    expect(result.sourceRange).toEqual({ min: 48, max: 72 })
  })

  it('reports raw facts for an empty MIDI without throwing', () => {
    const result = convertNotes([], undefined, { instrument: 'Piano' })
    expect(result.columns).toEqual([])
    expect(result.placedNotes).toEqual([])
    expect(result.bpm).toBe(220)
    expect(result.rows).toHaveLength(15)
    expect(result.stats).toEqual({
      totalNotes: 0,
      kept: 0,
      onSheet: 0,
      accidentals: 0,
      outOfRange: 0,
      merged: 0,
    })
  })

  it('keeps all notes when switching the same in-range file between Piano, Guitar and In C', () => {
    const midi = new Midi()
    midi.header.setTempo(120)
    const track = midi.addTrack()
    for (const midiNumber of [60, 62, 64, 65, 67, 69, 71, 72]) {
      track.addNote({ midi: midiNumber, time: 0, duration: 0.1, velocity: 0.8 })
    }
    const result = convertMidiBuffer(bytesOf(midi), 'chord.mid', { instrument: 'Guitar' })
    expect(result.instrument).toBe('Guitar')
    expect(result.stats.onSheet).toBe(8)
    expect(result.columns[0].notes.map((note) => note.midi)).toEqual([60, 62, 64, 65, 67, 69, 71, 72])
    // Rows still cover C3–C5 even though all notes are in the top octave of the Guitar.
    expect(result.rows).toHaveLength(15)
    expect(rowsForInstrument('Guitar')[0].midi).toBe(72)
    expect(INSTRUMENTS.Guitar.notes[0]).toBe(48)
  })

  it('ignores key signatures and always snaps to C major', () => {
    const midi = new Midi()
    midi.header.setTempo(120)
    midi.header.keySignatures.push({ ticks: 0, key: 'D', scale: 'major' })
    const track = midi.addTrack()
    track.addNote({ midi: 66, time: 0, duration: 0.1, velocity: 0.8 }) // F# in D major
    const result = convertMidi(midi, 'd-major.mid', { instrument: 'Piano' })
    expect(result.placedNotes[0]).toMatchObject({ midi: 65, name: 'F4', accidental: true })
  })
})
