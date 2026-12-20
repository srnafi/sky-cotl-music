import type {
  BuildResult, BuiltTrack, MappedNote, ParsedMidi, RawNote, MixSelection, SkyInstrument, TrackRole,
} from './types';
import { getInstrument, toNominal, snapWhite } from './instruments';

export interface BuildOptions {
  mix: MixSelection;
  transpose: number | 'auto';
}

interface Ev {
  src: RawNote;
  time: number;
  dur: number;
  midi: number;
  t: number;
  white: number;
  role: TrackRole;
}

interface TimeGroup {
  time: number;
  events: Ev[];
}

interface Section {
  start: number;
  end: number;
  tonic: number;
  mode: 'major' | 'minor';
  shift: number;
}

interface KeyGuess {
  tonic: number;
  mode: 'major' | 'minor';
  score: number;
}

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10]; // natural minor

function clamp(n: number, a: number, b: number) { return Math.max(a, Math.min(b, n)); }

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = values.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function detectKey(notes: { midi: number; time: number; duration: number }[], start: number, end: number): KeyGuess {
  const hist = new Array(12).fill(0);
  let count = 0;
  let lastLowPc = -1;
  let lastLowTime = -1;
  for (const n of notes) {
    if (n.time < start || n.time >= end) continue;
    const pc = ((n.midi % 12) + 12) % 12;
    hist[pc] += Math.max(0.05, n.duration);
    count++;
    if (n.midi < 60 && n.time > lastLowTime) {
      lastLowTime = n.time;
      lastLowPc = pc;
    }
  }
  if (count < 8) return { tonic: 0, mode: 'major', score: -1 };
  const total = hist.reduce((s, v) => s + v, 0);
  let best: KeyGuess = { tonic: 0, mode: 'major', score: -1 };
  let bestRank = -Infinity;
  for (let tonic = 0; tonic < 12; tonic++) {
    for (const mode of ['major', 'minor'] as const) {
      const steps = mode === 'major' ? MAJOR_STEPS : MINOR_STEPS;
      let inScale = 0;
      for (let pc = 0; pc < 12; pc++) {
        const rel = ((pc - tonic) % 12 + 12) % 12;
        if (steps.includes(rel)) inScale += hist[pc];
      }
      const scaleScore = total > 0 ? inScale / total : 0;
      const tonicScore = total > 0 ? hist[tonic] / total : 0;
      const lastLowTie = lastLowPc === tonic ? 0.04 : 0;
      const rank = scaleScore + tonicScore * 0.08 + lastLowTie;
      if (rank > bestRank) {
        bestRank = rank;
        best = { tonic, mode, score: scaleScore };
      }
    }
  }
  return best;
}

function relativeMajor(key: KeyGuess): number {
  return key.mode === 'minor' ? (key.tonic + 3) % 12 : key.tonic;
}

function shiftForKey(key: KeyGuess): number {
  const target = key.mode === 'minor' ? 9 : 0; // A minor or C major
  const raw = ((target - key.tonic + 6) % 12 + 12) % 12 - 6; // [-6, 5]
  return raw;
}

function melodyPitch(notes: RawNote[]): number {
  if (notes.length === 0) return 72;
  const p = notes.map(n => n.midi).sort((a, b) => a - b);
  return p[Math.min(p.length - 1, Math.floor(p.length * 0.85))];
}

function pitchClassHistogram(notes: { midi: number; time: number; duration: number }[], start: number, end: number): number[] {
  const h = new Array(12).fill(0);
  for (const n of notes) {
    if (n.time < start || n.time >= end) continue;
    h[((n.midi % 12) + 12) % 12] += Math.max(0.05, n.duration);
  }
  const total = h.reduce((s, v) => s + v, 0);
  return total > 0 ? h.map(v => v / total) : h;
}

function histogramDistance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

