export type InstrumentId = 'Piano' | 'Violin' | 'Cello';

export interface SkyInstrument {
  id: InstrumentId;
  name: string;
  label: string;
  base: number;       // lowest MIDI (C2=36, C4=60)
  low: number;
  high: number;
  nominals: number[]; // 15 white keys
  color: string;
}

export type TrackRole = 'piano' | 'strings' | 'bass' | 'percussion' | 'other';

export interface RawNote {
  midi: number;
  time: number;     // seconds
  duration: number; // seconds
  velocity: number; // 0-1
  track: number;
  trackName: string;
  program: number | null;
  channel: number | null;
  isPercussion: boolean;
}

export interface TrackInfo {
  index: number;
  name: string;
  program: number | null;
  channel: number | null;
  noteCount: number;
  minMidi: number;
  maxMidi: number;
  medianMidi: number;
  medianDuration: number;
  maxPolyphony: number;
  role: TrackRole;
}

export interface ParsedMidi {
  fileName: string;
  bpm: number | null;
  beatsPerBar: number;
  duration: number; // seconds
  notes: RawNote[];
  trackNames: string[];
  tracks: TrackInfo[];
}

export interface MappedNote {
  timeMs: number;
  durationMs: number;
  nominal: number;
  sourceMidi: number;
}

export type Role = 'piano' | 'violin' | 'cello';

export interface BuiltTrack {
  role: Role;
  instrument: SkyInstrument;
  notes: MappedNote[];
}

export interface BuildResult {
  name: string;
  bpm: number;
  tracks: BuiltTrack[];
  warnings: string[];
  stats: {
    sourceNotes: number;
    placedNotes: number;
    transposed: number;
    dropped: number;
  };
}

export interface MixSelection {
  piano: boolean;
  violin: boolean;
  cello: boolean;
}

export interface FitInfo {
  id: InstrumentId;
  label: string;
  color: string;
  inRange: number;      // notes naturally fitting
  nearRange: number;    // within 2 semitones after fold
  outOfRange: number;
  total: number;
  fitPercent: number;   // 0-100
  reason: string;
}
