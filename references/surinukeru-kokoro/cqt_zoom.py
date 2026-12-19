import sys
from pathlib import Path

import numpy as np
import librosa

HERE = Path(__file__).resolve().parent
y, sr = librosa.load(str(HERE / "audio_16k_mono.wav"), sr=16000, mono=True)
N = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return N[m % 12] + str(m // 12 - 1)


hop = 512
C = np.abs(librosa.cqt(y, sr=sr, hop_length=hop, fmin=librosa.midi_to_hz(36), n_bins=60 * 3, bins_per_octave=36))
# collapse 3 bins per semitone around center: bins 1,2,3? center of semitone is bin 1 (0=quarter-tone below)
# Use bins [3k],[3k+1],[3k+2] sum -> semitone k corresponds to midi 36+k
S = np.zeros((60, C.shape[1]))
for k in range(60):
    S[k] = C[3 * k:3 * k + 3].max(axis=0)
times = librosa.frames_to_time(np.arange(C.shape[1]), sr=sr, hop_length=hop)


def show(t0, t1, step=0.5, top=7):
    t = t0
    while t < t1 - 1e-6:
        seg = S[:, (times >= t) & (times < t + step)]
        if seg.size:
            prof = seg.mean(axis=1)
            prof = prof / prof.max()
            idx = [i for i in np.argsort(-prof) if prof[i] > 0.28][:top]
            print(f"{t:6.1f}: " + " ".join(f"{nm(36+i)}{prof[i]:.2f}" for i in idx))
        t += step


t0, t1 = float(sys.argv[1]), float(sys.argv[2])
step = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
show(t0, t1, step)
