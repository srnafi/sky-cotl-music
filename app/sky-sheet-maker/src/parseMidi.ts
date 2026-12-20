import * as midiPkg from '@tonejs/midi';
import type { ParsedMidi, RawNote, TrackInfo, TrackRole } from './types';

const Midi: any = (midiPkg as any).Midi || (midiPkg as any).default?.Midi || midiPkg;

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = values.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function maxPolyphony(notes: { time: number }[]): number {
  if (notes.length === 0) return 0;
  const times = notes.map(n => Math.round(n.time * 100)).sort((a, b) => a - b);
  let best = 1;
  let start = 0;
  for (let i = 0; i < times.length; i++) {
    while (times[i] - times[start] > 3) start++; // 30 ms window
    best = Math.max(best, i - start + 1);
  }
  return best;
}

function classifyTrack(program: number | null, channel: number | null, isPercussion: boolean, stats: {
  noteCount: number;
  minMidi: number;
  maxMidi: number;
  medianMidi: number;
  medianDuration: number;
  maxPolyphony: number;
}): TrackRole {
  if (isPercussion) return 'percussion';
  if (program !== null) {
    if (program >= 40 && program <= 51) return 'strings';
    if (program >= 32 && program <= 39) return 'bass';
    if (program >= 0 && program <= 7) return 'piano';
  }
  const span = stats.maxMidi - stats.minMidi;
  if (stats.medianMidi < 55 && stats.medianDuration >= 0.4 && stats.maxPolyphony <= 2) return 'bass';
  if (stats.medianDuration >= 0.35 && stats.maxPolyphony <= 4 && span <= 30) return 'strings';
  if (stats.maxPolyphony >= 2 || stats.noteCount >= 60) return 'piano';
  return 'other';
}

export function parseMidiBuffer(buffer: ArrayBuffer, fileName: string): ParsedMidi {
  const midi = new Midi(buffer);
  const notes: RawNote[] = [];
  const trackNames: string[] = [];
  const tracks: TrackInfo[] = [];

  midi.tracks.forEach((t: any, i: number) => {
    const name = (t.name || '').trim() || `Track ${i + 1}`;
    const channel = typeof t.channel === 'number' ? t.channel : null;
    const program = typeof t.instrument?.number === 'number' ? t.instrument.number : null;
    const isPercussion = Boolean(t.instrument?.percussion) || channel === 9 || channel === 10;
    trackNames.push(name);
    if (!t.notes || t.notes.length === 0) return;

    const pitches = t.notes.map((n: any) => n.midi);
    const durs = t.notes.map((n: any) => n.duration);
    const stats = {
      noteCount: t.notes.length,
      minMidi: Math.min(...pitches),
      maxMidi: Math.max(...pitches),
      medianMidi: median(pitches),
      medianDuration: median(durs),
      maxPolyphony: maxPolyphony(t.notes),
    };
    const role = classifyTrack(program, channel, isPercussion, stats);
    tracks.push({
      index: i,
      name,
      program,
      channel,
      noteCount: stats.noteCount,
      minMidi: stats.minMidi,
      maxMidi: stats.maxMidi,
      medianMidi: stats.medianMidi,
      medianDuration: stats.medianDuration,
      maxPolyphony: stats.maxPolyphony,
      role,
    });

    if (isPercussion) return;
    for (const n of t.notes as any[]) {
      notes.push({
        midi: n.midi,
        time: n.time,
        duration: n.duration,
        velocity: n.velocity ?? 0.8,
        track: i,
        trackName: name,
        program,
        channel,
        isPercussion: false,
      });
    }
  });

  notes.sort((a, b) => a.time - b.time || a.midi - b.midi);
  const tempos = midi.header.tempos || [];
  const bpm = tempos.length > 0 ? Math.round(tempos[0].bpm * 100) / 100 : null;
  const ts = midi.header.timeSignatures?.[0]?.timeSignature;
  const beatsPerBar = Array.isArray(ts) && ts.length === 2 && ts[0] > 0
    ? (ts[0] * 4) / ts[1]
    : 4;
  const duration = midi.duration || (notes.length ? Math.max(...notes.map(n => n.time + n.duration)) : 0);
  return { fileName, bpm, beatsPerBar, duration, notes, trackNames, tracks };
}
