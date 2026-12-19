"""Onset detection on a stem using spectral flux, printed on the 76 BPM 16th grid.
Usage: python onsets.py <piano|other|mix> [bar_lo] [bar_hi] [delta] [thr]
"""
import sys
from pathlib import Path

import librosa
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

HERE = Path(__file__).resolve().parent
stem = sys.argv[1] if len(sys.argv) > 1 else "piano"
bar_lo = int(sys.argv[2]) if len(sys.argv) > 2 else 1
bar_hi = int(sys.argv[3]) if len(sys.argv) > 3 else 41
delta = float(sys.argv[4]) if len(sys.argv) > 4 else 0.12
thr = float(sys.argv[5]) if len(sys.argv) > 5 else 0.25

if stem == "mix":
    mono, sr = sf.read(str(HERE / "audio_44k_mono.wav"), always_2d=False)
    mono = mono.astype(np.float32)
else:
    x, sr = sf.read(str(HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo" / f"{stem}.wav"), always_2d=True)
    mono = x.mean(axis=1)

mono = resample_poly(mono, 16000, sr).astype(np.float32)
sr = 16000

hop = 160  # 10 ms
S = np.abs(librosa.stft(mono, n_fft=1024, hop_length=hop))
S = np.log1p(50 * S)
flux = np.maximum(0, np.diff(S, axis=1)).sum(axis=0)
flux = np.concatenate([[0], flux])
flux = flux / (np.percentile(flux, 99) + 1e-9)
onsets = librosa.onset.onset_detect(onset_envelope=flux, sr=sr, hop_length=hop, delta=delta, wait=6, pre_max=3, post_max=3)
T0 = 0.772
BAR = 4 * 60 / 76.0
SIX = BAR / 16
for o in onsets:
    t = o * hop / sr
    bar = int((t - T0) // BAR) + 1
    if bar < bar_lo or bar > bar_hi:
        continue
    pos = (t - T0 - (bar - 1) * BAR) / SIX
    strength = flux[max(0, o - 2):o + 3].max()
    if strength < thr:
        continue
    print(f"bar {bar:2d}  pos {pos:5.2f}  t={t:7.3f}  strength={strength:.2f}")
