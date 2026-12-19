import pkg from '@tonejs/midi';
import type { ParsedMidi, RawNote } from './types';

const Midi: any = (pkg as any).Midi || (pkg as any).default?.Midi || pkg;

export function parseMidiBuffer(buffer: ArrayBuffer, fileName: string): ParsedMidi {
  const midi = new Midi(buffer);
  const notes: RawNote[] = [];
  const trackNames: string[] = [];

  midi.tracks.forEach((t: any, i: number) => {
    const name = (t.name || '').trim() || `Track ${i + 1}`;
    const isPerc = Boolean((t as any).instrument?.percussion) || (t as any).channel === 9 || (t as any).channel === 10;
    trackNames.push(name);
    if (isPerc) return;
    for (const n of t.notes as any[]) {
      notes.push({
        midi: n.midi,
        time: n.time,
        duration: n.duration,
        velocity: n.velocity ?? 0.8,
        track: i,
        trackName: name,
      });
    }
  });

  notes.sort((a, b) => a.time - b.time || a.midi - b.midi);
  const tempos = midi.header.tempos || [];
  const bpm = tempos.length > 0 ? Math.round(tempos[0].bpm * 100) / 100 : null;
  const duration = midi.duration || (notes.length ? Math.max(...notes.map(n => n.time + n.duration)) : 0);
  return { fileName, bpm, duration, notes, trackNames };
}
