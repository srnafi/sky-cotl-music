"""CQT plot of one bar with big labels.

Usage: python plot_bar.py <stem|mix> <bar> [lo_midi] [hi_midi] [out.png] [extra_bars]
"""
import sys
from pathlib import Path

import numpy as np
import librosa
import soundfile as sf
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from scipy.signal import resample_poly

HERE = Path(__file__).resolve().parent
NAMES = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return NAMES[int(m) % 12] + str(int(m) // 12 - 1)


stem = sys.argv[1]
bar = int(sys.argv[2])
lo = int(sys.argv[3]) if len(sys.argv) > 3 else 48
hi = int(sys.argv[4]) if len(sys.argv) > 4 else 84
out = HERE / (sys.argv[5] if len(sys.argv) > 5 else f"bar{bar}_{stem}_{lo}_{hi}.png")
extra = int(sys.argv[6]) if len(sys.argv) > 6 else 0

T0 = 0.772
BEAT = 60 / 76.0
BAR = 4 * BEAT
t0 = T0 + (bar - 1) * BAR - 0.08
t1 = t0 + (1 + extra) * BAR + 0.16

if stem == "mix":
    mono, sr = sf.read(str(HERE / "audio_16k_mono.wav"), always_2d=False)
    mono = mono.astype(np.float32)
else:
    path = HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo" / f"{stem}.wav"
    x, sr = sf.read(str(path), always_2d=True)
    mono = x.mean(axis=1)
    mono = resample_poly(mono, 16000, sr).astype(np.float32)
    sr = 16000

a = int(max(0, t0 - 0.8) * sr)
b = int(min(len(mono), (t1 + 0.8) * sr))
seg = mono[a:b]
hop = 128
bpo = 36
n_semi = hi - lo + 1
C = np.abs(librosa.cqt(seg, sr=sr, hop_length=hop, fmin=librosa.midi_to_hz(lo),
                       n_bins=n_semi * 3, bins_per_octave=bpo, filter_scale=1.2))
S = np.zeros((n_semi, C.shape[1]), dtype=np.float32)
for k in range(n_semi):
    S[k] = C[3 * k:3 * k + 3].max(axis=0)
times = a / sr + librosa.frames_to_time(np.arange(C.shape[1]), sr=sr, hop_length=hop)
m = (times >= t0) & (times <= t1)
S = S[:, m]
times = times[m]
S = np.log1p(25.0 * S / (np.percentile(S, 99.5) + 1e-9))

fig, ax = plt.subplots(figsize=(16, 9), dpi=110)
ax.imshow(S, origin="lower", aspect="auto", extent=[times[0], times[-1], lo - 0.5, hi + 0.5],
          cmap="magma", interpolation="nearest")
yticks = list(range(lo, hi + 1))
ax.set_yticks(yticks)
labels = []
for k in yticks:
    if k % 12 in (0, 2, 4, 5, 7, 9, 11):
        labels.append(nm(k))
    else:
        labels.append(nm(k))
ax.set_yticklabels(labels, fontsize=8)
ax.tick_params(axis="y", labelright=True, right=True)
for k in yticks:
    if k % 12 in (0, 2, 4, 5, 7, 9, 11):
        ax.axhline(k, color="white", alpha=0.22, lw=0.6)
    else:
        ax.axhline(k, color="cyan", alpha=0.18, lw=0.4)
for bb in range(bar, bar + 1 + extra):
    for q in range(8):
        tq = T0 + (bb - 1) * BAR + q * BEAT / 2
        if q == 0:
            ax.axvline(tq, color="lime", alpha=0.95, lw=1.8)
            ax.text(tq + 0.02, hi + 0.15, f"bar {bb}", color="lime", fontsize=13, va="bottom", fontweight="bold")
        elif q % 2 == 0:
            ax.axvline(tq, color="white", alpha=0.55, lw=0.9)
            ax.text(tq + 0.02, hi + 0.15, f"{q // 2 + 1}", color="white", fontsize=10, va="bottom")
        else:
            ax.axvline(tq, color="white", alpha=0.2, lw=0.5)
ax.set_xlim(t0, t1)
ax.set_xlabel("time (s)")
ax.set_title(f"{stem} CQT  bar {bar}  ({t0:.2f}-{t1:.2f}s)")
fig.tight_layout()
fig.savefig(out)
print("saved", out)
