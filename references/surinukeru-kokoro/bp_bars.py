import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
src = sys.argv[1] if len(sys.argv) > 1 else "bp_other.json"
bar_lo = int(sys.argv[2]) if len(sys.argv) > 2 else 1
bar_hi = int(sys.argv[3]) if len(sys.argv) > 3 else 41
gap = float(sys.argv[4]) if len(sys.argv) > 4 else 0.06
min_amp = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0

d = json.load(open(HERE / src, encoding="utf-8"))
notes = sorted(d["notes"], key=lambda n: (n["onset"], n["midi"]))
N = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return N[m % 12] + str(m // 12 - 1)


t0 = 0.772
beat = 60 / 76.0
six = beat / 4

clusters = []
for n in notes:
    amp = n.get("amplitude", n.get("velocity", 100) / 127.0)
    if amp < min_amp:
        continue
    if clusters and n["onset"] - clusters[-1][0]["onset"] < gap:
        clusters[-1].append(n)
    else:
        clusters.append([n])

cur_bar = None
for c in clusters:
    onset = c[0]["onset"]
    q = (onset - t0) / six
    bar = int(q // 16) + 1
    if bar < bar_lo or bar > bar_hi:
        continue
    pos = q - (bar - 1) * 16
    if bar != cur_bar:
        print(f"--- bar {bar} ---")
        cur_bar = bar
    items = []
    for n in sorted(c, key=lambda x: x["midi"]):
        dur = n["offset"] - n["onset"]
        amp = n.get("amplitude", n.get("velocity", 100) / 127.0)
        items.append(f"{nm(n['midi'])}({amp:.2f},{dur:.2f})")
    print(f"  b{pos:5.2f} t={onset:7.3f}  " + " ".join(items))