function planTranspose(midi: ParsedMidi, mode: number | 'auto', warnings: string[]): Section[] {
  const notes = midi.notes;
  const duration = Math.max(0, ...notes.map(n => n.time + n.duration));
  if (mode !== 'auto') {
    const shift = Math.round(mode);
    if (shift !== 0) warnings.push(`Notes moved by ${shift > 0 ? '+' : ''}${shift} semitones (manual).`);
    return [{ start: 0, end: duration + 1, tonic: 0, mode: 'major', shift }];
  }
  if (notes.length < 40 || duration < 20) {
    return [{ start: 0, end: duration + 1, tonic: 0, mode: 'major', shift: 0 }];
  }

  const bpm = midi.bpm && midi.bpm > 20 ? midi.bpm : 120;
  const barSec = (midi.beatsPerBar || 4) * 60 / bpm;
  const totalBars = Math.max(1, Math.floor(duration / barSec));
  const minBars = 8;
  if (totalBars < minBars * 2) {
    const key = detectKey(notes, 0, duration + 1);
    const shift = shiftForKey(key);
    const melody = melodyPitch(notes);
    const adjusted = adjustOctave(shift, melody);
    return [{ start: 0, end: duration + 1, ...key, shift: adjusted }];
  }

  const globalKey = detectKey(notes, 0, duration + 1);
  const melody = melodyPitch(notes);
  const windowBars = 4;
  const candidates: { bar: number; dist: number }[] = [];
  const maxBar = totalBars - minBars;
  for (let bar = minBars; bar <= maxBar; bar++) {
    const split = bar * barSec;
    const leftStart = Math.max(0, split - windowBars * barSec);
    const rightEnd = Math.min(duration, split + windowBars * barSec);
    const left = detectKey(notes, leftStart, split);
    const right = detectKey(notes, split, rightEnd);
    if (left.score < 0.55 || right.score < 0.55) continue;
    if (relativeMajor(left) === relativeMajor(right)) continue;
    const dist = histogramDistance(
      pitchClassHistogram(notes, leftStart, split),
      pitchClassHistogram(notes, split, rightEnd),
    );
    candidates.push({ bar, dist });
  }

  if (candidates.length > 0) {
    const maxDist = Math.max(...candidates.map(c => c.dist));
    // Pick the earliest strong change. The peak can sit one bar late.
    const chosen = candidates.find(c => c.dist >= maxDist * 0.90) ?? candidates[0];
    const split = chosen.bar * barSec;
    const leftKey = detectKey(notes, 0, split);
    const rightKey = detectKey(notes, split, duration + 1);
    if (relativeMajor(leftKey) !== relativeMajor(rightKey)) {
      const leftShift = adjustOctave(shiftForKey(leftKey), melody);
      const rightShift = adjustOctave(shiftForKey(rightKey), melody);
      warnings.push(`Key change at bar ${chosen.bar}: ${keyName(leftKey)} to ${keyName(rightKey)}.`);
      return [
        { start: 0, end: split, ...leftKey, shift: leftShift },
        { start: split, end: duration + 1, ...rightKey, shift: rightShift },
      ];
    }
  }

  const shift = adjustOctave(shiftForKey(globalKey), melody);
  return [{ start: 0, end: duration + 1, ...globalKey, shift }];
}

function adjustOctave(shift: number, melody: number): number {
  let s = shift;
  if (melody + s < 60) s += 12;
  else if (melody + s > 84) s -= 12;
  return s;
}

function keyName(key: KeyGuess): string {
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  return `${names[key.tonic]} ${key.mode}`;
}

function makeTranspose(sections: Section[]): (time: number) => number {
  return (time: number) => {
    for (const s of sections) if (time >= s.start && time < s.end) return s.shift;
    return sections[sections.length - 1]?.shift ?? 0;
  };
}

function groupByOnset(events: Ev[], windowSec = 0.04): TimeGroup[] {
  const groups: TimeGroup[] = [];
  for (const ev of events) {
    const g = groups[groups.length - 1];
    if (g && Math.abs(ev.time - g.time) <= windowSec) g.events.push(ev);
    else groups.push({ time: ev.time, events: [ev] });
  }
  return groups;
}

function dedupe(notes: MappedNote[]): MappedNote[] {
  const best = new Map<string, MappedNote>();
  for (const n of notes) {
    const k = `${n.timeMs}|${n.nominal}`;
    const prev = best.get(k);
    if (!prev) { best.set(k, { ...n }); continue; }
    if (n.durationMs > prev.durationMs) prev.durationMs = n.durationMs;
  }
  return [...best.values()].sort((a, b) => a.timeMs - b.timeMs || a.nominal - b.nominal);
}

// Shift a note by octaves until it fits the instrument range.
function fitNominal(nominal: number, inst: SkyInstrument): number {
  let n = nominal;
  while (n < inst.low) n += 12;
  while (n > inst.high) n -= 12;
  return n;
}

// Add the notes of a disabled instrument to a selected one.
function mergeNotes(base: MappedNote[], extra: MappedNote[], inst: SkyInstrument): MappedNote[] {
  const moved = extra.map(note => ({ ...note, nominal: fitNominal(note.nominal, inst) }));
  return dedupe([...base, ...moved]);
}

