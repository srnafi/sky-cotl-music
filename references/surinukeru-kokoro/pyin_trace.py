"""Trace a monophonic melody line with pyin on a high-passed stem.

Usage: python pyin_trace.py <stem|mix> <t0> <t1> [hpf_hz] [fmin_note] [fmax_note]
Prints a compact weighted-mean MIDI pitch sequence (0.25 s steps) and raw note runs.
"""
import sys
from pathlib import Path

import numpy as np
import librosa
import soundfile as sf
from scipy.signal import butter, sosfiltfilt, resample_poly

HERE = Path(__file__).resolve().parent
NAMES = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return NAMES[int(round(m)) % 12] + str(int(round(m)) // 12 - 1)


stem = sys.argv[1]
t0, t1 = float(sys.argv[2]), float(sys.argv[3])
hpf = float(sys.argv[4]) if len(sys.argv) > 4 else 240.0
fmin = float(sys.argv[5]) if len(sys.argv) > 5 else 60.0
fmax = float(sys.argv[6]) if len(sys.argv) > 6 else 88.0

if stem == "mix":
    mono, sr = sf.read(str(HERE / "audio_16k_mono.wav"), always_2d=False)
    mono = mono.astype(np.float32)
else:
    path = HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo" / f"{stem}.wav"
    x, sr = sf.read(str(path), always_2d=True)
    mono = x.mean(axis=1)
    mono = resample_poly(mono, 16000, sr).astype(np.float32)
    sr = 16000

a = int(max(0, (t0 - 0.5)) * sr)
b = int(min(len(mono), (t1 + 0.5) * sr))
seg = mono[a:b].astype(np.float64)
if hpf > 0:
    sos = butter(6, hpf, btype="highpass", fs=sr, output="sos")
    seg = sosfiltfilt(sos, seg)
seg = seg.astype(np.float32)

hop = 160
f0, vflag, vprob = librosa.pyin(
    seg, fmin=librosa.midi_to_hz(fmin), fmax=librosa.midi_to_hz(fmax),
    sr=sr, frame_length=2048, hop_length=hop, fill_na=np.nan,
)
tt = np.arange(len(f0)) * hop / sr + a / sr
midi = librosa.hz_to_midi(f0)

# restrict to window
m = (tt >= t0) & (tt < t1)
tt, midi, vprob = tt[m], midi[m], vprob[m]

# print 0.25s summary: median rounded midi where voiced prob > 0.3
step = 0.25
t = t0
out = []
while t < t1 - 1e-6:
    mm = (tt >= t) & (tt < t + step) & ~np.isnan(midi) & (vprob > 0.25)
    if mm.sum() >= 2:
        vals = midi[mm]
        # mode
        r = np.round(vals).astype(int)
        u, c = np.unique(r, return_counts=True)
        best = u[np.argmax(c)]
        out.append(f"{t:6.2f}:{nm(best)}({c.max()}/{len(r)})")
    else:
        out.append(f"{t:6.2f}:  --")
    t += step
for i in range(0, len(out), 4):
    print("  ".join(out[i:i + 4]))
