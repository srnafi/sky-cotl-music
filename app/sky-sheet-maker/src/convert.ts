import type { BuildResult, BuiltTrack, InstrumentId, MappedNote, ParsedMidi, RawNote, Presence } from './types';
import { getInstrument, toNominal, snapWhite, isWhite, foldIntoRange, midiName } from './instruments';
import { analyze } from './analyze';

export interface BuildOptions {
  presence: Presence;          // 0-100 per instrument (0 = off)
  transpose: number | 'auto';  // semitones
}

interface Ev {
  src: RawNote;
  time: number;   // sec
  dur: number;    // sec
  midi: number;   // original
  t: number;      // transposed
  white: number;  // transposed snapped to white key
}

function clamp(n: number, a: number, b: number) { return Math.max(a, Math.min(b, n)); }

function chooseTranspose(notes: RawNote[]): number {
  if (notes.length === 0) return 0;
  const pitches = notes.map(n => n.midi).slice().sort((a, b) => a - b);
  const p10 = pitches[Math.floor(pitches.length * 0.1)] ?? pitches[0];
  const p90 = pitches[Math.floor(pitches.length * 0.9)] ?? pitches[pitches.length - 1];
  const center = (p10 + p90) / 2;
  // target center around 72 (C5) so melody sits in C4-C6 and lows can fold to C2-C4
  const base = Math.round((72 - center) / 1);
  const candidates: number[] = [];
  for (let s = -24; s <= 24; s++) candidates.push(s);
  // also try exact octave shifts from base
  for (const o of [-24, -12, 0, 12, 24]) candidates.push(base + o);

  let bestT = 0;
  let bestScore = -Infinity;
  for (const t of candidates) {
    let inMid = 0;
    let inLow = 0;
    let inHigh = 0;
    let black = 0;
    let extreme = 0;
    for (const n of notes) {
      const m = n.midi + t;
      if (m >= 60 && m <= 84) inMid++;
      else if (m >= 36 && m < 60) inLow++;
      else if (m > 84 && m <= 96) inHigh++;
      if (!isWhite(m)) black++;
      if (m < 24 || m > 96) extreme++;
    }
    // Prefer: most notes in C4-C6 (piano/violin home), some in C2-C4 (cello), few black keys, few extreme
    const score = inMid * 3 + inLow * 1.2 + inHigh * 0.5 - black * 0.15 - extreme * 2 - Math.abs(t) * 0.01;
    if (score > bestScore) { bestScore = score; bestT = t; }
  }
  // snap to integer
  return bestT;
}

function makeEvents(notes: RawNote[], transpose: number): Ev[] {
  return notes.map(src => {
    const t = src.midi + transpose;
    const white = snapWhite(Math.round(t));
    return { src, time: src.time, dur: Math.max(0.05, src.duration), midi: src.midi, t, white };
  }).sort((a, b) => a.time - b.time || a.white - b.white);
}

interface TimeGroup {
  time: number;      // sec (bucket start)
  events: Ev[];
}

