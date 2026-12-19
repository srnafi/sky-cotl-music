from pathlib import Path

import numpy as np
import librosa

HERE = Path(__file__).resolve().parent
y, sr = librosa.load(str(HERE / "audio_16k_mono.wav"), sr=16000, mono=True)
N = "C C# D D# E F F# G G# A A# B".split()
hop = 1024
C = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=hop, bins_per_octave=36, n_chroma=12)
times = librosa.frames_to_time(np.arange(C.shape[1]), sr=sr, hop_length=hop)


def show(t0, t1, step=1.0):
    t = t0
    while t < t1:
        seg = C[:, (times >= t) & (times < t + step)]
        if seg.size:
            prof = seg.mean(axis=1)
            prof = prof / (prof.max() + 1e-9)
            top = " ".join(f"{N[i]}{prof[i]:.2f}" for i in np.argsort(-prof) if prof[i] > 0.35)
            print(f"{t:6.1f}: {top}")
        t += step


print("=== 73..90 (key change region) ===")
show(73, 90, 1.0)
print("\n=== 0..14 ===")
show(0, 14, 1.0)
print("\n=== 108..130 (ending) ===")
show(108, 130, 1.0)
