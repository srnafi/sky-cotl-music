"""Print raw notes (exact onset, name, vel/amp, dur) in a time range.

Usage: python raw_notes.py <json> <t0> <t1> [min_amp]
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
src = sys.argv[1]
t0, t1 = float(sys.argv[2]), float(sys.argv[3])
min_amp = float(sys.argv[4]) if len(sys.argv) > 4 else 0.0
d = json.load(open(HERE / src, encoding="utf-8"))
N = "C C# D D# E F F# G G# A A# B".split()
SIX = (60 / 76.0) / 4
T0 = 0.772
for n in sorted(d["notes"], key=lambda n: (n["onset"], n["midi"])):
    amp = n.get("amplitude", n.get("velocity", 100) / 127.0)
    if amp < min_amp or not (t0 <= n["onset"] < t1):
        continue
    q = (n["onset"] - T0) / SIX
    bar = int(q // 16) + 1
    pos = q - (bar - 1) * 16
    print(f"{n['onset']:7.3f}  bar{bar:2d} p{pos:5.2f}  {N[n['midi'] % 12]}{n['midi'] // 12 - 1:<2d} a={amp:.2f} d={n['offset'] - n['onset']:.2f}")
