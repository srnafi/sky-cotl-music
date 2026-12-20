import type { ParsedMidi, FitInfo, InstrumentId, MixSelection } from './types';
import { getInstrument, midiName, SKY_ROWS } from './instruments';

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
  suggested: MixSelection;
  reason: string;
}

export function analyze(midi: ParsedMidi): Analysis {
  const ns = midi.notes;
  const ids: InstrumentId[] = ['Piano', 'Violin', 'Cello'];

  if (ns.length === 0) {
    const emptyFit = (id: InstrumentId): FitInfo => {
      const inst = getInstrument(id);
      return { id, label: inst.label, color: inst.color, inRange: 0, nearRange: 0, outOfRange: 0, total: 0, fitPercent: 0, reason: 'No notes.' };
    };
    return {
      notes: 0, minMidi: 60, maxMidi: 72, duration: 0, bpm: midi.bpm,
      lowCount: 0, midCount: 0, highCount: 0, sustained: 0, percussive: 0,
      fits: { Piano: emptyFit('Piano'), Violin: emptyFit('Violin'), Cello: emptyFit('Cello') },
      suggested: { piano: true, violin: false, cello: false },
      reason: 'No notes found.',
    };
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

  const fits = {} as Record<InstrumentId, FitInfo>;
  for (const id of ids) {
    const inst = getInstrument(id);
    let inRange = 0, nearRange = 0, outOfRange = 0;
    for (const n of ns) {
      if (n.midi >= inst.low && n.midi <= inst.high) {
        inRange++;
        continue;
      }
      const dist = n.midi < inst.low ? inst.low - n.midi : n.midi - inst.high;
      if (dist <= 12) nearRange++;
      else outOfRange++;
    }
    const fitPercent = Math.round(((inRange + nearRange * 0.5) / total) * 100);
    fits[id] = { id, label: inst.label, color: inst.color, inRange, nearRange, outOfRange, total, fitPercent, reason: '' };
  }

  // Role-aware defaults. The user can change them.
  const hasPianoTrack = midi.tracks.some(t => t.role === 'piano' && t.noteCount > 0);
  const hasStringTrack = midi.tracks.some(t => t.role === 'strings' && t.noteCount > 0);
  const hasBassTrack = midi.tracks.some(t => t.role === 'bass' && t.noteCount > 0);
  const lowSustained = ns.filter(n => n.midi < 60 && n.duration >= 0.8).length;

  const suggested: MixSelection = {
    piano: hasPianoTrack || !hasStringTrack,
    violin: hasStringTrack || sustainedRatio >= 0.15,
    cello: hasBassTrack || lowSustained >= 8,
  };
  if (!suggested.piano && !suggested.violin && !suggested.cello) suggested.piano = true;

  fits.Piano.reason = fits.Piano.fitPercent >= 60
    ? `Good fit (${fits.Piano.fitPercent}%). Most notes sit in C4-C6, so piano carries the song well.`
    : `Partial fit (${fits.Piano.fitPercent}%). Many notes need shifting into C4-C6.`;
  fits.Violin.reason = hasStringTrack
    ? `String tracks found. Violin can carry the sustained melody. Fit ${fits.Violin.fitPercent}%.`
    : sustainedRatio > 0.2
      ? `No string track. Violin can still take long notes (${Math.round(sustainedRatio * 100)}% sustained). Fit ${fits.Violin.fitPercent}%.`
      : `Fit ${fits.Violin.fitPercent}%. Few long notes, so violin has little to hold.`;
  fits.Cello.reason = lowSustained >= 8
    ? `Useful: ${lowSustained} sustained low notes. Cello covers C2-C4.`
    : `Not much sustained low content (${lowSustained} notes). Better to leave it off.`;

  const reasonParts: string[] = [];
  reasonParts.push(`Range ${midiName(minMidi)}–${midiName(maxMidi)}.`);
  if (hasStringTrack) reasonParts.push('String tracks are present, so violin can take the sustained line.');
  else if (sustainedRatio > 0.2) reasonParts.push('No string track, so violin will use the long piano notes.');
  if (lowSustained >= 8) reasonParts.push('Sustained low notes are present, so cello can add a bass bed.');
  if (!hasPianoTrack) reasonParts.push('No piano track found, so piano will use the main melodic tracks.');
  const reason = reasonParts.join(' ');

  return {
    notes: total, minMidi, maxMidi, duration: midi.duration, bpm: midi.bpm,
    lowCount, midCount, highCount, sustained, percussive,
    fits, suggested, reason,
  };
}

// Build histogram of source notes mapped to the 15 Sky rows (C4-C6 reference) for the graph.
export function pitchHistogram(midi: ParsedMidi): { rowMidi: number; label: string; count: number; inSky: boolean }[] {
  const rows = SKY_ROWS; // C4..C6
  const counts = new Map<number, number>();
  for (const r of rows) counts.set(r, 0);
  let below = 0, above = 0;
  for (const n of midi.notes) {
    let p = Math.round(n.midi);
    while (p < 60) p += 12;
    while (p > 84) p -= 12;
    let best = rows[0], bd = Infinity;
    for (const r of rows) { const d = Math.abs(r - p); if (d < bd) { bd = d; best = r; } }
    counts.set(best, (counts.get(best) || 0) + 1);
    if (n.midi < 60) below++; else if (n.midi > 84) above++;
  }
  const labels = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'];
  return rows.map((r, i) => ({ rowMidi: r, label: labels[i] + (i >= 7 ? '2' : '1'), count: counts.get(r) || 0, inSky: true }));
}

export function fmtSec(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}
