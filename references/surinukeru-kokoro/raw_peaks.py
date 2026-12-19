"""Raw CQT local-maxima viewer for a chosen pitch band.

Usage: python raw_peaks.py <stem|mix> <t0> <t1> <step> <lo_midi> <hi_midi> [topN] [rel]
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
    return NAMES[int(m) % 12] + str(int(m) // 12 - 1)


stem = sys.argv[1]
t0, t1 = float(sys.argv[2]), float(sys.argv[3])
step = float(sys.argv[4])
lo = int(sys.argv[5])
hi = int(sys.argv[6])
top = int(sys.argv[7]) if len(sys.argv) > 7 else 6
rel = float(sys.argv[8]) if len(sys.argv) > 8 else 0.25

if stem == "mix":
    mono, sr = sf.read(str(HERE / "audio_16k_mono.wav"), always_2d=False)
    mono = mono.astype(np.float32)
else:
    path = HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo" / f"{stem}.wav"
    x, sr = sf.read(str(path), always_2d=True)
    mono = x.mean(axis=1)
    mono = resample_poly(mono, 16000, sr).astype(np.float32)
    sr = 16000

hop = 128
bpo = 36
base = 36
n_semi = 72
C = np.abs(librosa.cqt(mono, sr=sr, hop_length=hop, fmin=librosa.midi_to_hz(base),
                       n_bins=n_semi * 3, bins_per_octave=bpo, filter_scale=0.9))
S = np.zeros((n_semi, C.shape[1]), dtype=np.float32)
for k in range(n_semi):
    S[k] = C[3 * k:3 * k + 3].max(axis=0)
# light frequency smoothing
ker = np.array([0.2, 0.6, 0.2], dtype=np.float32)
for k in range(1, n_semi - 1):
    S[k] = 0.6 * S[k] + 0.2 * S[k - 1] + 0.2 * S[k + 1]
times = librosa.frames_to_time(np.arange(C.shape[1]), sr=sr, hop_length=hop)

t = t0
while t < t1 - 1e-6:
    m = (times >= t) & (times < t + step)
    if not m.any():
        t += step
        continue
    prof = S[lo - base:hi - base + 1, m].mean(axis=1)
    mx = prof.max()
    if mx < 1e-6:
        print(f"{t:6.2f}: --")
        t += step
        continue
    p = prof / mx
    out = []
    for k in range(len(p)):
        l = p[k - 1] if k > 0 else 0
        r = p[k + 1] if k < len(p) - 1 else 0
        if p[k] >= l and p[k] >= r and p[k] >= rel:
            out.append((p[k], k))
    out.sort(reverse=True)
    out = sorted(out[:top], key=lambda q: -q[0])
    print(f"{t:6.2f}: " + " ".join(f"{nm(lo + k)}{v:.2f}" for v, k in out))
    t += step
