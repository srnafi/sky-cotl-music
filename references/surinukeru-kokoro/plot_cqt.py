"""High-resolution CQT plot of a stem (or mix) for a time range, with piano-roll-style
note names, bar/beat grid lines, for visual melody reading.

Usage: python plot_cqt.py <stem|mix> <t0> <t1> <out.png> [lo_midi] [hi_midi]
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
t0, t1 = float(sys.argv[2]), float(sys.argv[3])
out = HERE / sys.argv[4]
lo = int(sys.argv[5]) if len(sys.argv) > 5 else 36
hi = int(sys.argv[6]) if len(sys.argv) > 6 else 96

if stem == "mix":
    mono, sr = sf.read(str(HERE / "audio_16k_mono.wav"), always_2d=False)
    mono = mono.astype(np.float32)
else:
    path = HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo" / f"{stem}.wav"
    x, sr = sf.read(str(path), always_2d=True)
    mono = x.mean(axis=1)
    mono = resample_poly(mono, 16000, sr).astype(np.float32)
    sr = 16000

a = int(max(0, t0 - 1.0) * sr)
b = int(min(len(mono), (t1 + 1.0) * sr))
seg = mono[a:b]
hop = 128
bpo = 36
n_semi = hi - lo + 1
C = np.abs(librosa.cqt(seg, sr=sr, hop_length=hop, fmin=librosa.midi_to_hz(lo),
                       n_bins=n_semi * 3, bins_per_octave=bpo, filter_scale=1.0))
S = np.zeros((n_semi, C.shape[1]), dtype=np.float32)
for k in range(n_semi):
    S[k] = C[3 * k:3 * k + 3].max(axis=0)
times = a / sr + librosa.frames_to_time(np.arange(C.shape[1]), sr=sr, hop_length=hop)
m = (times >= t0) & (times <= t1)
S = S[:, m]
times = times[m]
# log compression
S = np.log1p(30.0 * S / (np.percentile(S, 99.5) + 1e-9))

fig, ax = plt.subplots(figsize=(22, 9), dpi=100)
ax.imshow(S, origin="lower", aspect="auto", extent=[times[0], times[-1], lo - 0.5, hi + 0.5],
          cmap="magma", interpolation="nearest")
# horizontal lines each 12 semitones, ticks each semitone in C major?
yticks = list(range(lo, hi + 1))
ax.set_yticks(yticks)
ax.set_yticklabels([nm(k) if k % 12 in (0, 2, 4, 5, 7, 9, 11) else nm(k) for k in yticks], fontsize=6)
for k in yticks:
    ax.axhline(k, color="white" if k % 12 in (0, 2, 4, 5, 7, 9, 11) else "cyan", alpha=0.12 if k % 12 in (0, 2, 4, 5, 7, 9, 11) else 0.25, lw=0.5)
# bar/beat grid at 76 bpm from t0=0.772
t_start = 0.772
beat = 60 / 76.0
q = 0
while t_start + q * beat / 4 <= t1:
    tq = t_start + q * beat / 4
    if tq >= t0:
        if q % 16 == 0:
            ax.axvline(tq, color="lime", alpha=0.9, lw=1.4)
            ax.text(tq + 0.03, hi + 0.2, f"bar {q // 16 + 1}", color="lime", fontsize=10, va="bottom")
        elif q % 4 == 0:
            ax.axvline(tq, color="white", alpha=0.35, lw=0.7)
        else:
            ax.axvline(tq, color="white", alpha=0.12, lw=0.4)
    q += 1
ax.set_xlim(t0, t1)
ax.set_xlabel("time (s)")
ax.set_title(f"{stem} CQT  {t0}-{t1}s  (76 BPM grid, bar lines green, beats white)")
fig.tight_layout()
fig.savefig(out)
print("saved", out)
