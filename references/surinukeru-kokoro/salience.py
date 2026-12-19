"""Print notes sounding at given times using harmonic-sum salience on a CQT.

Usage: python salience.py <stem|mix> <t0> <t1> <step> [lo_midi] [hi_midi] [topN]
Shows top peaks of raw CQT (fundamentals) and harmonic-sum salience.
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
lo = int(sys.argv[5]) if len(sys.argv) > 5 else 48
hi = int(sys.argv[6]) if len(sys.argv) > 6 else 84
top = int(sys.argv[7]) if len(sys.argv) > 7 else 6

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
# compute from C2 (36) to C8 (108) so harmonics are available
base = 36
n_semi = 72
C = np.abs(librosa.cqt(mono, sr=sr, hop_length=hop, fmin=librosa.midi_to_hz(base),
                       n_bins=n_semi * 3, bins_per_octave=bpo, filter_scale=0.8))
S = np.zeros((n_semi, C.shape[1]), dtype=np.float32)
for k in range(n_semi):
    S[k] = C[3 * k:3 * k + 3].max(axis=0)
times = librosa.frames_to_time(np.arange(C.shape[1]), sr=sr, hop_length=hop)

# harmonic-sum salience for fundamentals in [lo, hi]
H = [0, 12, 19, 24, 28, 31]
W = [1.0, 0.6, 0.45, 0.35, 0.25, 0.2]
sal = np.zeros((hi - lo + 1, S.shape[1]), dtype=np.float32)
for i, m in enumerate(range(lo, hi + 1)):
    acc = np.zeros(S.shape[1], dtype=np.float32)
    for off, w in zip(H, W):
        k = m + off - base
        if 0 <= k < n_semi:
            acc += w * S[k]
    sal[i] = acc

t = t0
while t < t1 - 1e-6:
    m = (times >= t) & (times < t + step)
    if not m.any():
        t += step
        continue
    raw = S[lo - base:hi - base + 1, m].mean(axis=1)
    sa = sal[:, m].mean(axis=1)

    def peaks(vec, n):
        out = []
        for k in range(len(vec)):
            l = vec[k - 1] if k > 0 else 0
            r = vec[k + 1] if k < len(vec) - 1 else -1
            if vec[k] >= l and vec[k] >= r and vec[k] > 0.22 * vec.max():
                out.append((vec[k], k))
        out.sort(reverse=True)
        return sorted(out[:n], key=lambda p: -p[0])

    pk = " ".join(f"{nm(lo + k)}{v / sa.max():.2f}" for v, k in peaks(sa, top))
    print(f"{t:6.2f}: {pk}")
    t += step
