"""View CQT peaks separately in low (bass/accompaniment) and high (melody) bands.

Usage: python cqt_bands.py <stem|mix> <t0> <t1> <step> [low|high|both] [topN]
"""
import sys
from pathlib import Path

import numpy as np
import librosa
import soundfile as sf
from scipy.signal import resample_poly

HERE = Path(__file__).resolve().parent
NAMES = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return NAMES[m % 12] + str(m // 12 - 1)


stem = sys.argv[1]
t0, t1 = float(sys.argv[2]), float(sys.argv[3])
step = float(sys.argv[4])
which = sys.argv[5] if len(sys.argv) > 5 else "both"
top = int(sys.argv[6]) if len(sys.argv) > 6 else 6

if stem == "mix":
    mono, sr = sf.read(str(HERE / "audio_16k_mono.wav"), always_2d=False)
    mono = mono.astype(np.float32)
else:
    path = HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo" / f"{stem}.wav"
    x, sr = sf.read(str(path), always_2d=True)
    mono = x.mean(axis=1)
    mono = resample_poly(mono, 16000, sr).astype(np.float32)
    sr = 16000

hop = 256
fmin_midi = 36  # C2
n_bins = 3 * 37  # C2..C6
C = np.abs(librosa.cqt(mono, sr=sr, hop_length=hop, fmin=librosa.midi_to_hz(fmin_midi), n_bins=n_bins, bins_per_octave=36))
S = np.zeros((37, C.shape[1]), dtype=np.float32)
for k in range(37):
    S[k] = C[3 * k:3 * k + 3].max(axis=0)
times = librosa.frames_to_time(np.arange(C.shape[1]), sr=sr, hop_length=hop)


def show(tag, lo, hi, ref_floor, t):
    seg = S[lo:hi, (times >= t) & (times < t + step)]
    if seg.size == 0:
        return None
    prof = seg.mean(axis=1)
    mx = prof.max()
    if mx < ref_floor:
        return f"{tag}: --"
    prof = prof / mx
    idx = [i for i in np.argsort(-prof) if prof[i] > 0.30][:top]
    return f"{tag}: " + " ".join(f"{nm(fmin_midi + lo + i)}{prof[i]:.2f}" for i in idx)


t = t0
while t < t1 - 1e-6:
    parts = [f"{t:6.2f}"]
    if which in ("both", "low"):
        parts.append(show("LOW ", 0, 24, 1e-4, t))
    if which in ("both", "high"):
        parts.append(show("HIGH", 24, 37, 1e-5, t))
    print("  ".join(p for p in parts if p))
    t += step
