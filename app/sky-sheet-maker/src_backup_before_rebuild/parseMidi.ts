import { Midi } from '@tonejs/midi';
import type { ParsedMidi, RawNote } from './types';

const GM: Record<number,string> = {
  0:'Piano',1:'Piano',2:'Piano',3:'Piano',4:'Piano',5:'Piano',6:'Piano',7:'Piano',
  24:'Guitar',25:'Guitar',32:'Bass',33:'Bass',34:'Bass',35:'Bass',
  40:'Violin',41:'Violin',42:'Cello',43:'Cello',44:'Strings',45:'Strings',48:'Strings',
  56:'Trumpet',60:'Horn',68:'Oboe',71:'Clarinet',72:'Flute',73:'Flute',
};

export function parseMidiBuffer(buffer: ArrayBuffer, fileName: string): ParsedMidi {
  const midi = new Midi(buffer);
  const notes: RawNote[] = [];
  const trackNames: string[] = [];
  midi.tracks.forEach((t, i) => {
    const program = typeof (t as any).instrument?.number === 'number' ? (t as any).instrument.number as number : null;
    const name = (t.name || '').trim() || GM[program ?? -1] || `Track ${i + 1}`;
    const isPerc = Boolean((t as any).instrument?.percussion) || t.channel === 9;
    trackNames.push(name);
    if (isPerc) return;
    for (const n of t.notes) {
      notes.push({ midi: n.midi, time: n.time, duration: n.duration, velocity: n.velocity ?? 0.8, track: i, trackName: name, program });
    }
  });
  notes.sort((a,b)=>a.time-b.time || a.midi-b.midi);
  const tempos = midi.header.tempos || [];
  const bpm = tempos.length > 0 ? Math.round(tempos[0].bpm * 100) / 100 : null;
  const duration = midi.duration || (notes.length ? Math.max(...notes.map(n=>n.time+n.duration)) : 0);
  return { fileName, bpm, duration, notes, trackNames };
}
