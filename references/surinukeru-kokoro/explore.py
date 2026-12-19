import json
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
d = json.load(open(HERE / "transcription_raw.json", encoding="utf-8"))
notes = sorted(d["notes"], key=lambda n: (n["onset"], n["midi"]))
N = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return N[m % 12] + str(m // 12 - 1)


clusters = []
for n in notes:
    if clusters and n["onset"] - clusters[-1][0]["onset"] < 0.06:
        clusters[-1].append(n)
    else:
        clusters.append([n])
print("notes", len(notes), "clusters", len(clusters))
lo, hi = int(sys.argv[1]) if len(sys.argv) > 1 else 0, int(sys.argv[2]) if len(sys.argv) > 2 else 140
for i, c in enumerate(clusters[lo:hi], start=lo):
    t = c[0]["onset"]
    s = " ".join(f"{nm(n['midi'])}({n['velocity']})" for n in sorted(c, key=lambda x: x["midi"]))
    print(f"{i:3d} {t:7.2f}  {s}")

# chroma per section from note events
print("\nPer-10s pitch-class counts (from transcription):")
for s in range(0, 130, 10):
    pc = Counter()
    for n in notes:
        if s <= n["onset"] < s + 10:
            pc[N[n["midi"] % 12]] += 1
    print(f"{s:3d}-{s+10:3d}:", " ".join(f"{k}{pc[k]}" for k in N if pc[k]))
