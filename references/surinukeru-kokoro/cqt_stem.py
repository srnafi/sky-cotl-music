import sys
from pathlib import Path

import numpy as np
import librosa
import soundfile as sf
from scipy.signal import resample_poly

HERE = Path(__file__).resolve().parent
N = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return N[m % 12] + str(m // 12 - 1)


stem = sys.argv[1]
t0, t1 = float(sys.argv[2]), float(sys.argv[3])
step = float(sys.argv[4]) if len(sys.argv) > 4 else 0.5
top = int(sys.argv[5]) if len(sys.argv) > 5 else 7

if stem == "mix":
    mono, sr = sf.read(str(HERE / "audio_16k_mono.wav"), always_2d=False)
    mono = mono.astype(np.float32)
    sr = 16000
else:
    path = HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo" / f"{stem}.wav"
    x, sr = sf.read(str(path), always_2d=True)
    mono = x.mean(axis=1)
    mono = resample_poly(mono, 16000, sr).astype(np.float32)
    sr = 16000
hop = 512
C = np.abs(librosa.cqt(mono, sr=sr, hop_length=hop, fmin=librosa.midi_to_hz(36), n_bins=60 * 3, bins_per_octave=36))
S = np.zeros((60, C.shape[1]))
for k in range(60):
    S[k] = C[3 * k:3 * k + 3].max(axis=0)
times = librosa.frames_to_time(np.arange(C.shape[1]), sr=sr, hop_length=hop)
t = t0
while t < t1 - 1e-6:
    seg = S[:, (times >= t) & (times < t + step)]
    if seg.size:
        prof = seg.mean(axis=1)
        mx = prof.max()
        if mx < 1e-4:
            print(f"{t:6.1f}: (silence)")
        else:
            prof = prof / mx
            idx = [i for i in np.argsort(-prof) if prof[i] > 0.28][:top]
            print(f"{t:6.1f}: " + " ".join(f"{nm(36+i)}{prof[i]:.2f}" for i in idx))
    t += step
