export type InstrumentId = 'Piano' | 'Violin' | 'Cello';

export interface SkyInstrument {
  id: InstrumentId;
  name: string;      // Specy instrument name
  label: string;
  low: number;       // lowest MIDI
  high: number;      // highest MIDI
  nominals: number[];
  color: string;
}

export interface RawNote {
  midi: number;
  time: number;      // seconds
  duration: number;  // seconds
  velocity: number;  // 0-1
  track: number;
  trackName: string;
  program: number | null;
}

export interface ParsedMidi {
  fileName: string;
  bpm: number | null;
  duration: number; // seconds
  notes: RawNote[];
  trackNames: string[];
}

export interface MappedNote {
  timeMs: number;
  durationMs: number;
  nominal: number;
  sourceMidi: number;
}

export interface BuiltTrack {
  instrument: SkyInstrument;
  notes: MappedNote[];
  role: 'piano' | 'violin' | 'cello';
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
  };
}

export interface Presence {
  piano: number;   // 0..100
  violin: number;
  cello: number;
}
