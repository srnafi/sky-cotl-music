"""Quick instrument evidence pass over the Demucs stems."""
import numpy as np, soundfile as sf
from pathlib import Path

ROOT = Path(__file__).resolve().parent
STEMS = ROOT / "separated" / "htdemucs_6s" / "audio_44k_stereo"

def load(name):
    x, sr = sf.read(STEMS / f"{name}.wav", dtype="float32", always_2d=True)
    return x.mean(axis=1), sr

sr = None
data = {}
for name in ["piano", "other", "bass", "guitar", "drums", "vocals"]:
    x, sr = load(name)
    data[name] = x

n = len(data["piano"])
win = int(0.25 * sr)
def rms_env(x):
    m = n // win
    x = x[: m * win].reshape(m, win)
    return np.sqrt((x ** 2).mean(axis=1))

envs = {k: rms_env(v) for k, v in data.items()}
ref = max(e.max() for e in envs.values())
print(f"sr={sr}  dur={n/sr:.1f}s  win=0.25s")
print("\n== activity (rms > -40 dB rel to loudest stem) ==")
thr = 10 ** (-40 / 20)
for k, e in envs.items():
    act = e > thr
    # contiguous intervals
    ivs, start = [], None
    for i, a in enumerate(act):
        if a and start is None:
            start = i
        elif not a and start is not None:
            ivs.append((start * 0.25, i * 0.25)); start = None
    if start is not None:
        ivs.append((start * 0.25, len(act) * 0.25))
    ivs = [iv for iv in ivs if iv[1] - iv[0] >= 0.5]
    print(f"{k:7s} peak={20*np.log10(e.max()/ref):6.1f} dB  active: " + ", ".join(f"{a:.0f}-{b:.0f}s" for a, b in ivs[:12]) + (" ..." if len(ivs) > 12 else ""))

print("\n== spectral character of active parts ==")
def band_energy(x, sr, lo, hi):
    spec = np.abs(np.fft.rfft(x * np.hanning(len(x))))
    freqs = np.fft.rfftfreq(len(x), 1 / sr)
    m = (freqs >= lo) & (freqs < hi)
    return float((spec[m] ** 2).sum())

bands = [(20, 80), (80, 200), (200, 500), (500, 1200), (1200, 3000), (3000, 8000), (8000, 16000)]
print(f"{'stem':7s} " + " ".join(f"{lo}-{hi:<5d}" for lo, hi in bands))
for k, x in data.items():
    e = envs[k]
    if e.max() < thr * 0.5:
        print(f"{k:7s} (essentially silent)")
        continue
    # loudest 10 s slice
    i = int(np.argmax(e))
    c = i * win
    seg = x[max(0, c - sr): c + sr]
    tot = band_energy(seg, sr, 20, 16000) or 1.0
    row = [band_energy(seg, sr, lo, hi) / tot * 100 for lo, hi in bands]
    print(f"{k:7s} " + " ".join(f"{v:6.1f} " for v in row))

print("\n== bass stem pitch range (loudest 20 s) ==")
x = data["bass"]; e = envs["bass"]
i = int(np.argmax(e)); seg = x[max(0, i*win - sr*10): i*win + sr*10]
spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
freqs = np.fft.rfftfreq(len(seg), 1 / sr)
m = (freqs > 30) & (freqs < 400)
top = np.argsort(spec[m])[-8:][::-1]
print("strongest low freqs:", [round(float(freqs[m][t]), 1) for t in top])

print("\n== drums stem onset/decay character (loudest 20 s) ==")
x = data["drums"]; e = envs["drums"]
i = int(np.argmax(e)); seg = x[max(0, i*win - sr*10): i*win + sr*10]
spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
tot = band_energy(seg, sr, 20, 16000) or 1.0
for lo, hi in [(20, 60), (60, 120), (120, 250), (250, 1000), (1000, 4000), (4000, 12000)]:
    print(f"  {lo:5d}-{hi:<5d} Hz: {band_energy(seg, sr, lo, hi)/tot*100:5.1f}%")
