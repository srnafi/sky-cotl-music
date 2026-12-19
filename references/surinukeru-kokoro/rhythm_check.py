from pathlib import Path

import numpy as np
import librosa

HERE = Path(__file__).resolve().parent
y, sr = librosa.load(str(HERE / "audio_16k_mono.wav"), sr=16000, mono=True)
hop = 160  # 10 ms
oenv = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
t = np.arange(len(oenv)) * hop / sr
beat = 60 / 76.0
t0 = 0.772

for name, a, b in [("A 0-76", 0.7, 76.4), ("trans 76-83", 76.4, 82.8), ("B 83-114", 82.8, 114.3), ("end 114-128", 114.3, 128.0)]:
    m = (t >= a) & (t < b)
    seg = oenv[m] - oenv[m].mean()
    x = t[m]
    scores = {}
    for div in (1, 2, 3, 4, 6, 8, 12):
        unit = beat / div
        z = np.abs(np.exp(2j * np.pi * x / unit).mean() * 0 + np.sum(seg * np.exp(2j * np.pi * x / unit)) / np.sum(np.abs(seg)))
        scores[div] = z
    print(name, " ".join(f"div{d}:{v:.3f}" for d, v in scores.items()))

# onset peaks near the grid in section B: print onsets of the strongest flux peaks 82.8-90
print("\nStrong onset peaks 82.8-90 (time, grid pos in 16ths from t0, flux):")
pk = librosa.util.peak_pick(oenv, pre_max=4, post_max=4, pre_avg=10, post_avg=10, delta=0.4, wait=5)
for p in pk:
    tt = t[p]
    if 82.8 <= tt < 90:
        q = (tt - t0) / (beat / 4)
        print(f"  {tt:7.3f}  pos={q:7.2f}  err={((q-round(q))*beat/4*1000):+5.0f}ms flux={oenv[p]:.2f}")