function groupByTime(events: Ev[], windowSec = 0.06): TimeGroup[] {
  const groups: TimeGroup[] = [];
  for (const ev of events) {
    const g = groups[groups.length - 1];
    if (g && Math.abs(ev.time - g.time) <= windowSec) {
      g.events.push(ev);
    } else {
      groups.push({ time: ev.time, events: [ev] });
    }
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

function thinByPresence<T>(items: T[], presence: number, keepFirstLast = true): T[] {
  if (presence >= 100) return items;
  if (presence <= 0) return [];
  if (items.length <= 2) return items.slice();
  const keepRatio = clamp(presence / 100, 0, 1);
  const out: T[] = [];
  for (let i = 0; i < items.length; i++) {
    const isEdge = keepFirstLast && (i === 0 || i === items.length - 1);
    if (isEdge) { out.push(items[i]); continue; }
    // deterministic thinning: keep evenly by index
    const pos = i / (items.length - 1);
    // keep if the "bucket" for this item falls under ratio
    const q = Math.floor(pos * items.length * keepRatio);
    const qPrev = Math.floor(((i - 1) / (items.length - 1)) * items.length * keepRatio);
    if (q !== qPrev) out.push(items[i]);
  }
  // ensure we don't return empty when presence > 0
  if (out.length === 0 && items.length > 0) out.push(items[Math.floor(items.length / 2)]);
  return out;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = values.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function buildSheet(midi: ParsedMidi, opts: BuildOptions): BuildResult {
  const warnings: string[] = [];
  const sourceNotes = midi.notes;
  const analysis = analyze(midi);

  if (sourceNotes.length === 0) {
    return { name: midi.fileName.replace(/\.[^.]+$/, '') || 'song', bpm: midi.bpm ? Math.round(midi.bpm) : 120, tracks: [], warnings: ['This MIDI has no notes.'], stats: { sourceNotes: 0, placedNotes: 0, transposed: 0, dropped: 0 } };
  }

  const presence: Presence = {
    piano: clamp(Math.round(opts.presence.piano), 0, 100),
    violin: clamp(Math.round(opts.presence.violin), 0, 100),
    cello: clamp(Math.round(opts.presence.cello), 0, 100),
  };

  if (presence.piano === 0 && presence.violin === 0 && presence.cello === 0) {
    return { name: midi.fileName.replace(/\.[^.]+$/, '') || 'song', bpm: midi.bpm ? Math.round(midi.bpm) : 120, tracks: [], warnings: ['All instruments are off. Turn at least one on.'], stats: { sourceNotes: sourceNotes.length, placedNotes: 0, transposed: 0, dropped: 0 } };
  }

  let transpose = 0;
  if (opts.transpose === 'auto') {
    transpose = chooseTranspose(sourceNotes);
    if (transpose !== 0) warnings.push(`Auto-fit moved notes by ${transpose > 0 ? '+' : ''}${transpose} semitones so they fit the Sky range better.`);
  } else {
    transpose = Math.round(opts.transpose);
    if (transpose !== 0) warnings.push(`Notes moved by ${transpose > 0 ? '+' : ''}${transpose} semitones (manual).`);
  }

  const events = makeEvents(sourceNotes, transpose);
  const groups = groupByTime(events, 0.06);

  // Estimate a "typical chord length" for violin holds (until next group, capped)
  const gaps: number[] = [];
  for (let i = 0; i < groups.length - 1; i++) {
    const g = groups[i + 1].time - groups[i].time;
    if (g > 0.05 && g < 4) gaps.push(g);
  }
  const medGap = median(gaps) || 0.5;

  const pianoInst = getInstrument('Piano');
  const violinInst = getInstrument('Violin');
  const celloInst = getInstrument('Cello');

  const pianoNotes: MappedNote[] = [];
  const violinNotes: MappedNote[] = [];
  const celloNotes: MappedNote[] = [];
  let dropped = 0;

  // --- PIANO (taps, always 120ms) ---
  // Style reference (3-track): piano taps the chord tones at each harmonic moment.
  if (presence.piano > 0) {
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi];
      // collect unique nominals in piano range
      const byNominal = new Map<number, Ev>();
      for (const ev of g.events) {
        // map into piano range (C4-C6)
        const folded = foldIntoRange(ev.white, pianoInst.low, pianoInst.high);
        let p = folded.midi;
        if (!pianoInst.nominals.includes(p)) {
          // snap to nearest nominal
          let best = pianoInst.nominals[0], bd = Infinity;
          for (const n of pianoInst.nominals) { const d = Math.abs(n - p); if (d < bd) { bd = d; best = n; } }
          p = best;
        }
        const prev = byNominal.get(p);
        if (!prev || ev.dur > prev.dur) byNominal.set(p, ev);
      }
      let chord = [...byNominal.values()].sort((a, b) => a.white - b.white);
      // presence thinning: keep important tones (lowest, highest, then some middle)
      if (presence.piano < 100 && chord.length > 1) {
        const maxVoices = presence.piano >= 75 ? chord.length : presence.piano >= 45 ? Math.max(2, Math.ceil(chord.length * 0.7)) : Math.max(1, Math.ceil(chord.length * 0.4));
        if (chord.length > maxVoices) {
          // keep outer voices + spread
          const kept: Ev[] = [];
          const step = (chord.length - 1) / Math.max(1, maxVoices - 1);
          const used = new Set<number>();
          for (let k = 0; k < maxVoices; k++) {
            const idx = Math.min(chord.length - 1, Math.round(k * step));
            if (!used.has(idx)) { used.add(idx); kept.push(chord[idx]); }
          }
          chord = kept.sort((a, b) => a.white - b.white);
        }
      }
      for (const ev of chord) {
        const { nominal } = toNominal(ev.t, pianoInst);
        pianoNotes.push({ timeMs: Math.round(g.time * 1000), durationMs: 120, nominal, sourceMidi: ev.midi });
      }
    }
  }

  // --- VIOLIN (sustained holds) ---
  // Style reference (3-track): violin holds the same chord tones as the harmony, sustained until next chord.
  // At lower presence it becomes a simpler/single line.
  if (presence.violin > 0) {
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi];
      const nextT = gi < groups.length - 1 ? groups[gi + 1].time : (g.time + Math.max(medGap, 1));
      // natural hold = until next event, with a small gap so notes don't smear
      const holdSec = clamp(nextT - g.time - 0.04, 0.18, 8.0);

      const byNominal = new Map<number, Ev>();
      for (const ev of g.events) {
        const { nominal } = toNominal(ev.t, violinInst);
        const prev = byNominal.get(nominal);
        if (!prev || ev.dur > prev.dur) byNominal.set(nominal, ev);
      }
      let chord = [...byNominal.values()].sort((a, b) => b.white - a.white || b.dur - a.dur); // high to low

      if (presence.violin <= 30) {
        // single melody line: highest note only
        chord = chord.length ? [chord[0]] : [];
      } else if (presence.violin <= 60) {
        // 1-2 voices
        const maxVoices = chord.length > 2 ? 2 : chord.length;
        // keep highest and a supporting tone
        const kept = [chord[0]];
        if (maxVoices > 1 && chord.length > 1) {
          // pick a harmony note (prefer one >=3 semitones below top)
          const top = chord[0];
          const support = chord.find((c, idx) => idx > 0 && (top.white - c.white) >= 3 && c.dur >= 0.25) || chord[chord.length - 1];
          if (support && support !== top) kept.push(support);
        }
        chord = kept;
      } else if (presence.violin < 85) {
        // moderate: up to 3 voices
        const maxVoices = Math.min(3, chord.length);
        if (chord.length > maxVoices) {
          const kept: Ev[] = [];
          const step = (chord.length - 1) / Math.max(1, maxVoices - 1);
          const used = new Set<number>();
          for (let k = 0; k < maxVoices; k++) {
            const idx = Math.min(chord.length - 1, Math.round(k * step));
            if (!used.has(idx)) { used.add(idx); kept.push(chord[idx]); }
          }
          chord = kept;
        }
      }
      // presence >= 85: full chord pads (like 3-track reference)

      // thin by density for very low presence
      if (presence.violin < 20) {
        // keep only some events
        // (handled by skipping some groups)
      }

      for (const ev of chord) {
        const { nominal } = toNominal(ev.t, violinInst);
        // use actual note duration when it's meaningful, but at least holdSec, capped
        const durSec = clamp(Math.max(holdSec, ev.dur), 0.18, 8.0);
        violinNotes.push({ timeMs: Math.round(g.time * 1000), durationMs: Math.round(durSec * 1000), nominal, sourceMidi: ev.midi });
      }
    }

    // extra thinning for very low presence: drop some events
    if (presence.violin > 0 && presence.violin < 25) {
      const thinned: MappedNote[] = [];
      const kept = thinByPresence(violinNotes, clamp(presence.violin * 3, 20, 100));
      thinned.push(...kept);
      violinNotes.length = 0; violinNotes.push(...thinned);
    }
  }

  // --- CELLO (sustained low notes only) ---
  // Style reference: only sustained low notes, real holds, sparse. No muddy intro clutter.
  if (presence.cello > 0) {
    // collect low-register source events
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi];
      for (const ev of g.events) {
        // cello candidates are notes that are naturally low (below C4) OR fold into cello range
        const natural = ev.white;
        const isLow = natural < 60;
        if (!isLow) continue;

        // only sustained notes (reference: >= 1123ms, we allow >= 700ms; more presence = more lenient)
        const minDur = presence.cello >= 70 ? 0.7 : presence.cello >= 35 ? 0.9 : 1.2;
        if (ev.dur < minDur) continue;

        // skip very early muddy intro hits (reference starts cello at 25263ms, but that's song-specific;
        // we just avoid very short early clutter by the duration filter above)

        const { nominal } = toNominal(ev.t, celloInst);
        // make sure it actually lands in cello range
        if (nominal < celloInst.low || nominal > celloInst.high) { dropped++; continue; }
        celloNotes.push({ timeMs: Math.round(g.time * 1000), durationMs: Math.round(clamp(ev.dur, 0.5, 8.0) * 1000), nominal, sourceMidi: ev.midi });
      }
    }

    // thin cello by presence (keep longest/lowest)
    if (presence.cello < 80 && celloNotes.length > 0) {
      const sorted = celloNotes.slice().sort((a, b) => b.durationMs - a.durationMs || a.nominal - b.nominal);
      const keepCount = clamp(Math.round(sorted.length * (presence.cello / 100)), 1, sorted.length);
      const kept = new Set(sorted.slice(0, keepCount).map(n => `${n.timeMs}|${n.nominal}|${n.durationMs}`));
      const filtered = celloNotes.filter(n => kept.has(`${n.timeMs}|${n.nominal}|${n.durationMs}`));
      celloNotes.length = 0; celloNotes.push(...filtered);
    }
  }

  const tracks: BuiltTrack[] = [];
  if (presence.piano > 0) {
    const notes = dedupe(pianoNotes);
    if (notes.length > 0) tracks.push({ role: 'piano', instrument: pianoInst, notes });
    else warnings.push('Piano is on, but no notes could be placed for it.');
  }
  if (presence.violin > 0) {
    const notes = dedupe(violinNotes);
    if (notes.length > 0) tracks.push({ role: 'violin', instrument: violinInst, notes });
    else warnings.push('Violin is on, but no notes could be placed for it.');
  }
  if (presence.cello > 0) {
    const notes = dedupe(celloNotes);
    if (notes.length > 0) tracks.push({ role: 'cello', instrument: celloInst, notes });
    else if (analysis.lowCount === 0) warnings.push('Cello is on, but this song has no low notes for cello.');
    else warnings.push('Cello is on, but no sustained low notes were found for it.');
  }

  if (tracks.length === 0 && (presence.piano + presence.violin + presence.cello > 0)) {
    warnings.push('No notes were placed. Try turning Auto fit on or raising presence.');
  }

  // If the MIDI is very "melody-only" (monophonic) and piano is on, it still works (taps).
  // Add a small note if everything ended up empty for a weird reason.
  const placed = tracks.reduce((s, t) => s + t.notes.length, 0);
  const name = midi.fileName.replace(/\.[^.]+$/, '') || 'song';

  return {
    name,
    bpm: midi.bpm ? Math.round(midi.bpm) : 120,
    tracks,
    warnings,
    stats: { sourceNotes: sourceNotes.length, placedNotes: placed, transposed: transpose, dropped },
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