function thinChord<T extends { ev: Ev }>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  const sorted = items.slice().sort((a, b) => a.ev.white - b.ev.white);
  const out: T[] = [sorted[0], sorted[sorted.length - 1]];
  const inner = sorted.slice(1, -1);
  const need = max - 2;
  for (let i = 0; i < need && inner.length > 0; i++) {
    const idx = Math.round(((i + 1) * (inner.length + 1)) / (need + 1)) - 1;
    out.push(inner[clamp(idx, 0, inner.length - 1)]);
  }
  const seen = new Set<T>();
  return out.filter(x => { if (seen.has(x)) return false; seen.add(x); return true; }).sort((a, b) => a.ev.white - b.ev.white);
}

function foldLowForPiano(midi: number): number {
  let p = snapWhite(Math.round(midi));
  while (p < 60) p += 12;
  while (p > 72) p -= 12;
  return p;
}

function trackRoles(midi: ParsedMidi): Map<number, TrackRole> {
  const map = new Map<number, TrackRole>();
  for (const t of midi.tracks) map.set(t.index, t.role);
  return map;
}

export function buildSheet(midi: ParsedMidi, opts: BuildOptions): BuildResult {
  const warnings: string[] = [];
  const sourceNotes = midi.notes;

  if (sourceNotes.length === 0) {
    return {
      name: midi.fileName.replace(/\.[^.]+$/, '') || 'song',
      bpm: midi.bpm ? Math.round(midi.bpm) : 120,
      tracks: [],
      warnings: ['This MIDI has no notes.'],
      stats: { sourceNotes: 0, placedNotes: 0, transposed: 0, dropped: 0 },
    };
  }

  const mix: MixSelection = {
    piano: Boolean(opts.mix.piano),
    violin: Boolean(opts.mix.violin),
    cello: Boolean(opts.mix.cello),
  };
  if (!mix.piano && !mix.violin && !mix.cello) {
    return {
      name: midi.fileName.replace(/\.[^.]+$/, '') || 'song',
      bpm: midi.bpm ? Math.round(midi.bpm) : 120,
      tracks: [],
      warnings: ['Choose at least one instrument.'],
      stats: { sourceNotes: sourceNotes.length, placedNotes: 0, transposed: 0, dropped: 0 },
    };
  }

  const roles = trackRoles(midi);
  const sections = planTranspose(midi, opts.transpose, warnings);
  const getTranspose = makeTranspose(sections);
  const transposeStart = sections[0]?.shift ?? 0;

  const events: Ev[] = sourceNotes.map(src => {
    const t = src.midi + getTranspose(src.time);
    return {
      src,
      time: src.time,
      dur: Math.max(0.05, src.duration),
      midi: src.midi,
      t,
      white: snapWhite(Math.round(t)),
      role: roles.get(src.track) ?? 'other',
    };
  }).sort((a, b) => a.time - b.time || a.white - b.white);

  let pianoSource = events.filter(e => e.role === 'piano');
  const stringSource = events.filter(e => e.role === 'strings');
  const hasPianoTrack = pianoSource.length > 0;
  if (pianoSource.length === 0) {
    // No clear piano track. Use the remaining melodic material.
    pianoSource = events.filter(e => e.role !== 'strings' && e.role !== 'bass');
    if (pianoSource.length === 0) pianoSource = events.slice();
  }
  const hasStringTrack = stringSource.length > 0;

  if (!hasPianoTrack && mix.piano) warnings.push('No piano track found. Piano uses the main melodic tracks.');
  if (!hasStringTrack && mix.violin) warnings.push('No string track found. Violin uses long piano notes.');
  if (!mix.piano) warnings.push('Piano is off. Its notes moved to the selected instruments.');
  if (!mix.violin) warnings.push('Violin is off. Its notes moved to the selected instruments.');
  if (!mix.cello) warnings.push('Cello is off. Its notes moved to the selected instruments.');

  // Build all three lines, even when an instrument is off. Off lines merge below.
  const gen = { piano: true, violin: true, cello: true };

  // Violin entry: first sustained mid/high note. Used to keep cello out of the intro.
  let violinEntry = Infinity;
  const entryPool = hasStringTrack ? stringSource : pianoSource;
  for (const e of entryPool) {
    if (e.white >= 60 && e.dur >= 0.35) { violinEntry = Math.min(violinEntry, e.time); }
  }
  if (!isFinite(violinEntry)) violinEntry = 0;

  const songEnd = Math.max(0, ...events.map(e => e.time + e.dur));
  const buildStart = songEnd * 0.55;
  const buildEnd = songEnd * 0.92;
  const inBuild = (t: number) => t >= buildStart && t < buildEnd;

  const pianoInst = getInstrument('Piano');
  const violinInst = getInstrument('Violin');
  const celloInst = getInstrument('Cello');

  const pianoNotes: MappedNote[] = [];
  const violinNotes: MappedNote[] = [];
  const celloNotes: MappedNote[] = [];
  let dropped = 0;

  // ---------- Piano: full piano track, taps only ----------
  if (gen.piano) {
    const pianoGroups = groupByOnset(pianoSource);
    for (const g of pianoGroups) {
      const byNominal = new Map<number, Ev>();
      for (const ev of g.events) {
        let nominal: number;
        if (ev.white >= 60) {
          nominal = toNominal(ev.t, pianoInst).nominal;
        } else {
          const isIntro = g.time < violinEntry;
          if (ev.dur >= 0.9 && !isIntro) continue; // cello owns sustained low notes
          nominal = toNominal(foldLowForPiano(ev.t), pianoInst).nominal;
        }
        const prev = byNominal.get(nominal);
        if (!prev || ev.dur > prev.dur) byNominal.set(nominal, ev);
      }
      const items = [...byNominal.entries()].map(([nominal, ev]) => ({ ev, nominal }));
      const chord = thinChord(items, 5);
      for (const item of chord) {
        pianoNotes.push({ timeMs: Math.round(g.time * 1000), durationMs: 120, nominal: item.nominal, sourceMidi: item.ev.midi });
      }
    }
  }

  // ---------- Violin: string tracks first, piano long notes as fallback ----------
  if (gen.violin) {
    const bpm = midi.bpm && midi.bpm > 20 ? midi.bpm : 120;
    const minGap = Math.max(0.30, 0.5 * 60 / bpm);
    const stringCandidates = hasStringTrack
      ? stringSource.filter(e => e.white >= 60 && (e.dur >= 0.25 || (inBuild(e.time) && e.dur >= 0.15)))
      : [];
    const pianoCandidates = pianoSource.filter(e => e.white >= 60 && (e.dur >= 0.35 || (inBuild(e.time) && e.dur >= 0.25)));
    const useString = stringCandidates.length >= 8;
    const candidates = useString ? stringCandidates : pianoCandidates;
    if (mix.violin && !useString && pianoCandidates.length === 0) {
      warnings.push('Violin is on, but no sustained melody notes were found for it.');
    }

    const groups = groupByOnset(candidates);
    let lastKept = -Infinity;
    for (const g of groups) {
      // String tracks already carry the musical line. Only thin the piano-derived fallback.
      if (!useString && g.time - lastKept < minGap) continue;
      const sorted = g.events.slice().sort((a, b) => b.white - a.white || b.dur - a.dur);
      let picked = sorted;
      if (!useString) {
        // From piano: keep the top line plus one lower support note.
        const top = sorted[0];
        const support = sorted.find((e, i) => i > 0 && top.white - e.white >= 3 && e.dur >= 0.45);
        picked = support ? [top, support] : [top];
      } else {
        picked = sorted.slice(0, 4);
      }
      for (const ev of picked) {
        const durMs = clamp(Math.round(ev.dur * 1000), 120, 8000);
        violinNotes.push({
          timeMs: Math.round(g.time * 1000),
          durationMs: durMs,
          nominal: toNominal(ev.t, violinInst).nominal,
          sourceMidi: ev.midi,
        });
      }
      lastKept = g.time;
    }

    // Intro lead: if strings enter late, let long piano notes lead on violin.
    if (hasStringTrack) {
      for (const ev of pianoSource) {
        if (ev.time >= violinEntry - 0.05) continue;
        if (ev.white < 60) continue;
        if (ev.dur < 0.5) continue;
        violinNotes.push({
          timeMs: Math.round(ev.time * 1000),
          durationMs: clamp(Math.round(ev.dur * 1000), 120, 8000),
          nominal: toNominal(ev.t, violinInst).nominal,
          sourceMidi: ev.midi,
        });
      }
    }
  }

  // ---------- Cello: sustained low notes from all tracks ----------
  if (gen.cello) {
    const bpm = midi.bpm && midi.bpm > 20 ? midi.bpm : 120;
    const barSec = (midi.beatsPerBar || 4) * 60 / bpm;
    const celloStart = hasStringTrack
      ? violinEntry
      : Math.min(songEnd * 0.2, 8 * barSec);
    const low = events.filter(e => e.white < 60 && e.dur >= 0.8);
    const nonIntro = low.filter(e => e.time >= celloStart - 0.05);
    const pool = nonIntro.length >= 4 ? nonIntro : low;
    if (mix.cello && pool.length === 0) {
      warnings.push('Cello is on, but no sustained low notes were found for it.');
    }
    const groups = groupByOnset(pool);
    for (const g of groups) {
      const byNominal = new Map<number, Ev>();
      for (const ev of g.events) {
        const nominal = toNominal(ev.t, celloInst).nominal;
        if (nominal < celloInst.low || nominal > celloInst.high) { dropped++; continue; }
        const prev = byNominal.get(nominal);
        if (!prev || ev.dur > prev.dur) byNominal.set(nominal, ev);
      }
      const items = [...byNominal.entries()].map(([nominal, ev]) => ({ ev, nominal }));
      const chord = thinChord(items, 3);
      for (const item of chord) {
        celloNotes.push({
          timeMs: Math.round(g.time * 1000),
          durationMs: clamp(Math.round(item.ev.dur * 1000), 120, 8000),
          nominal: item.nominal,
          sourceMidi: item.ev.midi,
        });
      }
    }
  }

  // Move the notes of a disabled instrument to a selected one.
  let pianoOut = pianoNotes;
  let violinOut = violinNotes;
  let celloOut = celloNotes;
  if (!mix.piano) {
    if (mix.violin) violinOut = mergeNotes(violinOut, pianoNotes, violinInst);
    else celloOut = mergeNotes(celloOut, pianoNotes, celloInst);
    pianoOut = [];
  }
  if (!mix.violin) {
    if (mix.piano) pianoOut = mergeNotes(pianoOut, violinNotes, pianoInst);
    else celloOut = mergeNotes(celloOut, violinNotes, celloInst);
    violinOut = [];
  }
  if (!mix.cello) {
    if (mix.piano) pianoOut = mergeNotes(pianoOut, celloNotes, pianoInst);
    else violinOut = mergeNotes(violinOut, celloNotes, violinInst);
    celloOut = [];
  }

  const tracks: BuiltTrack[] = [];
  if (mix.piano) {
    const notes = dedupe(pianoOut);
    if (notes.length > 0) tracks.push({ role: 'piano', instrument: pianoInst, notes });
    else warnings.push('Piano is on, but no notes could be placed for it.');
  }
  if (mix.violin) {
    const notes = dedupe(violinOut);
    if (notes.length > 0) tracks.push({ role: 'violin', instrument: violinInst, notes });
    else warnings.push('Violin is on, but no notes could be placed for it.');
  }
  if (mix.cello) {
    const notes = dedupe(celloOut);
    if (notes.length > 0) tracks.push({ role: 'cello', instrument: celloInst, notes });
  }

  if (tracks.length === 0) {
    warnings.push('No notes were placed. Try another instrument combination.');
  }

  const placed = tracks.reduce((s, t) => s + t.notes.length, 0);
  const name = midi.fileName.replace(/\.[^.]+$/, '') || 'song';
  const bpmOut = midi.bpm ? Math.round(midi.bpm) : 120;

  return {
    name,
    bpm: bpmOut,
    tracks,
    warnings,
    stats: { sourceNotes: sourceNotes.length, placedNotes: placed, transposed: transposeStart, dropped },
  };
}

export function toSpecySong(result: BuildResult): any {
  return {
    name: result.name,
    type: 'recorded',
    version: 4,
    folderId: null,
    pitch: 'C',
    bpm: result.bpm || 120,
    reverb: false,
    data: { isComposed: false, isComposedVersion: false, appName: 'Sky' },
    tracks: result.tracks.map(t => ({
      instrument: {
        name: t.instrument.name,
        volume: 100,
        pitch: '',
        visible: true,
        icon: 'circle',
        alias: '',
        muted: false,
        solo: false,
        reverbOverride: null,
      },
      notes: t.notes.map(n => [n.nominal, n.timeMs, n.durationMs]),
    })),
    id: null,
  };
}

export function downloadJson(obj: any, fileName: string) {
  const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function sanitizeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._\- ]+/g, '_').trim().slice(0, 80) || 'song';
}
