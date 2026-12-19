import type { BuildResult, BuiltTrack, InstrumentId, MappedNote, ParsedMidi, RawNote, SkyInstrument } from './types';
import { getInstrument, toNominal, clampToWhite, isBlack, midiName } from './instruments';
import { analyze } from './analyze';

export interface BuildOptions {
  mode: 'auto' | 'single' | 'custom';
  instruments: InstrumentId[];      // used for auto/custom (ordered)
  singleInstrument: InstrumentId;   // used for single
  melodyOnly: boolean;              // single mode
  autoFit: boolean;
  transposeSemis?: number | 'auto'; // manual transpose override
  holds: boolean;
  pianoTaps: boolean;
  melodyLineOnly?: boolean;         // lead/violin takes one melody line (no chord stacking)
  preferCello?: boolean;            // prefer cello over contrabass when range fits
  violinPresence?: 'normal' | 'more' | 'max'; // how much melody/texture violin gets
  celloPresence?: 'normal' | 'more'; // how much low-end goes to cello
  preset?: string;
}

interface NoteWork {
  src: RawNote;
  time: number;
  dur: number;
  midi: number;      // original
  tMidi: number;     // transposed
  white: number;     // transposed+snapped to white
}

function chooseTranspose(notes: RawNote[], instruments: SkyInstrument[], autoFit: boolean): number {
  if (!autoFit || notes.length === 0) return 0;
  // score a transpose by how many notes fall into ANY of the selected instrument ranges (with octave fold allowed)
  // but simpler: prefer keeping notes in C4-C6 band when possible; use octave shifts.
  const pitches = notes.map(n => n.midi).slice().sort((a,b)=>a-b);
  const p10 = pitches[Math.floor(pitches.length*0.1)];
  const p90 = pitches[Math.floor(pitches.length*0.9)];
  const center = (p10 + p90) / 2;
  const candidates = [0, 12, -12, 24, -24, 5, -7, -5, 7, 3, -3, 2, -2];
  // also try centering
  const centerShift = Math.round((72 - center) / 1); // semitone
  // snap to nearest that preserves whiteness reasonably - but we snap black keys anyway
  // prefer shifts that land on white-key-friendly positions: 0,-1,-2,-3,-4,-5, +...
  for (let s = -12; s <= 12; s++) candidates.push(s);

  let bestT = 0;
  let bestScore = -Infinity;
  const lows = instruments.map(i => i.low);
  const highs = instruments.map(i => i.high);
  const minLow = Math.min(...lows);
  const maxHigh = Math.max(...highs);

  for (const t of candidates) {
    let inAny = 0;
    let inMid = 0;
    let black = 0;
    let extremeLift = 0;
    for (const n of notes) {
      const m = n.midi + t;
      if (m >= minLow && m <= maxHigh) inAny++;
      if (m >= 60 && m <= 84) inMid++;
      if (isBlack(m)) black++;
      if (m < minLow - 12 || m > maxHigh + 12) extremeLift++;
    }
    // prefer: more in mid range, more in any range, fewer black keys, fewer extreme lifts
    const score = inMid * 2 + inAny * 1.5 - black * 0.2 - extremeLift * 1.0 - Math.abs(t) * 0.01;
    if (score > bestScore) { bestScore = score; bestT = t; }
  }
  return bestT;
}

function makeWork(notes: RawNote[], transpose: number): NoteWork[] {
  return notes.map(src => {
    const tMidi = src.midi + transpose;
    const white = clampToWhite(tMidi);
    return { src, time: src.time, dur: Math.max(0.05, src.duration), midi: src.midi, tMidi, white };
  });
}

function bucketByTime<T extends { time: number }>(items: T[], windowSec: number): T[][] {
  const sorted = items.slice().sort((a,b)=>a.time-b.time);
  const groups: T[][] = [];
  for (const it of sorted) {
    const g = groups[groups.length-1];
    if (g && Math.abs(it.time - g[0].time) <= windowSec) g.push(it);
    else groups.push([it]);
  }
  return groups;
}

function melodyOnly(notes: NoteWork[]): NoteWork[] {
  // keep highest pitch per 70ms window
  const groups = bucketByTime(notes, 0.07);
  return groups.map(g => g.slice().sort((a,b)=>b.white-a.white || b.dur-a.dur)[0]);
}

