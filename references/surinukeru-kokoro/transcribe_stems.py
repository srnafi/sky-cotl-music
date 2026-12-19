"""Transcribe Demucs-separated stems (piano stem, other/orchestra stem) with the
same high-resolution piano transcription model, so the Sky arrangement can use the
real piano part plus the string melody without cross-stem false positives."""
import json
import sys
import time
from pathlib import Path

import numpy as np
import librosa
import torch
import soundfile as sf

from piano_transcription_inference import PianoTranscription, sample_rate

HERE = Path(__file__).resolve().parent
STEMS = HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo"
CKPT = Path.home() / "piano_transcription_inference_data" / "note_F1=0.9677_pedal_F1=0.9186.pth"

_orig_torch_load = torch.load


def _torch_load_compat(*args, **kwargs):
    kwargs.setdefault("weights_only", False)
    return _orig_torch_load(*args, **kwargs)


torch.load = _torch_load_compat


def load_16k(path):
    x, sr = sf.read(str(path), always_2d=True)
    mono = x.mean(axis=1)
    if sr != sample_rate:
        mono = librosa.resample(mono, orig_sr=sr, target_sr=sample_rate)
    return mono.astype(np.float32)


def transcribe(transcriptor, audio, tag):
    t0 = time.time()
    res = transcriptor.transcribe(audio, str(HERE / f"transcription_{tag}.mid"))
    events = res["est_note_events"]
    rows = sorted(({
        "onset": float(e["onset_time"]),
        "offset": float(e["offset_time"]),
        "midi": int(e["midi_note"]),
        "velocity": int(e["velocity"]),
    } for e in events), key=lambda r: (r["onset"], r["midi"]))
    (HERE / f"transcription_{tag}.json").write_text(json.dumps({"notes": rows}, indent=1), encoding="utf-8")
    out = res["output_dict"]
    np.savez_compressed(
        HERE / f"transcription_{tag}_outputs.npz",
        reg_onset_output=out["reg_onset_output"].astype(np.float32),
        reg_offset_output=out["reg_offset_output"].astype(np.float32),
        frame_output=out["frame_output"].astype(np.float32),
        velocity_output=out["velocity_output"].astype(np.float32),
    )
    print(f"[{tag}] {len(rows)} notes ({time.time()-t0:.0f}s)", flush=True)


def main():
    torch.set_num_threads(8)
    transcriptor = PianoTranscription(device="cpu", checkpoint_path=str(CKPT), segment_samples=160000)
    for tag, src in [("piano", "piano.wav"), ("other", "other.wav"), ("piano_other", None)]:
        if src:
            audio = load_16k(STEMS / src)
        else:
            audio = load_16k(STEMS / "piano.wav") + load_16k(STEMS / "other.wav") + 0.5 * load_16k(STEMS / "guitar.wav")
        transcribe(transcriptor, audio, tag)


if __name__ == "__main__":
    main()
