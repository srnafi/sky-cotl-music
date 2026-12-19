import mido, sys
from collections import defaultdict

path = r"C:\Users\sezar\Downloads\nagi-no-asukara_fonte-solo_fonte_solo.mid"
mid = mido.MidiFile(path)
TPQ = mid.ticks_per_beat
names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
def pname(n): return f"{names[n % 12]}{n // 12 - 1}"

def collect(tr):
    t = 0; on = {}; out = []
    for m in tr:
        t += m.time
        if m.type == "note_on" and m.velocity > 0:
            on.setdefault(m.note, []).append(t)
        elif m.type == "note_off" or (m.type == "note_on" and m.velocity == 0):
            if on.get(m.note):
                st = on[m.note].pop(0)
                out.append((st, t - st, m.note))
    return out

notes = []
for tr in mid.tracks:
    notes.extend(collect(tr))
notes.sort()

ranges = [(float(a), float(b)) for a, b in zip(sys.argv[1::2], sys.argv[2::2])]
groups = defaultdict(list)
for st, dur, p in notes:
    groups[st].append((p, dur))
for st in sorted(groups):
    b = st / TPQ
    if any(lo <= b <= hi for lo, hi in ranges):
        items = sorted(groups[st])
        print(f"beat {b:7.2f} ({(st*0.5/TPQ)*1000:8.0f} ms, off-grid {st % 240:3d}): " +
              "  ".join(f"{pname(p):>4}(dur {d/TPQ:.2f})" for p, d in items))
