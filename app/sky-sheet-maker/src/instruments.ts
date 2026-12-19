import type { SkyInstrument, InstrumentId } from './types';

const N15 = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84]; // C4-C6 shape

function mk(id: InstrumentId, name: string, label: string, base: number, color: string): SkyInstrument {
  return { id, name, label, base, low: base, high: base + 24, nominals: N15.map(n => n - 60 + base), color };
}

export const INSTRUMENTS: SkyInstrument[] = [
  mk('Piano',  'Piano',  'Piano',  60, '#7ed7d0'),
  mk('Violin', 'Violin', 'Violin', 60, '#f2c37b'),
  mk('Cello',  'Cello',  'Cello',  36, '#cfa6f3'),
];

export const BY_ID: Record<InstrumentId, SkyInstrument> = {
  Piano: INSTRUMENTS[0],
  Violin: INSTRUMENTS[1],
  Cello: INSTRUMENTS[2],
};

export function getInstrument(id: InstrumentId): SkyInstrument { return BY_ID[id]; }

const WHITE_PCS = new Set([0, 2, 4, 5, 7, 9, 11]);
export function isWhite(midi: number): boolean { return WHITE_PCS.has(((midi % 12) + 12) % 12); }
export function snapWhite(midi: number): number { return isWhite(midi) ? midi : midi - 1; }

export function midiName(midi: number): string {
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const n = Math.round(midi);
  const pc = ((n % 12) + 12) % 12;
  const oct = Math.floor(n / 12) - 1;
  return names[pc] + oct;
}

export function foldIntoRange(midi: number, low: number, high: number): { midi: number; shifts: number } {
  let p = midi;
  let shifts = 0;
  while (p < low) { p += 12; shifts++; }
  while (p > high) { p -= 12; shifts++; }
  if (p < low) p = low;
  if (p > high) p = high;
  return { midi: p, shifts };
}

// Distance (in semitones) from a midi note to the nearest nominal in an instrument, after best octave fold.
export function distanceToInstrument(midi: number, inst: SkyInstrument): number {
  const white = snapWhite(Math.round(midi));
  // try a few octave shifts and pick min distance to any nominal
  let best = Infinity;
  for (let shift = -36; shift <= 36; shift += 12) {
    const p = white + shift;
    for (const nom of inst.nominals) {
      const d = Math.abs(p - nom);
      if (d < best) best = d;
    }
  }
  return best === Infinity ? 99 : best;
}

export function toNominal(midi: number, inst: SkyInstrument): { nominal: number; snapped: boolean; lifted: boolean } {
  const white = snapWhite(Math.round(midi));
  const snapped = white !== Math.round(midi);
  const folded = foldIntoRange(white, inst.low, inst.high);
  let p = folded.midi;
  if (!inst.nominals.includes(p)) {
    let best = inst.nominals[0];
    let bd = Infinity;
    for (const n of inst.nominals) { const d = Math.abs(n - p); if (d < bd) { bd = d; best = n; } }
    p = best;
  }
  return { nominal: p, snapped, lifted: folded.shifts > 0 };
}

export const SKY_ROWS = N15.slice(); // C4-C6 reference rows for graph
export function rowLabel(midi: number): string {
  const map: Record<number, string> = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' };
  const pc = ((midi % 12) + 12) % 12;
  const oct = Math.floor(midi / 12) - 1;
  return (map[pc] || midiName(midi)) + oct;
}
