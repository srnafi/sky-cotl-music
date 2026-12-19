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

# G major scale pitch classes: G A B C D E F#  -> semitone offsets from G: 0 2 4 5 7 9 11
G_MAJOR_PC = {7: 0, 9: 1, 11: 2, 0: 3, 2: 4, 4: 5, 6: 6}  # pitch class -> degree (0..6)

def diatonic_index(midi_pitch):
    """Index on the G-major diatonic scale with G2 (43) = 0. Returns None if not diatonic."""
    pc = midi_pitch % 12
    if pc not in G_MAJOR_PC:
        return None
    deg = G_MAJOR_PC[pc]
    # find the G2-relative octave: note = G2 + 7*oct + scale semitone offset
    off = midi_pitch - 43
    # scale semitones relative to G: deg -> cumulative
    cum = [0, 2, 4, 5, 7, 9, 11]
    # try octave candidates
    for octv in range(-5, 6):
        if 12 * octv + cum[deg] == off:
            return octv * 7 + deg
    raise ValueError

# check all distinct pitches
distinct = sorted(set(n[2] for n in notes))
print("distinct pitches -> diatonic index / key (with +7 transpose, fold to window 14..28):")
for p in distinct:
    d = diatonic_index(p)
    if d is None:
        print(f"  {pname(p):>4} ({p}): CHROMATIC")
        continue
    m = d + 7
    while m < 14: m += 7
    while m > 28: m -= 7
    key = m - 14
    keyname = pname(43 + 12 * (key // 7) + [0,2,4,5,7,9,11][key % 7])  # note at that key when pitch=G
    print(f"  {pname(p):>4} ({p}): d={d:3d} -> m={m:2d} -> key {key:2d} (sounds {keyname})")

# contexts of chromatic notes
print("\nchromatic note contexts:")
for i, (st, dur, p, vel) in enumerate(notes):
    if diatonic_index(p) is None:
        t = st / TPQ
        lo = max(0, i - 4); hi = min(len(notes), i + 5)
        ctx = []
        for j in range(lo, hi):
            st2, _, p2, _ = notes[j]
            mark = "*" if j == i else ""
            ctx.append(f"{st2/TPQ:.2f}:{pname(p2)}{mark}")
        print(f"  beat {t:.2f}  {pname(p)} dur={dur/TPQ:.2f}  | " + " ".join(ctx))
