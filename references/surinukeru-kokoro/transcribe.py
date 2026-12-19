"""Step 1: piano transcription of the MP3 (no external MIDI involved).
Uses Kong et al. high-resolution piano transcription (piano_transcription_inference)
on the CPU. Saves raw note events + raw network outputs for later post-processing.
"""
import json
import time
from pathlib import Path

import numpy as np
import librosa
import torch

from piano_transcription_inference import PianoTranscription, sample_rate

HERE = Path(__file__).resolve().parent
AUDIO = HERE / "audio_16k_mono.wav"
OUT_MIDI = HERE / "transcription_raw.mid"
OUT_JSON = HERE / "transcription_raw.json"
OUT_NPZ = HERE / "transcription_raw_outputs.npz"

CKPT = Path.home() / "piano_transcription_inference_data" / "note_F1=0.9677_pedal_F1=0.9186.pth"


# Torch >= 2.6 defaults weights_only=True, but the official Zenodo checkpoint is in the
# old pre-1.6 pickle format. Allow it for this trusted file only.
_orig_torch_load = torch.load


def _torch_load_compat(*args, **kwargs):
    kwargs.setdefault("weights_only", False)
    return _orig_torch_load(*args, **kwargs)


torch.load = _torch_load_compat


def main():
    t0 = time.time()
    audio, _ = librosa.load(str(AUDIO), sr=sample_rate, mono=True)
    print(f"audio loaded: {len(audio)} samples = {len(audio)/sample_rate:.2f}s ({time.time()-t0:.1f}s)")

    torch.set_num_threads(8)
    transcriptor = PianoTranscription(
        device="cpu",
        checkpoint_path=str(CKPT),
        segment_samples=160000,  # 10 s
    )
    print("model ready", time.time() - t0)

    result = transcriptor.transcribe(audio, str(OUT_MIDI))
    print("transcribed", time.time() - t0)

    events = result["est_note_events"]
    pedal = result["est_pedal_events"]
    print("note events:", len(events), "pedal events:", len(pedal))
    print("keys of note event:", {k: (type(v).__name__, getattr(v, "shape", None)) for k, v in events[0].items()} if events else None)

    # Note events have: onset_time, offset_time, midi_note, velocity
    rows = []
    for e in events:
        rows.append({
            "onset": float(e["onset_time"]),
            "offset": float(e["offset_time"]),
            "midi": int(e["midi_note"]),
            "velocity": int(e["velocity"]),
        })
    rows.sort(key=lambda r: (r["onset"], r["midi"]))
    OUT_JSON.write_text(json.dumps({"notes": rows, "pedal": [
        {"onset": float(e["onset_time"]), "offset": float(e["offset_time"])} for e in pedal
    ]}, indent=1), encoding="utf-8")

    out = result["output_dict"]
    np.savez_compressed(
        OUT_NPZ,
        reg_onset_output=out["reg_onset_output"].astype(np.float32),
        reg_offset_output=out["reg_offset_output"].astype(np.float32),
        frame_output=out["frame_output"].astype(np.float32),
        velocity_output=out["velocity_output"].astype(np.float32),
    )
    print("saved", OUT_JSON, OUT_NPZ, f"({time.time()-t0:.1f}s)")


if __name__ == "__main__":
    main()
