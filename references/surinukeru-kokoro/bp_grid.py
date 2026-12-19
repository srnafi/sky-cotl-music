"""ASCII roll of Basic Pitch notes for bars lo..hi.

Usage: python bp_grid.py <json> <bar_lo> <bar_hi> [lo_midi] [hi_midi] [min_amp]
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
src = sys.argv[1]
bar_lo, bar_hi = int(sys.argv[2]), int(sys.argv[3])
lo = int(sys.argv[4]) if len(sys.argv) > 4 else 59
hi = int(sys.argv[5]) if len(sys.argv) > 5 else 79
min_amp = float(sys.argv[6]) if len(sys.argv) > 6 else 0.12

d = json.load(open(HERE / src, encoding="utf-8"))
NAMES = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return NAMES[m % 12] + str(m // 12 - 1)


t0 = 0.772
six = (60 / 76.0) / 4
slots = (bar_hi - bar_lo + 1) * 16
grid = [[0.0] * slots for _ in range(hi - lo + 1)]
for n in d["notes"]:
    amp = n.get("amplitude", 0.5)
    if amp < min_amp:
        continue
    p = n["midi"]
    if not (lo <= p <= hi):
        continue
    s0 = int(round((n["onset"] - t0) / six))
    s1 = int(round((n["offset"] - t0) / six))
    if s1 <= s0:
        s1 = s0 + 1
    a = (bar_lo - 1) * 16
    b = bar_hi * 16
    for s in range(max(s0, a), min(s1, b) + 1):
        # decay weight slightly toward note end
        w = amp * (1.0 - 0.25 * (s - s0) / max(1, s1 - s0))
        col = s - a
        if col < slots:
            grid[p - lo][col] = max(grid[p - lo][col], w)

CH = " .:-=+*#%@"
for bar in range(bar_lo, bar_hi + 1):
    print(f"--- bar {bar} ---")
    base = (bar - bar_lo) * 16
    print("        " + "".join(f"{k % 10}" for k in range(16)) + "   (16th pos)")
    for i in range(hi - lo, -1, -1):
        row = grid[i][base:base + 16]
        if max(row) <= 0:
            continue
        line = ""
        for v in row:
            if v <= 0:
                line += " "
            else:
                idx = min(len(CH) - 1, 1 + int(v / 0.65 * (len(CH) - 2)))
                line += CH[idx]
        print(f"{nm(lo + i):>4} {i + lo:3d} {line}")
