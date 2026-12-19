"""Compact per-8th cluster table for bars 25-36 after -3 transposition + chromatic snap."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
T0 = 0.772
BEAT = 60 / 76.0
BAR = 4 * BEAT
SIX = BAR / 16
NAMES = "C C# D D# E F F# G G# A A# B".split()
WHITE = {0, 2, 4, 5, 7, 9, 11}


def nm(m):
    return NAMES[m % 12] + str(m // 12 - 1)


def snap(p):
    while p % 12 not in WHITE:
        p -= 1
    return p


d = json.load(open(HERE / "transcription_piano.json", encoding="utf-8"))
notes = d["notes"]
for b in range(25, 37):
    print(f"--- bar {b} (t={T0 + (b - 1) * BAR:.2f}) ---")
    for k in range(8):
        tc = T0 + (b - 1) * BAR + k * 2 * SIX
        lo_t = tc - 0.16
        hi_t = tc + 0.26
        cl = [n for n in notes if lo_t <= n["onset"] < hi_t]
        if not cl:
            print(f"  p{k*2:2d}: -")
            continue
        tr = sorted({snap(n["midi"] - 3) for n in cl})
        orig = sorted({n["midi"] for n in cl})
        print(f"  p{k*2:2d}: orig {','.join(nm(m) for m in orig):<46} -> {','.join(nm(m) for m in tr)}")
