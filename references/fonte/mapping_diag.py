import mido
from collections import defaultdict, Counter

path = r"C:\Users\sezar\Downloads\nagi-no-asukara_fonte-solo_fonte_solo.mid"
mid = mido.MidiFile(path)
TPQ = mid.ticks_per_beat  # 960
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
            on.setdefault(m.note, []).append((t, m.velocity))
        elif m.type == "note_off" or (m.type == "note_on" and m.velocity == 0):
            if on.get(m.note):
                st, vel = on[m.note].pop(0)
                notes.append((st, t - st, m.note, vel))
    return notes

notes = []
for tr in mid.tracks:
    notes.extend(collect(tr))
notes.sort(key=lambda x: (x[0], x[2]))

# G major scale degrees relative to G2=0
G_MAJOR_PC = {7: 0, 9: 1, 11: 2, 0: 3, 2: 4, 4: 5, 6: 6}
CUM = [0, 2, 4, 5, 7, 9, 11]
KEY_NAMES = ["G4","A4","B4","C5","D5","E5","F#5","G5","A5","B5","C6","D6","E6","F#6","G6"]

def diatonic_index(p):
    pc = p % 12
    if pc not in G_MAJOR_PC:
        return None
    deg = G_MAJOR_PC[pc]
    off = p - 43
    for octv in range(-5, 6):
        if 12 * octv + CUM[deg] == off:
            return octv * 7 + deg
    raise ValueError(p)

def fold_key(d):
    m = d + 7
    while m < 14: m += 7
    while m > 28: m -= 7
    return m - 14

# chromatic choices: map D# (pc 3) -> choose D or E based on context (set below)
CHROMATIC_MAP = {}  # midi pitch -> midi pitch to use
# default: D# -> D
def map_pitch(p):
    d = diatonic_index(p)
    if d is None:
        # snap down to D by default (D# -> D)
        return p - 1
    return p

ms_per_tick = 0.5 / TPQ * 1000.0

def key_of(p, override=None):
    if override is not None and p in override:
        p = override[p]
    d = diatonic_index(p)
    if d is None:
        # chromatic: D# (51, 63) -> D (down a semitone) by default
        p = p - 1
        d = diatonic_index(p)
    return fold_key(d)

# Build onset groups
groups = defaultdict(list)
for st, dur, p, vel in notes:
    groups[st].append((p, dur, vel))
onsets = sorted(groups)

# diagnostics with default chromatic (D#->D)
events = []  # (ms, key, orig pitch)
for st in onsets:
    ms = round(st * ms_per_tick)
    keys = {}
    for p, dur, vel in groups[st]:
        k = key_of(p)
        keys.setdefault(k, []).append(p)
    for k, ps in keys.items():
        events.append((ms, k, ps))
events.sort()

col = sum(1 for st in onsets if len(set(key_of(p) for p,_,_ in groups[st])) < len(groups[st]))
print("onsets with collision after mapping (incl. duplicates):", col)
for st in onsets:
    ks = [key_of(p) for p,_,_ in groups[st]]
    if len(set(ks)) < len(ks):
        print(f"  beat {st/TPQ:.2f}: " + " ".join(f"{pname(p)}->{KEY_NAMES[key_of(p)]}" for p,_,_ in groups[st]))

# repeated same key gaps
by_key = defaultdict(list)
for ms, k, ps in events:
    by_key[k].append(ms)
print("\nsmallest gaps between consecutive presses of the same key:")
allgaps = []
for k, ts in by_key.items():
    for a, b in zip(ts, ts[1:]):
        allgaps.append((b - a, k, a, b))
allgaps.sort()
for g, k, a, b in allgaps[:15]:
    print(f"  gap {g:5d} ms  key {k:2d} ({KEY_NAMES[k]})  at {a} ms / beat {a/500:.2f} -> {b} ms")

print("\nkey usage counts:")
print({KEY_NAMES[k]: len(ts) for k, ts in sorted(by_key.items())})
print("total events after dedupe:", len(events))

# print full mapped timeline (onset groups) beats -> keys, for manual inspection
print("\n=== mapped timeline (beat: key names) ===")
lines = []
for st in onsets:
    ks = sorted(set(key_of(p) for p,_,_ in groups[st]))
    lines.append(f"{st/TPQ:7.2f}: " + " ".join(f"{KEY_NAMES[k]:>3}" for k in ks) + "   | " + " ".join(pname(p) for p,_,_ in sorted(groups[st])))
for i in range(0, len(lines), 4):
    pass
for l in lines[130:]:
    print(l)
