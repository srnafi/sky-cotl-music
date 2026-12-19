"""Print notes of a transcription json in a range of bars, one line per 16th slot.

Usage: python list_notes.py <json> <bar_lo> <bar_hi> [gap_s] [min_amp]
Shows grid position (16th), quantized pos, original onset, pitch names, and for BP amp/dur.
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
src = sys.argv[1]
bar_lo, bar_hi = int(sys.argv[2]), int(sys.argv[3])
gap = float(sys.argv[4]) if len(sys.argv) > 4 else 0.13
min_amp = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0

d = json.load(open(HERE / src, encoding="utf-8"))
notes = sorted(d["notes"], key=lambda n: (n["onset"], n["midi"]))
NAMES = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return NAMES[m % 12] + str(m // 12 - 1)


t0 = 0.772
six = (60 / 76.0) / 4
a = t0 + (bar_lo - 1) * 16 * six
b = t0 + bar_hi * 16 * six
sel = []
for n in notes:
    if not (a - 0.25 <= n["onset"] < b - 0.25):
        continue
    amp = n.get("amplitude", n.get("velocity", 100) / 127.0)
    if amp < min_amp:
        continue
    sel.append(n)

cur_bar = None
cluster = []
last = None


def flush():
    global cluster
    if not cluster:
        return
    bar = cluster[0]["_bar"]
    pos = cluster[0]["_pos"]
    q = round(pos)
    items = []
    for n in sorted(cluster, key=lambda x: x["midi"]):
        if "amplitude" in n:
            items.append(f"{nm(n['midi'])}({n['amplitude']:.2f},{n['offset'] - n['onset']:.2f})")
        else:
            items.append(f"{nm(n['midi'])}({n['velocity']},{n['offset'] - n['onset']:.2f})")
    print(f"  p{pos:5.2f} -> {q:2d}: " + " ".join(items))
    cluster = []


for n in sel:
    q = (n["onset"] - t0) / six
    bar = int(q // 16) + 1
    pos = q - (bar - 1) * 16
    n["_bar"], n["_pos"] = bar, pos
    if cur_bar is None or bar != cur_bar:
        flush()
        cur_bar = bar
        print(f"--- bar {bar} ---")
    if cluster and (n["onset"] - cluster[-1]["onset"] > gap):
        flush()
    cluster.append(n)
flush()
