import json
from collections import Counter
from pathlib import Path

import numpy as np
import librosa

HERE = Path(__file__).resolve().parent
d = json.load(open(HERE / "transcription_raw.json", encoding="utf-8"))
notes = sorted(d["notes"], key=lambda n: (n["onset"], n["midi"]))
N = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return N[m % 12] + str(m // 12 - 1)


clusters = []
for n in notes:
    if clusters and n["onset"] - clusters[-1][0]["onset"] < 0.06:
        clusters[-1].append(n)
    else:
        clusters.append([n])

print("Clusters 130-404 compact (time | bass..top):")
for i, c in enumerate(clusters[130:404], start=130):
    t = c[0]["onset"]
    s = " ".join(nm(n["midi"]) for n in sorted(c, key=lambda x: x["midi"]))
    print(f"{i:3d} {t:7.2f}  {s}")

print("\nAudio chroma per 10 s:")
y, sr = librosa.load(str(HERE / "audio_16k_mono.wav"), sr=16000, mono=True)
C = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=2048)
times = librosa.frames_to_time(np.arange(C.shape[1]), sr=sr, hop_length=2048)
for s in range(0, 135, 10):
    seg = C[:, (times >= s) & (times < s + 10)]
    if seg.size == 0:
        continue
    prof = seg.mean(axis=1)
    prof = prof / prof.sum()
    top = " ".join(f"{N[i]}{prof[i]:.2f}" for i in np.argsort(-prof) if prof[i] > 0.04)
    print(f"{s:3d}-{s+10:3d}: {top}")
