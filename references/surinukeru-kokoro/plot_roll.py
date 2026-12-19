import json
import sys
from pathlib import Path

import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import librosa

HERE = Path(__file__).resolve().parent
d = json.load(open(HERE / "transcription_raw.json", encoding="utf-8"))
notes = d["notes"]
N = "C C# D D# E F F# G G# A A# B".split()


def plot(t0, t1, outname, cqt=True):
    fig, axes = plt.subplots(2 if cqt else 1, 1, figsize=(20, 9 if cqt else 7),
                             gridspec_kw={"height_ratios": [3, 2]} if cqt else None, sharex=True)
    ax = axes[0] if cqt else axes
    for n in notes:
        if n["offset"] < t0 or n["onset"] > t1:
            continue
        ax.plot([n["onset"], n["offset"]], [n["midi"], n["midi"]], lw=3.5,
                color=plt.cm.tab20(n["midi"] % 12), solid_capstyle="butt")
        ax.plot([n["onset"]], [n["midi"]], "k.", ms=3)
    ax.set_xlim(t0, t1)
    ax.set_ylim(28, 86)
    ax.set_yticks(range(28, 86))
    ax.set_yticklabels([f"{N[m%12]}{m//12-1}" if m % 12 in (0, 2, 4, 5, 7, 9, 11) else "" for m in range(28, 86)], fontsize=7)
    ax.grid(axis="y", alpha=0.3)
    # beat grid at 76 bpm from 0.772
    b = 60 / 76
    k0 = int(np.ceil((t0 - 0.772) / b))
    for k in range(k0, int((t1 - 0.772) / b) + 2):
        t = 0.772 + k * b
        ax.axvline(t, color="red" if k % 4 == 0 else "orange", lw=0.8 if k % 4 else 1.3, alpha=0.5)
    ax.set_title(f"raw transcription {t0}-{t1}s (red=bar lines @76bpm, orange=beats)")
    if cqt:
        y, sr = librosa.load(str(HERE / "audio_16k_mono.wav"), sr=16000, mono=True)
        i0, i1 = int(t0 * sr), int(t1 * sr)
        C = np.abs(librosa.cqt(y[i0:i1], sr=sr, fmin=librosa.note_to_hz("E1"), n_bins=60 * 3, bins_per_octave=36, hop_length=512))
        C = librosa.amplitude_to_db(C, ref=np.max)
        librosa.display.specshow(C, sr=sr, x_axis="time", y_axis="cqt_note", ax=axes[1],
                                 hop_length=512, bins_per_octave=36, fmin=librosa.note_to_hz("E1"),
                                 cmap="magma", vmin=-60, vmax=0,
                                 x_coords=np.linspace(t0, t1, C.shape[1]))
        axes[1].set_xlim(t0, t1)
        axes[1].set_title("audio CQT")
    plt.tight_layout()
    plt.savefig(HERE / outname, dpi=90)
    plt.close(fig)


plot(0, 14, "roll_00_14.png")
plot(13, 27, "roll_13_27.png")
plot(37, 53, "roll_37_53.png")
plot(51, 66, "roll_51_66.png")
plot(63, 77, "roll_63_77.png")
plot(76, 90, "roll_76_90.png")
plot(89, 102, "roll_89_102.png")
plot(101, 115, "roll_101_115.png")
plot(114, 130, "roll_114_130.png", cqt=False)
print("done")
