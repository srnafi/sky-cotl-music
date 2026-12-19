import sys
from collections import Counter, defaultdict
import mido

path = r"C:\Users\sezar\Downloads\nagi-no-asukara_fonte-solo_fonte_solo.mid"
mid = mido.MidiFile(path)
names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

def pname(n):
    return f"{names[n % 12]}{n // 12 - 1}"

def collect(tr):
    t = 0
    on = {}
    notes = []
    for m in tr:
        t += m.time
        if m.type == "note_on" and m.velocity > 0:
            on.setdefault((m.channel, m.note), []).append((t, m.velocity))
        elif m.type == "note_off" or (m.type == "note_on" and m.velocity == 0):
            k = (m.channel, m.note)
            if on.get(k):
                st, vel = on[k].pop(0)
                notes.append((st, t - st, m.note, vel, m.channel))
    return notes

notes = []
for i, tr in enumerate(mid.tracks):
    ns = collect(tr)
    print(f"track {i}: {len(ns)} notes")
    notes.extend(ns)
notes.sort(key=lambda x: (x[0], x[2]))
tpq = mid.ticks_per_beat  # 960, tempo 500000us -> 0.5s/beat -> 1920 ticks/s ; 1 tick = 0.520833 ms
ms_per_tick = 0.5 / tpq * 1000.0
print("total", len(notes), "first onset ticks", notes[0][0], "last onset ticks", notes[-1][0], "last end", max(n[0]+n[1] for n in notes))
print("first onset ms", round(notes[0][0]*ms_per_tick, 1), "last offset ms", round(max(n[0]+n[1] for n in notes)*ms_per_tick, 1))

# per-pitch histogram
hist = Counter(n[2] for n in notes)
print("\npitch histogram:")
for p in sorted(hist):
    print(f"  {pname(p):>4} ({p}): {hist[p]:3d}  {ms_per_tick*0:.0f}")

# duration histogram (beats)
dur_beats = Counter(round((n[1] / tpq) * 4) / 4 for n in notes)
print("\nduration beats (rounded to 1/4):", sorted(dur_beats.items()))

# onset granularity: check distinct onset ticks mod grid
onsets = sorted(set(n[0] for n in notes))
print("distinct onsets:", len(onsets))
# check how close onsets are to 16th grid (240 ticks)
off = [min(o % 240, 240 - (o % 240)) for o in onsets]
print("max deviation from 16th grid (ticks):", max(off), "mean", sum(off)/len(off))

# chords: notes with same onset
by_on = defaultdict(list)
for n in notes:
    by_on[n[0]].append(n[2])
multi = sum(1 for v in by_on.values() if len(v) > 1)
print("onsets with >1 note:", multi, "of", len(by_on))
print("max polyphony:", max(len(v) for v in by_on.values()))

# Print first 80 events grouped by onset (in beats)
print("\nfirst 60 onset groups (beat: pitches):")
for o in onsets[:60]:
    print(f"  beat {o/tpq:6.2f} ({(o*ms_per_tick)/1000:6.2f}s): " + " ".join(pname(p) for p in sorted(by_on[o])))

# per 10s section pitch ranges
print("\npitch range by 10s windows:")
for start in range(0, 170, 10):
    ps = [n[2] for n in notes if start*1000 <= n[0]*ms_per_tick < (start+10)*1000]
    if ps:
        print(f"  {start:3d}-{start+10:3d}s: n={len(ps):3d} min={pname(min(ps))} max={pname(max(ps))}")

# top note (melody) sequence per onset
print("\ntop voice (highest note of each onset), first 100:")
seq = []
for o in onsets:
    top = max(by_on[o])
    seq.append((round(o/tpq, 2), pname(top), len(by_on[o])))
for i in range(0, 100, 6):
    print("   ", "  ".join(f"{pt}:{nm}" + (f"(x{c})" if c > 1 else "") for pt, nm, c in seq[i:i+6]))
