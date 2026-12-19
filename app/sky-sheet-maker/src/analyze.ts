import type { ParsedMidi, FitInfo, InstrumentId } from './types';
import { getInstrument, midiName, isWhite, distanceToInstrument, SKY_ROWS, toNominal } from './instruments';

export interface Analysis {
  notes: number;
  minMidi: number;
  maxMidi: number;
  duration: number;
  bpm: number | null;
  lowCount: number;
  midCount: number;
  highCount: number;
  sustained: number;
  percussive: number;
  fits: Record<InstrumentId, FitInfo>;
  suggested: { piano: number; violin: number; cello: number };
  reason: string;
}

function clamp(n: number, a: number, b: number) { return Math.max(a, Math.min(b, n)); }

export function analyze(midi: ParsedMidi): Analysis {
  const ns = midi.notes;
  const ids: InstrumentId[] = ['Piano', 'Violin', 'Cello'];

  if (ns.length === 0) {
    const emptyFit = (id: InstrumentId): FitInfo => {
      const inst = getInstrument(id);
      return { id, label: inst.label, color: inst.color, inRange: 0, nearRange: 0, outOfRange: 0, total: 0, fitPercent: 0, suggestedPresence: id === 'Piano' ? 80 : 0, reason: 'No notes.' };
    };
    return { notes: 0, minMidi: 60, maxMidi: 72, duration: 0, bpm: midi.bpm, lowCount: 0, midCount: 0, highCount: 0, sustained: 0, percussive: 0,
      fits: { Piano: emptyFit('Piano'), Violin: emptyFit('Violin'), Cello: emptyFit('Cello') },
      suggested: { piano: 80, violin: 50, cello: 0 }, reason: 'No notes found.' };
  }

  let minMidi = 127, maxMidi = 0, lowCount = 0, midCount = 0, highCount = 0, sustained = 0, percussive = 0;
  for (const n of ns) {
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
    if (n.midi < 60) lowCount++; else if (n.midi <= 84) midCount++; else highCount++;
    if (n.duration >= 0.45) sustained++; else percussive++;
  }
  const total = ns.length;
  const sustainedRatio = sustained / total;
  const lowRatio = lowCount / total;
  const midRatio = midCount / total;

  const fits = {} as Record<InstrumentId, FitInfo>;
  for (const id of ids) {
    const inst = getInstrument(id);
    let inRange = 0, nearRange = 0, outOfRange = 0;
    for (const n of ns) {
      // "in range" = can map into this instrument's nominals with at most an octave fold and (maybe) a black-key snap
      const d = distanceToInstrument(n.midi, inst);
      if (d === 0) inRange++;
      else if (d <= 2) nearRange++;
      else outOfRange++;
      // but also count notes that are in this instrument's native register as a bonus signal
    }
    // A note "belongs" to an instrument register if its natural octave-folded pitch sits inside it.
    const fitPercent = Math.round(((inRange + nearRange * 0.65) / total) * 100);
    fits[id] = { id, label: inst.label, color: inst.color, inRange, nearRange, outOfRange, total, fitPercent, suggestedPresence: 0, reason: '' };
  }

  // Suggest presence (the "most fitting" combination) based on actual note distribution.
  // Piano: always the base carrier (it spans the melody/rhythm mid range C4-C6).
  let piano = 90;
  // Violin: useful when there are sustained notes or a clear upper melody range.
  let violin = 55;
  if (sustainedRatio > 0.25) violin = 75;
  else if (sustainedRatio < 0.08) violin = 35;
  if (midRatio > 0.7) violin = Math.max(violin, 60);

  // Cello: only when there is real low content.
  let cello = 0;
  if (lowRatio > 0.08) cello = clamp(Math.round(35 + lowRatio * 160), 35, 90);
  else if (lowRatio > 0.02) cello = 20; // a little bit of low
  else cello = 0;

  // refine using fit percents
  const pianoFit = fits.Piano.fitPercent;
  const violinFit = fits.Violin.fitPercent;
  const celloFit = fits.Cello.fitPercent;
  if (pianoFit < 50) piano = clamp(piano - 15, 40, 100);
  if (violinFit < 40) violin = clamp(violin - 15, 10, 100);
  if (celloFit < 25 && lowRatio < 0.05) cello = 0;

  fits.Piano.suggestedPresence = piano;
  fits.Violin.suggestedPresence = violin;
  fits.Cello.suggestedPresence = cello;

  fits.Piano.reason = pianoFit >= 60
    ? `Good fit (${pianoFit}%). Most notes sit in C4-C6, so piano carries the song well.`
    : `Partial fit (${pianoFit}%). Many notes need shifting into C4-C6.`;
  fits.Violin.reason = sustainedRatio > 0.2
    ? `Good for the long notes (${Math.round(sustainedRatio * 100)}% sustained). Fit ${violinFit}%.`
    : `Fit ${violinFit}%. Best for a singing melody line; fewer long notes here.`;
  fits.Cello.reason = lowRatio > 0.05
    ? `Useful: ${lowCount} low notes below C4 (${Math.round(lowRatio * 100)}%). Cello covers C2-C4.`
    : `Not much low content (only ${lowCount} notes below C4). Better to leave it off.`;

  const reasonParts: string[] = [];
  reasonParts.push(`Range ${midiName(minMidi)}–${midiName(maxMidi)}.`);
  if (lowRatio > 0.08) reasonParts.push(`There are low notes, so cello helps.`);
  else reasonParts.push(`Most notes are in the middle range, so piano + violin fits best.`);
  if (sustainedRatio > 0.25) reasonParts.push(`Many long notes, so violin is useful.`);
  else if (sustainedRatio < 0.08) reasonParts.push(`Most notes are short, so piano should lead.`);
  const reason = reasonParts.join(' ');

  return { notes: total, minMidi, maxMidi, duration: midi.duration, bpm: midi.bpm, lowCount, midCount, highCount, sustained, percussive, fits, suggested: { piano, violin, cello }, reason };
}

// Build histogram of source notes mapped to the 15 Sky rows (C4-C6 reference) for the graph.
export function pitchHistogram(midi: ParsedMidi): { rowMidi: number; label: string; count: number; inSky: boolean }[] {
  const rows = SKY_ROWS; // C4..C6
  const counts = new Map<number, number>();
  for (const r of rows) counts.set(r, 0);
  let below = 0, above = 0;
  for (const n of midi.notes) {
    // fold into C4-C6 band for display
    let p = Math.round(n.midi);
    while (p < 60) p += 12;
    while (p > 84) p -= 12;
    // snap to nearest row
    let best = rows[0], bd = Infinity;
    for (const r of rows) { const d = Math.abs(r - p); if (d < bd) { bd = d; best = r; } }
    counts.set(best, (counts.get(best) || 0) + 1);
    if (n.midi < 60) below++; else if (n.midi > 84) above++;
  }
  const labels = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'];
  return rows.map((r, i) => ({ rowMidi: r, label: labels[i] + (i >= 7 ? "2" : "1"), count: counts.get(r) || 0, inSky: true }));
}

export function fmtSec(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}
