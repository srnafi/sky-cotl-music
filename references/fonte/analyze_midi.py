import sys
from collections import Counter
import mido

path = sys.argv[1] if len(sys.argv) > 1 else r"C:\Users\sezar\Downloads\nagi-no-asukara_fonte-solo_fonte_solo.mid"
mid = mido.MidiFile(path)
print("type", mid.type, "ticks_per_beat", mid.ticks_per_beat, "length_s", round(mid.length, 2))
for i, tr in enumerate(mid.tracks):
    notes = [m for m in tr if m.type == "note_on" and m.velocity > 0]
    print(f"track {i}: name={tr.name!r} msgs={len(tr)} notes={len(notes)}")
    for m in tr:
        if m.type in ("set_tempo", "time_signature", "key_signature", "smpte_offset", "midi_port", "program_change"):
            print("   ", m)
allnotes = []
for tr in mid.tracks:
    t = 0
    for m in tr:
        t += m.time
        if m.type == "note_on" and m.velocity > 0:
            allnotes.append((t, m.note, m.velocity, m.channel))
print("total notes", len(allnotes))
notes_only = [n[1] for n in allnotes]
print("pitch range", min(notes_only), max(notes_only))
print("channels", Counter(n[3] for n in allnotes))
names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
print("lowest", names[min(notes_only) % 12] + str(min(notes_only) // 12 - 1),
      "highest", names[max(notes_only) % 12] + str(max(notes_only) // 12 - 1))
print("pitch classes", Counter(names[n % 12] for n in notes_only).most_common())
print("distinct pitches", len(set(notes_only)))
print(sorted(set(notes_only)))
print("velocity range", min(n[2] for n in allnotes), max(n[2] for n in allnotes))
