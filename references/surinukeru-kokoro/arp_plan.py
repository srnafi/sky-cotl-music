"""Inspect 8th-note clusters of transcription_piano.json for bars 25-36 after -3 transposition."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
T0 = 0.772
BEAT = 60 / 76.0
BAR = 4 * BEAT
SIX = BAR / 16
NAMES = "C C# D D# E F F# G G# A A# B".split()
WHITE = {0, 2, 4, 5, 7, 9, 11}
PC_DEG = {0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6}
KEY_NAMES = ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5", "F5", "G5", "A5", "B5", "C6"]


def nm(m):
    return NAMES[m % 12] + str(m // 12 - 1)


def snap(p):
    while p % 12 not in WHITE:
        p -= 1
    return p


def deg(p):
    """diatonic degree absolute (C4=0 -> 0..)."""
    return (p // 12 - 5) * 7 + PC_DEG[p % 12]


def fold_key(p, lo=0, hi=14):
    d = deg(p)
    while d < lo:
        d += 7
    while d > hi:
        d -= 7
    return d


d = json.load(open(HERE / "transcription_piano.json", encoding="utf-8"))
notes = d["notes"] if isinstance(d, dict) else d
for b in range(25, 37):
    print(f"--- bar {b} ---")
    for k in range(8):
        tc = T0 + (b - 1) * BAR + k * 2 * SIX
        # window from half-8th before to halfway to next 8th
        lo_t = tc - 0.16
        hi_t = tc + 0.26
        cl = [n for n in notes if lo_t <= n["onset"] < hi_t]
        if not cl:
            print(f"  pos {k*2:2d}: -")
            continue
        cl.sort(key=lambda n: n["midi"])
        orig = " ".join(nm(n["midi"]) for n in cl)
        tr = [snap(n["midi"] - 3) for n in cl]
        trn = " ".join(nm(p) for p in tr)
        keys = sorted({fold_key(p) for p in tr})
        top = tr[-1]
        print(f"  pos {k*2:2d}: {orig:<42} -> {trn:<42} keys={keys} top={nm(top)}->key{fold_key(top)}")


