from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
STEMS = HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo"
p, sr = sf.read(str(STEMS / "piano.wav"), always_2d=True)
o, _ = sf.read(str(STEMS / "other.wav"), always_2d=True)
g, _ = sf.read(str(STEMS / "guitar.wav"), always_2d=True)
p = p.mean(axis=1); o = o.mean(axis=1); g = g.mean(axis=1)
n = int(sr * 1.0)


def db(x):
    return 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)


print("t(s)   piano   other  guitar")
for i in range(0, min(len(p), int(134 * sr)), n):
    t = i / sr
    if 23 <= t < 34 or 46 <= t < 55 or 116 <= t < 132:
        print(f"{t:5.0f}  {db(p[i:i+n]):6.1f}  {db(o[i:i+n]):6.1f}  {db(g[i:i+n]):6.1f}")
