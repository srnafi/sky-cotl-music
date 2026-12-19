"""Second pass: strings-vs-pad, percussion character, note stats."""
import json
import numpy as np, soundfile as sf
from pathlib import Path

ROOT = Path(__file__).resolve().parent
STEMS = ROOT / "separated" / "htdemucs_6s" / "audio_44k_stereo"

def load_stereo(name):
    x, sr = sf.read(STEMS / f"{name}.wav", dtype="float32", always_2d=True)
    return x, sr

print("== stereo width during active windows (side/mid dB) ==")
for name, lo, hi in [("piano", 5, 20), ("other", 30, 45), ("other", 60, 75), ("drums", 92, 108), ("bass", 95, 110)]:
    x, sr = load_stereo(name)
    seg = x[int(lo * sr): int(hi * sr)]
    mid = (seg[:, 0] + seg[:, 1]) / 2
    side = (seg[:, 0] - seg[:, 1]) / 2
    m = np.sqrt((mid ** 2).mean()) + 1e-12
    s = np.sqrt((side ** 2).mean()) + 1e-12
    print(f"  {name:6s} {lo:3d}-{hi:3d}s  side/mid = {20*np.log10(s/m):6.1f} dB")

print("\n== 'other' note stats from transcription ==")
notes = json.loads((ROOT / "transcription_other.json").read_text(encoding="utf-8"))["notes"]
durs = [n["offset"] - n["onset"] for n in notes]
pitches = [n["midi"] for n in notes]
print(f"  n={len(notes)}  pitch {min(pitches)}-{max(pitches)} (MIDI)  "
      f"median dur {np.median(durs):.2f}s  p90 {np.percentile(durs,90):.2f}s  max {max(durs):.2f}s")
print(f"  simultaneous-note estimate: {len(notes)/133.1*3:.1f} notes/s")

print("\n== vibrato check on sustained 'other' stretch ==")
x, sr = load_stereo("other")
x = x.mean(axis=1)
def f0_track(sig, sr, fmin=150, fmax=1200):
    hop = int(0.05 * sr); frame = int(0.10 * sr)
    out = []
    for i in range(0, len(sig) - frame, hop):
        s = sig[i:i + frame] * np.hanning(frame)
        if np.sqrt((s ** 2).mean()) < 0.01:
            out.append(np.nan); continue
        ac = np.correlate(s, s, "full")[frame - 1:]
        lo, hi = int(sr / fmax), int(sr / fmin)
        seg = ac[lo:hi]
        if len(seg) == 0:
            out.append(np.nan); continue
        lag = lo + int(np.argmax(seg))
        out.append(sr / lag)
    return np.array(out)

for t0 in [30, 35, 42, 55, 62, 70, 78, 95, 105]:
    seg = x[int(t0 * sr): int((t0 + 2.0) * sr)]
    f = f0_track(seg, sr)
    f = f[~np.isnan(f)]
    if len(f) > 10:
        rel = np.std(f) / np.mean(f) * 100
        print(f"  t={t0:3d}s  f0~{np.median(f):6.1f} Hz  variation {rel:4.2f}%")

print("\n== drums: hit peaks and decay ==")
x, sr = load_stereo("drums")
x = x.mean(axis=1)
env = np.abs(x)
# smooth 10 ms
k = int(0.01 * sr)
env = np.convolve(env, np.ones(k) / k, mode="same")
thr = env.max() * 0.15
peaks = []
i = 0
while i < len(env):
    if env[i] > thr:
        j = i
        while j < len(env) and env[j] > thr:
            j += 1
        peaks.append((i / sr, (j - i) / sr))
        i = j
    else:
        i += 1
print(f"  loud regions (>15% peak): {len(peaks)}")
for t, d in peaks[:12]:
    print(f"    {t:6.2f}s  width {d*1000:5.0f} ms")
# strongest low freq in drums
seg = x[int(90 * sr): int(110 * sr)]
spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
freqs = np.fft.rfftfreq(len(seg), 1 / sr)
m = (freqs > 30) & (freqs < 200)
top = np.argsort(spec[m])[-6:][::-1]
print("  strongest low freqs:", [round(float(freqs[m][t]), 1) for t in top])
