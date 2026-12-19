import { Midi } from '@tonejs/midi'

export const DEMO_FILE_NAME = 'Ode to Joy — demo.mid'
export const DEMO_SOURCE_BPM = 104

type DemoNote = [beat: number, midi: number, lengthBeats: number]

/**
 * A short, public-domain melody (Beethoven's "Ode to Joy", first two phrases) with a few
 * supporting chord tones. Everything sits inside C4–C5 so it plays completely on both Piano
 * and Guitar without octave fitting.
 */
const DEMO_NOTES: DemoNote[] = [
  // Phrase 1
  [0, 64, 0.9], [1, 64, 0.9], [2, 65, 0.9], [3, 67, 0.9],
  [4, 67, 0.9], [5, 65, 0.9], [6, 64, 0.9], [7, 62, 0.9],
  [8, 60, 0.9], [9, 60, 0.9], [10, 62, 0.9], [11, 64, 0.9],
  [12, 64, 1.4], [13.5, 62, 0.45], [14, 62, 1.9],
  // Phrase 2
  [16, 64, 0.9], [17, 64, 0.9], [18, 65, 0.9], [19, 67, 0.9],
  [20, 67, 0.9], [21, 65, 0.9], [22, 64, 0.9], [23, 62, 0.9],
  [24, 60, 0.9], [25, 60, 0.9], [26, 62, 0.9], [27, 64, 0.9],
  [28, 62, 1.4], [29.5, 60, 0.45], [30, 60, 1.9],

  // Soft chord tones under the phrase starts and final cadence
  [0, 60, 1.8],
  [8, 64, 1.8], [8, 67, 1.8],
  [16, 60, 1.8], [16, 67, 1.8],
  [24, 64, 1.8], [24, 67, 1.8],
  [30, 64, 1.9], [30, 67, 1.9],
]

/** Build the demo as real MIDI bytes so it travels through the exact same parser as an upload. */
export function createDemoMidiBytes(): ArrayBuffer {
  const midi = new Midi()
  midi.header.setTempo(DEMO_SOURCE_BPM)
  const track = midi.addTrack()
  track.name = 'Melody'
  const beatSeconds = 60 / DEMO_SOURCE_BPM
  for (const [beat, midiNumber, lengthBeats] of DEMO_NOTES) {
    track.addNote({
      midi: midiNumber,
      time: beat * beatSeconds,
      duration: lengthBeats * beatSeconds,
      velocity: 0.8,
    })
  }
  const bytes = midi.toArray()
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}