function dedupe(mapped: MappedNote[], hold: boolean): MappedNote[] {
  const best = new Map<string, MappedNote>();
  for (const n of mapped) {
    const k = `${n.timeMs}|${n.nominal}`;
    const prev = best.get(k);
    if (!prev) { best.set(k, { ...n }); continue; }
    // keep longer duration / same
    if (n.durationMs > prev.durationMs) prev.durationMs = n.durationMs;
  }
  const out = [...best.values()].sort((a,b)=>a.timeMs-b.timeMs || a.nominal-b.nominal);
  // ensure min duration
  for (const n of out) { if (n.durationMs < 40) n.durationMs = 40; if (!hold) n.durationMs = Math.max(n.durationMs, 80); }
  return out;
}

function mapNote(n: NoteWork, inst: SkyInstrument, hold: boolean, tapMs: number): { mapped: MappedNote; lifted: boolean; snapped: boolean } {
  const { nominal, snapped, lifted } = toNominal(n.tMidi, inst);
  const timeMs = Math.round(n.time * 1000);
  const durationMs = hold ? Math.max(60, Math.round(n.dur * 1000)) : tapMs;
  return { mapped: { timeMs, durationMs, nominal, sourceMidi: n.midi, sourceTrack: n.src.track }, lifted, snapped };
}

function mkTrack(instrument: SkyInstrument, notes: MappedNote[], role: BuiltTrack['role']): BuiltTrack {
  return { instrument, notes, role };
}

function isSustain(inst: SkyInstrument): boolean {
  return inst.supportsHold;
}

