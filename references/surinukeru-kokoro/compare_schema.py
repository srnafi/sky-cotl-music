import json
from pathlib import Path

a = json.loads(Path(r"C:\Users\sezar\Documents\Default Project\fonte-sky-sheet\output\Fonte_SkyMusicNightly.json").read_text(encoding="utf-8"))
b = json.loads(Path(r"C:\Users\sezar\Documents\Default Project\surinukeru-kokoro-sky-sheet\output\Surinukeru_Kokoro_SkyMusicNightly.json").read_text(encoding="utf-8"))
sa, sb = a[0], b[0]
print("Fonte keys :", list(sa.keys()))
print("New keys   :", list(sb.keys()))
print("same key set:", set(sa) == set(sb))
for k in sa:
    print(f"  {k:<14} Fonte={type(sa[k]).__name__:<5} New={type(sb[k]).__name__:<5}  new value={str(sb[k])[:60]}")
print("note keys Fonte:", set().union(*(n.keys() for n in sa["songNotes"])))
print("note keys New  :", set().union(*(n.keys() for n in sb["songNotes"])))
# pitchLevel decode check like Nightly
PITCHES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
off = PITCHES.index(PITCHES[sb.get("pitchLevel", 0)])
idx = [int(n["key"].split("Key")[1]) for n in sb["songNotes"]]
print("pitch:", PITCHES[sb["pitchLevel"]], "offset", off, "key idx range", min(idx), max(idx), "n", len(idx))
# timing stats
import statistics
ts = sorted(set(n["time"] for n in sb["songNotes"]))
d = [b - a for a, b in zip(ts, ts[1:])]
print("onsets:", len(ts), "median gap ms:", statistics.median(d), "min gap ms:", min(d), "max gap ms:", max(d))
print("JSON size bytes:", Path(r"C:\Users\sezar\Documents\Default Project\surinukeru-kokoro-sky-sheet\output\Surinukeru_Kokoro_SkyMusicNightly.json").stat().st_size)
