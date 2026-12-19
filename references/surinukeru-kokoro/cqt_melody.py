"""Melody-band CQT peak viewer: high-passes the signal, then shows local maxima
in the C4..C7 band (midi 60..96) at a chosen time step.

Usage: python cqt_melody.py <stem|mix> <t0> <t1> <step> [hpf_hz] [topN] [min_rel]
"""
import sys
from pathlib import Path

import numpy as np
import librosa
import soundfile as sf
from scipy.signal import butter, sosfiltfilt, resample_poly

HERE = Path(__file__).resolve().parent
NAMES = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return NAMES[int(m) % 12] + str(int(m) // 12 - 1)


stem = sys.argv[1]
t0, t1 = float(sys.argv[2]), float(sys.argv[3])
step = float(sys.argv[4])
hpf = float(sys.argv[5]) if len(sys.argv) > 5 else 230.0
top = int(sys.argv[6]) if len(sys.argv) > 6 else 5
min_rel = float(sys.argv[7]) if len(sys.argv) > 7 else 0.45

if stem == "mix":
    mono, sr = sf.read(str(HERE / "audio_16k_mono.wav"), always_2d=False)
    mono = mono.astype(np.float32)
else:
    path = HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo" / f"{stem}.wav"
    x, sr = sf.read(str(path), always_2d=True)
    mono = x.mean(axis=1)
    mono = resample_poly(mono, 16000, sr).astype(np.float32)
    sr = 16000

sos = butter(6, hpf, btype="highpass", fs=sr, output="sos")
mono = sosfiltfilt(sos, mono).astype(np.float32)

hop = 160
bpo = 36
fmin_midi = 60  # C4
n_semi = 36  # C4..C7
C = np.abs(librosa.cqt(mono, sr=sr, hop_length=hop, fmin=librosa.midi_to_hz(fmin_midi),
                       n_bins=n_semi * 3, bins_per_octave=bpo, filter_scale=1.0))
S = np.zeros((n_semi, C.shape[1]), dtype=np.float32)
for k in range(n_semi):
    S[k] = C[3 * k:3 * k + 3].max(axis=0)
# frequency smoothing across 1 semitone to stabilize vibrato/smear
ker = np.array([0.25, 0.5, 0.25], dtype=np.float32)
S = np.apply_along_axis(lambda v: np.convolve(v, ker, mode="same"), 0, S)
times = librosa.frames_to_time(np.arange(C.shape[1]), sr=sr, hop_length=hop)

t = t0
while t < t1 - 1e-6:
    m = (times >= t) & (times < t + step)
    prof = S[:, m].mean(axis=1)
    mx = prof.max()
    if mx < 1e-5:
        print(f"{t:6.2f}: --")
        t += step
        continue
    prof = prof / mx
    peaks = []
    for k in range(n_semi):
        l = prof[k - 1] if k > 0 else 0
        r = prof[k + 1] if k < n_semi - 1 else 0
        if prof[k] >= l and prof[k] >= r and prof[k] >= min_rel:
            peaks.append((prof[k], k))
    peaks.sort(reverse=True)
    peaks = sorted(peaks[:top], key=lambda p: -p[0])
    print(f"{t:6.2f}: " + " ".join(f"{nm(fmin_midi + k)}({v:.2f})" for v, k in peaks))
    t += step
