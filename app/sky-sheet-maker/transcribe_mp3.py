#!/usr/bin/env python3
\"\"\"Transcribe an MP3/WAV to a MIDI file (so you can load it into Sky Sheet Maker).

This uses Spotify's basic-pitch note transcription. It works best on clean,
solo-instrument audio (piano, a single melody). Busy/full mixes come out messy
and usually need hand cleanup — which is why a hand-made sheet sounds better.

Install once (Python 3.10+ recommended):
  pip install basic-pitch

Usage:
  python transcribe_mp3.py "path/to/song.mp3"
  python transcribe_mp3.py "path/to/song.mp3" "output.mid"

It writes a .mid next to the audio file if you don't give an output name.
\"\"\"
import sys, pathlib

def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    inp = pathlib.Path(sys.argv[1]).expanduser().resolve()
    if not inp.exists():
        print(f"File not found: {inp}")
        sys.exit(1)
    out = pathlib.Path(sys.argv[2]).expanduser().resolve() if len(sys.argv) >= 3 else inp.with_suffix('.mid')

    try:
        from basic_pitch.inference import predict_and_save, predict
    except Exception as e:
        print("basic-pitch is not installed (or failed to import).")
        print("Install it with:  pip install basic-pitch")
        print(f"Detail: {e}")
        sys.exit(1)

    print(f"Transcribing: {inp}")
    print("This can take a minute...")
    try:
        model_output, midi_data, note_events = predict(str(inp))
        midi_data.write(str(out))
    except Exception:
        out_dir = out.parent
        out_dir.mkdir(parents=True, exist_ok=True)
        predict_and_save([str(inp)], str(out_dir), True, False, False, False)
        candidate = out_dir / (inp.stem + '_basic_pitch.mid')
        if candidate.exists() and candidate != out:
            candidate.replace(out)

    print(f"Wrote MIDI: {out}")
    print("Now drop that .mid into Sky Sheet Maker.")

if __name__ == '__main__':
    main()
