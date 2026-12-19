"""Fine FFT peak picker: prints spectral peaks as note names (with cents) per frame.

Usage: python peaks_fft.py <stem|mix> <t0> <t1> <step> [win_s] [fmin_hz] [fmax_hz] [topN] [rel]
"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly, get_window

HERE = Path(__file__).resolve().parent
NAMES = "C C# D D# E F F# G G# A A# B".split()


def nm_cents(m):
    r = int(round(m))
    c = (m - r) * 100
    return f"{NAMES[r % 12]}{r // 12 - 1}{c:+.0f}"


stem = sys.argv[1]
t0, t1 = float(sys.argv[2]), float(sys.argv[3])
step = float(sys.argv[4])
win_s = float(sys.argv[5]) if len(sys.argv) > 5 else 0.3
fmin = float(sys.argv[6]) if len(sys.argv) > 6 else 130.0
fmax = float(sys.argv[7]) if len(sys.argv) > 7 else 1400.0
top = int(sys.argv[8]) if len(sys.argv) > 8 else 9
rel = float(sys.argv[9]) if len(sys.argv) > 9 else 0.08

if stem == "mix":
    mono, sr = sf.read(str(HERE / "audio_16k_mono.wav"), always_2d=False)
    mono = mono.astype(np.float32)
else:
    path = HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo" / f"{stem}.wav"
    x, sr = sf.read(str(path), always_2d=True)
    mono = x.mean(axis=1)
    mono = resample_poly(mono, 16000, sr).astype(np.float32)
    sr = 16000
sr = int(sr)

N = int(round(win_s * sr))
win = get_window("hann", N)
freqs = np.fft.rfftfreq(N, 1.0 / sr)
kmin = int(np.searchsorted(freqs, fmin))
kmax = int(np.searchsorted(freqs, fmax))

t = t0
while t < t1 - 1e-6:
    center = int(round((t + step / 2) * sr))
    a = center - N // 2
    b = a + N
    if a < 0 or b > len(mono):
        t += step
        continue
    seg = mono[a:b] * win
    mag = np.abs(np.fft.rfft(seg))
    band = mag[kmin:kmax]
    thr = band.max() * rel
    peaks = []
    # local maxima; keep largest in each semitone-ish neighborhood (within 0.6 semitone)
    for k in range(1, len(band) - 1):
        if band[k] > band[k - 1] and band[k] >= band[k + 1] and band[k] >= thr:
            # parabolic interpolation in log magnitude
            y0, y1, y2 = np.log(band[k - 1] + 1e-12), np.log(band[k] + 1e-12), np.log(band[k + 1] + 1e-12)
            d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2) if (y0 - 2 * y1 + y2) != 0 else 0
            f = freqs[kmin + k] + d * (freqs[1] - freqs[0])
            m = 69 + 12 * np.log2(f / 440.0)
            peaks.append((band[k], m))
    # dedupe: sort by magnitude, suppress within 0.5 semitone
    peaks.sort(reverse=True)
    kept = []
    for magv, m in peaks:
        if all(abs(m - m2) > 0.55 for _, m2 in kept):
            kept.append((magv, m))
        if len(kept) >= top:
            break
    kept.sort(key=lambda p: p[1])
    print(f"{t:6.2f}: " + " ".join(f"{nm_cents(m)}({magv / band.max():.2f})" for magv, m in kept))
    t += step
