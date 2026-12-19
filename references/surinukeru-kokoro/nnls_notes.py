"""NNLS harmonic-template note decomposition on CQT, per grid slice.

Usage: python nnls_notes.py <stem|mix> <t0> <t1> <step> [lo_midi] [hi_midi] [topN] [rel]
"""
import sys
from pathlib import Path

import numpy as np
import librosa
import soundfile as sf
from scipy.signal import resample_poly
from scipy.optimize import nnls

HERE = Path(__file__).resolve().parent
NAMES = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return NAMES[int(m) % 12] + str(int(m) // 12 - 1)


stem = sys.argv[1]
t0, t1 = float(sys.argv[2]), float(sys.argv[3])
step = float(sys.argv[4])
lo = int(sys.argv[5]) if len(sys.argv) > 5 else 45
hi = int(sys.argv[6]) if len(sys.argv) > 6 else 84
top = int(sys.argv[7]) if len(sys.argv) > 7 else 7
rel = float(sys.argv[8]) if len(sys.argv) > 8 else 0.22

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
bpo = 36
base = 36
n_semi = 72
C = np.abs(librosa.cqt(mono, sr=sr, hop_length=hop, fmin=librosa.midi_to_hz(base),
                       n_bins=n_semi * 3, bins_per_octave=bpo, filter_scale=0.8))
S = np.zeros((n_semi, C.shape[1]), dtype=np.float32)
for k in range(n_semi):
    S[k] = C[3 * k:3 * k + 3].max(axis=0)
times = librosa.frames_to_time(np.arange(C.shape[1]), sr=sr, hop_length=hop) + hop / sr / 2

# template dictionary: note m -> harmonics at semitone offsets in CQT bins
notes = list(range(lo, hi + 1))
H = [0, 12, 19, 24, 28, 31, 34, 36]
W = [1.0, 0.55, 0.38, 0.28, 0.20, 0.15, 0.10, 0.08]
D = np.zeros((n_semi, len(notes)), dtype=np.float32)
for j, m in enumerate(notes):
    for h, w in zip(H, W):
        k = m + h - base
        if 0 <= k < n_semi:
            D[k, j] += w
    D[:, j] /= np.linalg.norm(D[:, j])

# normalize spectrum scale: log-ish compression per frame
S = np.log1p(20 * S / (np.percentile(S, 99.5) + 1e-9))

t = t0
while t < t1 - 1e-6:
    msk = (times >= t) & (times < t + step)
    if not msk.any():
        t += step
        continue
    prof = S[:, msk].mean(axis=1)
    x, _ = nnls(D, prof)
    mx = x.max()
    if mx < 1e-6:
        print(f"{t:6.2f}: --")
        t += step
        continue
    p = x / mx
    idx = [j for j in range(len(notes)) if p[j] >= rel]
    idx.sort(key=lambda j: -p[j])
    idx = sorted(idx[:top], key=lambda j: notes[j])
    print(f"{t:6.2f}: " + " ".join(f"{nm(notes[j])}{p[j]:.2f}" for j in idx))
    t += step