export function buildSheet(midi: ParsedMidi, opts: BuildOptions): BuildResult {
  const warnings: string[] = [];
  const sourceNotes = midi.notes;
  const analysis = analyze(midi);

  if (sourceNotes.length === 0) {
    return {
      name: midi.fileName.replace(/\.[^.]+$/, ''),
      bpm: midi.bpm ?? 120,
      tracks: [],
      warnings: ['This MIDI has no notes.'],
      stats: { totalSourceNotes: 0, placedNotes: 0, liftedNotes: 0, snappedNotes: 0, droppedNotes: 0 },
    };
  }

  // resolve instruments
  let selected: SkyInstrument[] = [];
  if (opts.mode === 'single') {
    selected = [getInstrument(opts.singleInstrument)];
  } else {
    const ids = (opts.instruments.length ? opts.instruments : ['Piano','Violin','Cello'] as InstrumentId[]).slice(0, 4);
    selected = ids.map(getInstrument);
  }
  if (selected.length === 0) selected = [getInstrument('Piano')];

  let transpose = 0;
  if (typeof opts.transposeSemis === 'number') {
    transpose = opts.transposeSemis;
    if (transpose !== 0) warnings.push(`Transposed notes by ${transpose > 0 ? '+' : ''}${transpose} semitones (manual).`);
  } else {
    transpose = chooseTranspose(sourceNotes, selected, opts.autoFit);
    if (transpose !== 0) warnings.push(`Auto-fit shifted notes by ${transpose > 0 ? '+' : ''}${transpose} semitones so they fit better.`);
  }

  let work = makeWork(sourceNotes, transpose);
  if (opts.mode === 'single' && opts.melodyOnly) {
    const before = work.length;
    work = melodyOnly(work);
    warnings.push(`Melody-only kept ${work.length} of ${before} notes (highest line).`);
  }

  let liftedNotes = 0;
  let snappedNotes = 0;
  let placedNotes = 0;
  const droppedNotes = 0; // we fold instead of dropping

  const tracks: BuiltTrack[] = [];

  if (opts.mode === 'single' || selected.length === 1) {
    const inst = selected[0];
    const hold = opts.holds && isSustain(inst) && !(opts.pianoTaps && inst.id === 'Piano');
    const tapMs = 120;
    const mapped: MappedNote[] = [];
    for (const n of work) {
      const r = mapNote(n, inst, hold, tapMs);
      if (r.lifted) liftedNotes++;
      if (r.snapped) snappedNotes++;
      mapped.push(r.mapped);
    }
    const final = dedupe(mapped, hold);
    placedNotes += final.length;
    tracks.push(mkTrack(inst, final, 'single'));
  } else {
    // multi-instrument split
    // Only true low-register instruments (C2-C3 bottom: Cello, Contrabass, Horn) act as the bass bed.
    // Mid-range plucked instruments like Guitar/Harp (bottom C3) stay in the accompaniment slot instead of
    // being mistaken for a bass and silently dropping out on songs that never go below C4.
    const lowPool = selected.filter(i => i.low <= 40).sort((a, b) => a.low - b.low);
    const celloInst = lowPool.find(i => i.id === 'Cello') ?? null;
    const bass = (opts.preferCello !== false)
      ? (celloInst ?? lowPool[0] ?? null)        // cello by default (warmer, less muddy than contrabass)
      : (lowPool[0] ?? null);
    const nonBass = selected.filter(i => i.id !== bass?.id);
    const melodyInst =
      nonBass.find(i => ['Violin', 'Flute', 'Trumpet', 'Ocarina', 'Panflute', 'Horn'].includes(i.id) && i.low >= 60)
      ?? nonBass.find(i => i.supportsHold && i.low >= 60)
      ?? nonBass.find(i => i.low >= 60)
      ?? nonBass[0]
      ?? selected[0];
    const accomp = nonBass.find(i => i.id !== melodyInst.id) ?? null;

    const melodyNotes: MappedNote[] = [];
    const bassNotes: MappedNote[] = [];
    const accompNotes: MappedNote[] = [];

    const melodyHold = opts.holds && isSustain(melodyInst) && !(opts.pianoTaps && melodyInst.id === 'Piano');
    const accompHold = accomp ? (opts.holds && isSustain(accomp) && !(opts.pianoTaps && accomp.id === 'Piano')) : false;
    // Piano stays taps-only even when it lands in the melody slot (e.g. custom Piano + Guitar).
    const melodyCanHold = isSustain(melodyInst) && !(opts.pianoTaps && melodyInst.id === 'Piano');
    const bassHold = bass ? (opts.holds && isSustain(bass)) : true; // bass bed keeps hold
    const melodyLineOnly = opts.melodyLineOnly !== false; // default ON: one singing line, no chord stacks

    for (const n of work) {
      const natural = n.white; // transposed snapped to white
      const isLow = natural < 60;
      const isIntro = n.time < 20;
      const celloMore = (opts.celloPresence ?? 'normal') === 'more';
      const isSustained = celloMore ? (n.dur >= 0.55 && !isIntro) : (n.dur >= 0.9 && !isIntro);
      const isVerySustained = n.dur >= 0.45;

      if (isLow && bass) {
        const lowDur = n.dur;
        const takeBass = (lowDur >= 0.9 && !isIntro) || (celloMore && lowDur >= 0.45 && !isIntro);
        if (takeBass) {
          // sustained low -> real bass bed (more-cello also catches medium-low notes)
          const r = mapNote(n, bass, bassHold, 120);
          if (r.lifted) liftedNotes++; if (r.snapped) snappedNotes++;
          bassNotes.push(r.mapped);
          // in 'more cello', also keep a light tap on the piano for rhythm when it's not super long
          if (celloMore && lowDur < 1.2) {
            const target = accomp ?? melodyInst;
            let pp = n.white; while (pp < 60) pp += 12; while (pp > 72) pp -= 12;
            if (isBlack(pp)) { if (pp - 1 >= 60) pp -= 1; else pp += 1; }
            accompNotes.push({ timeMs: Math.round(n.time*1000), durationMs: 120, nominal: pp, sourceMidi: n.midi, sourceTrack: n.src.track });
          }
          continue;
        } else {
          // fast low (or intro low) -> keep rhythmic on accomp/melody as tap in C4-C5 band
          const target = accomp ?? melodyInst;
          let pp = n.white;
          while (pp < 60) pp += 12;
          while (pp > 72) pp -= 12;
          if (isBlack(pp)) { if (pp - 1 >= 60) pp -= 1; else pp += 1; }
          const tapMapped: MappedNote = {
            timeMs: Math.round(n.time * 1000),
            durationMs: 120,
            nominal: pp,
            sourceMidi: n.midi,
            sourceTrack: n.src.track,
          };
          if (n.white !== n.tMidi) snappedNotes++;

          if (isIntro && isSustained && melodyCanHold) {
            // intro sustained low: lead on melody (hold) + light tap
            melodyNotes.push({ ...tapMapped, durationMs: Math.max(120, Math.round(n.dur * 1000)) });
            accompNotes.push(tapMapped); // will be merged into the melody track below when there is no separate accompaniment
          } else {
            // fast low / intro low on a taps-only lead -> tap on target
            accompNotes.push(tapMapped);
          }
          continue;
        }
      }

      // mid/high note
      const mainTarget = accomp ?? melodyInst;
      const mainIsPianoTap = mainTarget.id === 'Piano' && opts.pianoTaps;
      const mainHold = (mainTarget.id === melodyInst.id) ? melodyHold : accompHold;
      const rMain = mapNote(n, mainTarget, mainHold && !mainIsPianoTap, 120);
      if (rMain.lifted) liftedNotes++; if (rMain.snapped) snappedNotes++;
      if (mainIsPianoTap || !mainHold) rMain.mapped.durationMs = 120;
      // if target is the melody sustain instrument and note is sustained, keep hold
      if (mainTarget.id === melodyInst.id && melodyHold && isVerySustained) {
        rMain.mapped.durationMs = Math.max(rMain.mapped.durationMs, Math.round(n.dur * 1000));
      }
      // if target is piano (tap mode) but note is sustained and melody is different sustain instrument,
    // give melody the hold and keep piano as tap
    if (mainTarget.id !== melodyInst.id) {
      accompNotes.push(rMain.mapped);
      const presence = opts.violinPresence ?? 'more';
      // 'more'/'max' = let the violin carry sustained mid/high notes too (the "more violin" experiment)
      const takeAsMelody = isVerySustained || (presence !== 'normal' && n.dur >= 0.28) || (presence === 'max' && n.dur >= 0.18);
      if (melodyCanHold && opts.holds && takeAsMelody) {
        const rMel = mapNote(n, melodyInst, true, 120);
        melodyNotes.push(rMel.mapped);
      }
    } else {
      // main target IS melody instrument
      melodyNotes.push(rMain.mapped);
    }
  }

    // --- melody-line cleanup (prevents the "harsh chord wall" violin) ---
    // Keep the violin/lead as a SINGLE singing line: highest note per time slice,
    // with a minimum gap so it doesn't chatter. This mirrors the hand-arranged "good" version.
    const simplifyMelody = (notes: MappedNote[], maxSimul: number, minGapMs: number): MappedNote[] => {
      if (notes.length === 0) return notes;
      const byT = new Map<number, MappedNote[]>();
      for (const n of notes) { const k = n.timeMs; const a = byT.get(k); if (a) a.push(n); else byT.set(k, [n]); }
      const times = [...byT.keys()].sort((a,b)=>a-b);
      const out: MappedNote[] = [];
      let lastKept = -99999;
      for (const t of times) {
        const group = byT.get(t)!.slice().sort((a,b)=>b.nominal-a.nominal || b.durationMs-a.durationMs);
        if (t - lastKept < minGapMs) continue; // too close to previous lead note -> skip (keeps it lyrical)
        const take = group.slice(0, Math.max(1, maxSimul));
        for (const n of take) out.push(n);
        lastKept = t;
      }
      return out;
    };

    let finalMelody = melodyNotes;
    if (melodyLineOnly && melodyCanHold && melodyInst.id !== 'Piano') {
      const presence = opts.violinPresence ?? 'more';
      // normal = strict single line; more = single line but allow an occasional 2nd voice on long notes; max = a bit denser
      const maxSimul = presence === 'max' ? 2 : 1;
      const minGap = presence === 'max' ? 120 : 180; // ms between lead attacks
      finalMelody = simplifyMelody(melodyNotes, maxSimul, minGap);
      // In 'more' mode, also bring back a soft supporting note when it's a long held moment and forms a 2-note harmony
      if (presence === 'more') {
        const byT = new Map<number, MappedNote[]>();
        for (const n of melodyNotes) { const a = byT.get(n.timeMs); if (a) a.push(n); else byT.set(n.timeMs, [n]); }
        const kept = new Set(finalMelody.map(n => `${n.timeMs}|${n.nominal}`));
        for (const [t, group] of byT) {
          const sorted = group.slice().sort((a,b)=>b.nominal-a.nominal);
          if (sorted.length >= 2) {
            const top = sorted[0];
            const second = sorted[1];
            // allow a 2nd voice only if both are sustained and spaced like a harmony (3rd+ apart)
            if (kept.has(`${t}|${top.nominal}`) && !kept.has(`${t}|${second.nominal}`)) {
              if (top.durationMs >= 600 && second.durationMs >= 600 && (top.nominal - second.nominal) >= 3) {
                finalMelody.push(second);
              }
            }
          }
        }
        finalMelody.sort((a,b)=>a.timeMs-b.timeMs || a.nominal-b.nominal);
      }
      // 'max' = keep it denser (closer to the "more violin" experiment): allow up to 2 voices and keep more of them
      if (presence === 'max') {
        // add back some sustained texture notes (top 2 already kept) — also allow a 3rd when it's clearly a chord tone held long
        const byT = new Map<number, MappedNote[]>();
        for (const n of melodyNotes) { const a = byT.get(n.timeMs); if (a) a.push(n); else byT.set(n.timeMs, [n]); }
        const kept = new Set(finalMelody.map(n => `${n.timeMs}|${n.nominal}`));
        for (const [t, group] of byT) {
          const sorted = group.slice().sort((a,b)=>b.nominal-a.nominal);
          for (let i = 1; i < Math.min(sorted.length, 3); i++) {
            const cand = sorted[i];
            if (!kept.has(`${t}|${cand.nominal}`) && cand.durationMs >= 450) finalMelody.push(cand);
          }
        }
        finalMelody.sort((a,b)=>a.timeMs-b.timeMs || a.nominal-b.nominal);
      }
    }

    const used = new Set<string>();
    const push = (inst: SkyInstrument | null, notes: MappedNote[], role: BuiltTrack['role'], hold: boolean) => {
      if (!inst || notes.length === 0) return;
      const final = dedupe(notes, hold);
      if (final.length === 0) return;
      // merge into existing track of same instrument if any
      const existing = tracks.find(t => t.instrument.id === inst.id);
      if (existing) {
        existing.notes = dedupe([...existing.notes, ...final], hold);
        return;
      }
      tracks.push(mkTrack(inst, final, role));
      used.add(inst.id);
    };

    // order: accompaniment/piano, melody/lead, bass
    const accompIsTap = !accompHold;
    if (accomp) push(accomp, accompNotes, 'accompaniment', accompHold);
    else {
      // no separate accomp: fold accompNotes into melody (but keep melody simplified)
      finalMelody = finalMelody.concat(accompNotes);
    }
    push(melodyInst, finalMelody, 'melody', melodyHold);
    push(bass, bassNotes, 'bass', bassHold);

    // fallback
    if (tracks.length === 0) {
      const inst = selected[0];
      const hold = opts.holds && isSustain(inst) && !(opts.pianoTaps && inst.id === 'Piano');
      const mapped: MappedNote[] = [];
      for (const n of work) { const r = mapNote(n, inst, hold, 120); mapped.push(r.mapped); }
      tracks.push(mkTrack(inst, dedupe(mapped, hold), 'single'));
    }

    placedNotes = tracks.reduce((s, t) => s + t.notes.length, 0);
  }

  // dedupe lifted/snapped counts are approximate (we counted per mapping). keep simple.
  const totalSource = sourceNotes.length;
  if (analysis.suggestedTranspose !== 0 && transpose === 0 && opts.autoFit) {
    // ignore
  }

  const name = midi.fileName.replace(/\.[^.]+$/, '') || 'song';
  return {
    name,
    bpm: midi.bpm ? Math.round(midi.bpm) : 120,
    tracks,
    warnings,
    stats: { totalSourceNotes: totalSource, placedNotes, liftedNotes, snappedNotes, droppedNotes },
  };
}

export function toSpecySong(result: BuildResult): any {
  const tracks = result.tracks.map(t => ({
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
  }));

  return {
    name: `${result.name} (Sky sheet)`,
    type: 'recorded',
    version: 4,
    folderId: null,
    pitch: 'C',
    bpm: result.bpm || 120,
    reverb: false,
    data: { isComposed: false, isComposedVersion: false, appName: 'Sky' },
    tracks,
    id: null,
  };
}

export function toSpecySingleTrack(result: BuildResult, track: BuiltTrack): any {
  return {
    name: `${result.name} - ${track.instrument.label}`,
    type: 'recorded',
    version: 4,
    folderId: null,
    pitch: 'C',
    bpm: result.bpm || 120,
    reverb: false,
    data: { isComposed: false, isComposedVersion: false, appName: 'Sky' },
    tracks: [{
      instrument: {
        name: track.instrument.name,
        volume: 100, pitch: '', visible: true, icon: 'circle', alias: '', muted: false, solo: false, reverbOverride: null,
      },
      notes: track.notes.map(n => [n.nominal, n.timeMs, n.durationMs]),
    }],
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
