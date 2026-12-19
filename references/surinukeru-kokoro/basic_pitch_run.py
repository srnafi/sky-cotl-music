"""Run Spotify Basic Pitch on a stem and save note list as JSON.
Usage: python basic_pitch_run.py <other|piano|mix> [onset_thr] [frame_thr]
"""
import json
import sys
from pathlib import Path

import numpy as np
from basic_pitch.inference import predict, Model

HERE = Path(__file__).resolve().parent
name = sys.argv[1] if len(sys.argv) > 1 else "other"
onset_thr = float(sys.argv[2]) if len(sys.argv) > 2 else 0.5
frame_thr = float(sys.argv[3]) if len(sys.argv) > 3 else 0.3

if name == "mix":
    audio = HERE / "audio_44k_mono.wav"
else:
    audio = HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo" / f"{name}.wav"

model_path = HERE / ".venv" / "Lib" / "site-packages" / "basic_pitch" / "saved_models" / "icassp_2022" / "nmp"
model = Model(model_path)
model_output, midi_data, note_events = predict(
    audio, model, onset_threshold=onset_thr, frame_threshold=frame_thr,
    minimum_note_length=100.0, minimum_frequency=55.0, maximum_frequency=2200.0,
    melodia_trick=True,
)
notes = [
    {"onset": float(s), "offset": float(e), "midi": int(p), "amplitude": float(a)}
    for s, e, p, a, _ in note_events
]
notes.sort(key=lambda n: (n["onset"], n["midi"]))
out = HERE / f"bp_{name}.json"
out.write_text(json.dumps({"notes": notes}, indent=1), encoding="utf-8")
print(f"{name}: {len(notes)} notes -> {out}")
