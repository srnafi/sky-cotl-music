import json
import numpy as np
from pathlib import Path

HERE = Path(__file__).resolve().parent
d = json.load(open(HERE / "transcription_raw.json", encoding="utf-8"))
notes = sorted(d["notes"], key=lambda n: (n["onset"], n["midi"]))

# distinct onset clusters (60 ms)
onsets = []
for n in notes:
    if not onsets or n["onset"] - onsets[-1] > 0.06:
        onsets.append(n["onset"])
onsets = np.array(onsets)

# cluster by section
A = onsets[(onsets > 0.5) & (onsets < 76.4)]
T = onsets[(onsets > 76.4) & (onsets < 82.6)]
B = onsets[(onsets >= 82.6) & (onsets < 128.0)]
print("onset clusters:", len(A), len(T), len(B))

def fit(name, x, bpm_lo=60, bpm_hi=95, div=4):
    # grid search BPM and phase maximizing concentration of onsets on 1/div-beat grid
    best = None
    for bpm in np.arange(bpm_lo, bpm_hi, 0.05):
        beat = 60.0 / bpm
        unit = beat / div
        ph = np.exp(2j * np.pi * x / unit)
        conc = abs(ph.mean())
        if best is None or conc > best[0]:
            phase = (np.angle(ph.mean()) / (2 * np.pi) * unit) % unit
            best = (conc, bpm, unit, phase)
    conc, bpm, unit, phase = best
    # residual
    res = (x - phase) / unit - np.round((x - phase) / unit)
    print(f"{name}: best BPM={bpm:.2f} conc={conc:.3f} unit={unit*1000:.1f}ms phase={phase:.3f}s  rms_resid={np.sqrt((res**2).mean())*unit*1000:.1f}ms  within 25% of unit: {(np.abs(res)<0.25).mean()*100:.0f}%")
    return bpm, unit, phase, res

fit("Section A", A)
fit("Section B", B)
fit("Section B (div=2)", B, div=2)
fit("Transition", T)

# print onsets with deviations for section A against 76 BPM, first 60
bpm, unit, phase = 76.0, 60.0 / 76.0 / 4, None
fine = np.arange(75.5, 76.5, 0.005)
for bpm_try in fine:
    beat = 60.0 / bpm_try
    unit = beat / 4
    ph = np.exp(2j * np.pi * A / unit)
    c = abs(ph.mean())
    if phase is None or c > phase[0]:
        phase = (c, bpm_try, (np.angle(ph.mean()) / (2 * np.pi) * unit) % unit)
print("fine A:", phase)
bpmA, phaseA = phase[1], phase[2]
print(f"fine A: bpm={bpmA:.3f} beat={60/bpmA:.4f}s phase={phaseA:.4f}s")
for x in A[:40]:
    q = (x - phaseA) / (60 / bpmA / 4)
    print(f"  {x:7.3f}  pos={q:7.2f}  err={((q-round(q))*(60/bpmA/4)*1000):+5.1f}ms")

# phrase starts (every 16 beats from first onset)
for k in range(0, 12):
    print(k, "bar", k * 16, "t =", round(0.77 + k * 16 * 60 / bpmA, 2))
