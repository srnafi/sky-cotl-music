import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
src = sys.argv[3] if len(sys.argv) > 3 else "transcription_raw.json"
d = json.load(open(HERE / src, encoding="utf-8"))
notes = sorted(d["notes"], key=lambda n: (n["onset"], n["midi"]))
N = "C C# D D# E F F# G G# A A# B".split()


def nm(m):
    return N[m % 12] + str(m // 12 - 1)


t0 = 0.772
beat = 60 / 76
six = beat / 4
lo = float(sys.argv[1])
hi = float(sys.argv[2])
for n in notes:
    if not (lo <= n["onset"] < hi):
        continue
    q = (n["onset"] - t0) / six
    bar = int(q // 16)
    pos = q - bar * 16
    print(f"{n['onset']:7.3f}  bar{bar+1:02d} +{pos:5.2f}  {nm(n['midi']):4s} dur={n['offset']-n['onset']:5.2f} vel={n['velocity']:3d}  (qerr {((q-round(q))*six*1000):+5.0f}ms)")
