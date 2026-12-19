import type { ParsedMidi, RawNote } from './types';
import { getInstrument, midiName, isWhite } from './instruments';

export interface Analysis {
  notes: number;
  minMidi: number;
  maxMidi: number;
  low: number;   // < C4
  mid: number;   // C4-C6
  high: number;  // > C6
  sustained: number; // >= 0.45s
  black: number;
  rangeSpread: number;
  suggested: { piano: number; violin: number; cello: number }; // 0-100 presence
  reason: string;
}

export function analyze(midi: ParsedMidi): Analysis {
  const ns = midi.notes;
  if (ns.length === 0) {
    return { notes:0,minMidi:60,maxMidi:72,low:0,mid:0,high:0,sustained:0,black:0,rangeSpread:0,
      suggested:{piano:80,violin:60,cello:0}, reason:'No notes found.' };
  }
  let minMidi=127,maxMidi=0,low=0,mid=0,high=0,sustained=0,black=0;
  for (const n of ns) {
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
    if (n.midi < 60) low++; else if (n.midi <= 84) mid++; else high++;
    if (n.duration >= 0.45) sustained++;
    if (!isWhite(n.midi)) black++;
  }
  const total = ns.length;
  const lowRatio = low/total;
  const sustainedRatio = sustained/total;
  const rangeSpread = maxMidi - minMidi;

  // defaults
  let piano = 85;
  let violin = 55;
  let cello = 0;
  let reason = 'Piano carries the song. Violin adds a singing line.';

  if (lowRatio > 0.08) {
    cello = Math.round(Math.min(90, 35 + lowRatio * 140));
    reason = `This song has low notes (${midiName(minMidi)}–${midiName(maxMidi)}). Piano carries the rhythm, violin carries the melody, cello carries the low sustained notes.`;
  } else {
    cello = 0;
    reason = `This song sits in the mid range (${midiName(minMidi)}–${midiName(maxMidi)}). Piano + violin fits best. Cello is off because there are almost no low notes.`;
  }

  if (sustainedRatio > 0.25) {
    violin = Math.round(Math.min(95, 60 + sustainedRatio * 80));
    reason += ' There are many long notes, so violin is useful.';
  } else if (sustainedRatio < 0.08) {
    violin = Math.round(Math.max(25, 40));
  }

  // If the source looks very "piano-like" (lots of short notes, wide range) keep piano strong
  if (rangeSpread > 18) piano = 90;

  return { notes:total, minMidi, maxMidi, low, mid, high, sustained, black, rangeSpread,
    suggested:{ piano, violin, cello }, reason };
}

export function fmtSec(s: number): string {
  const m = Math.floor(s/60); const sec = Math.floor(s%60);
  return `${m}:${String(sec).padStart(2,'0')}`;
}
