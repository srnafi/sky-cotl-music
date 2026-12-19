"""Build the Sky Music Nightly sheet for "Surinukeru Kokoro" (Nagi no Asukara OST).

Hand-voiced 15-key arrangement transcribed from the MP3 itself:
  bars  1-8   solo piano intro (as detected, white keys)
  bars  9-16  strings section (calm pad -> melodic line)
  bars 17-24  piano lead + string fill (A minor, white keys)
  bars 25-36  arpeggio section, original C-minor material transposed -3 semitones
              into A minor white keys (Chromatic tones rounded to chord tones)
  bars 37-42  ending: Fmaj9 -> G6/9 -> Am11 -> Am (transposed -3, white keys)

Outputs (in ./output):
  Surinukeru_Kokoro_SkyMusicNightly.json   Nightly legacy "oldSky" JSON
  Surinukeru_Kokoro_readable_sheet.txt     human-readable practice sheet
"""
from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE / "output"

SONG_NAME = "Surinukeru Kokoro (Nagi no Asukara OST)"
SONG_AUTHOR = "Yoshiaki Dewa"
BPM = 76

KEY_NAMES = [
    "C4", "D4", "E4", "F4", "G4",
    "A4", "B4", "C5", "D5", "E5",
    "F5", "G5", "A5", "B5", "C6",
]
NUM_KEYS = 15
SIXTEENTH = (60.0 / BPM) / 4.0  # 0.197368 s


def tms(bar: int, pos: float) -> int:
    """Milliseconds from song start (bar 1, 16th 0 = 0 ms)."""
    return int(round(((bar - 1) * 16 + pos) * SIXTEENTH * 1000.0))


LAYOUT: list[tuple[int, float, list[int], str]] = []


def add(bar: int, pos: float, keys, note: str = "") -> None:
    LAYOUT.append((bar, pos, list(keys), note))


# ---------------------------------------------------------------------------
# Bars 1-8: solo piano intro
# ---------------------------------------------------------------------------
add(1, 0, [2, 5, 7, 12], "Am + A5"); add(1, 8, [2, 4, 6, 9], "Em + E5")
add(2, 4, [9], "E5"); add(2, 8, [0, 3, 5], "F")
add(3, 4, [9], "E5"); add(3, 8, [4, 6, 8], "G"); add(3, 12, [9], "E5")
add(4, 0, [0, 2, 4, 7], "C")
add(5, 0, [2, 5, 7, 12], "Am + A5"); add(5, 8, [2, 4, 6, 9], "Em + E5")
add(6, 4, [9], "E5"); add(6, 8, [0, 3, 5, 12], "F + soft A5")
add(7, 4, [9], "E5"); add(7, 8, [4, 6, 8], "G"); add(7, 12, [9], "E5")
add(8, 0, [0, 2, 4, 7], "C")

# ---------------------------------------------------------------------------
# Bars 9-16: strings
# ---------------------------------------------------------------------------
add(9, 0, [3, 5, 7, 9], "Fmaj7"); add(9, 8, [5, 7, 9], "Fmaj7"); add(9, 12, [8], "D")
add(10, 0, [4, 6, 9, 12], "G6/Em7"); add(10, 8, [6, 8, 9, 12], "G6/Em7")
add(11, 0, [5, 7, 9, 11], "Am7"); add(11, 8, [7, 9, 11, 12], "Am7")
add(12, 0, [2, 4, 6, 8], "Em7"); add(12, 8, [1, 2, 4, 6], "Em7")
add(13, 0, [3, 5, 7, 9], "Fmaj7"); add(13, 8, [4, 6], "G B"); add(13, 14, [7], "C pickup")
add(14, 0, [4, 6, 8, 9], "G6"); add(14, 2, [5], "A"); add(14, 4, [8], "D")
add(14, 10, [7], "C"); add(14, 12, [6], "B"); add(14, 14, [7], "C")
add(15, 0, [5, 7, 9, 13], "Am add9"); add(15, 8, [4, 6], "G B"); add(15, 14, [7], "C pickup")
add(16, 0, [2, 4, 6, 8], "Em7"); add(16, 8, [1, 2, 4, 6], "Em7"); add(16, 14, [2, 4], "E G pickup")

# ---------------------------------------------------------------------------
# Bars 17-24: piano lead + string fill
# ---------------------------------------------------------------------------
add(17, 0, [3, 5, 7, 9], "Fmaj7"); add(17, 2, [0], "C pickup"); add(17, 4, [0, 3, 5], "F")
add(17, 8, [0, 4, 6, 7], "Cmaj7"); add(17, 10, [3, 5], "F A"); add(17, 12, [2, 7], "E C")
add(17, 14, [1, 4], "D G")
add(18, 0, [2, 4, 5, 8], "Gsus2/Em7"); add(18, 2, [2, 4], "E G"); add(18, 4, [2, 5], "E A")
add(18, 6, [4, 6], "G B"); add(18, 8, [2, 4, 6], "Em"); add(18, 10, [2, 6], "E B")
add(18, 12, [1, 4, 6], "G/D"); add(18, 14, [0, 2, 6], "Cmaj7")
add(19, 0, [0, 2, 5, 7], "Am"); add(19, 2, [1, 5], "D A"); add(19, 4, [5, 7], "A C")
add(19, 6, [2, 6], "E B"); add(19, 8, [5, 7, 9, 12], "Am arpeggio"); add(19, 10, [0, 2], "C E")
add(19, 12, [1, 4], "D G"); add(19, 14, [5, 7], "A C")
add(20, 0, [4, 6, 9, 12], "Am9 (G B E A)"); add(20, 2, [2, 4], "E G"); add(20, 4, [4, 6], "G B")
add(20, 6, [2, 6], "E B"); add(20, 8, [2, 4, 7], "C/E + C5"); add(20, 10, [1, 4], "D G")
add(20, 12, [0, 4, 7], "C + C5"); add(20, 14, [1, 4, 6], "G/D")
add(21, 0, [0, 3, 5, 9], "Fmaj7"); add(21, 2, [2, 5], "E A"); add(21, 4, [3, 5], "F A")
add(21, 6, [2, 4], "E G"); add(21, 8, [0, 4, 7], "C/G"); add(21, 10, [4, 6], "G B")
add(21, 12, [2, 6], "E B"); add(21, 14, [0, 5], "C A")
add(22, 0, [4, 5, 8, 12], "Gsus2"); add(22, 2, [2, 7], "E C"); add(22, 4, [5, 8], "A D")
add(22, 6, [4, 7], "G C"); add(22, 8, [4, 6, 8, 11], "G"); add(22, 10, [1, 4, 7], "Gsus4 + C5")
add(22, 12, [0, 2, 6], "Cmaj7 + B4"); add(22, 14, [1, 7], "Gsus4")
add(23, 0, [2, 5, 7, 12], "Am"); add(23, 2, [4, 6], "G B"); add(23, 4, [0, 2], "C E")
add(23, 6, [4, 6], "G B"); add(23, 8, [0, 5, 9, 12], "Am arpeggio"); add(23, 10, [2, 6], "E B")
add(23, 12, [2, 4, 6], "Em"); add(23, 14, [1, 4, 6], "G/D")
add(24, 0, [2, 4, 6, 8], "Em7"); add(24, 2, [1, 4, 6], "D G B"); add(24, 4, [2, 4, 6], "Em")
add(24, 6, [1, 4, 8], "D G D"); add(24, 8, [2, 4, 6], "Em"); add(24, 10, [2, 6, 8], "E B D")
add(24, 12, [2, 4, 6, 8], "Em7"); add(24, 14, [1, 4, 6, 8], "G/D")

# ---------------------------------------------------------------------------
# Bars 25-36: arpeggio section, original C minor material transposed -3 -> A minor
# ---------------------------------------------------------------------------
# bar 25  Dm  (orig F)
add(25, 0, [1, 3, 5, 8], "Dm"); add(25, 2, [1, 3, 5, 7], "Dm7"); add(25, 4, [1, 3, 5, 8], "Dm")
add(25, 6, [3, 5, 7, 10], "Dm7/F"); add(25, 8, [1, 3, 5, 9], "Dm add9")
add(25, 10, [1, 5, 7, 10], "Dm7"); add(25, 12, [1, 3, 5, 8], "Dm"); add(25, 14, [3, 5, 7, 8], "Dm7")
# bar 26  Em  (orig G; G# -> G minor 3rd, F# -> G)
add(26, 0, [4], "G pickup"); add(26, 2, [2, 4, 5], "Em add11"); add(26, 4, [2, 4, 6, 9], "Em")
add(26, 6, [2, 4, 6], "Em"); add(26, 8, [2, 4, 6, 8], "Em7"); add(26, 10, [2, 4, 6], "Em")
add(26, 12, [2, 4, 5, 9], "Em add11"); add(26, 14, [2, 4, 6], "Em")
# bar 27  C  (orig Eb)
add(27, 0, [0, 2, 4, 7], "C"); add(27, 2, [0, 3, 5, 7], "F/C"); add(27, 4, [0, 2, 4, 7], "C")
add(27, 6, [0, 3, 4, 7], "Csus4"); add(27, 8, [0, 3, 5, 7], "F/C"); add(27, 10, [0, 2, 4, 7], "C")
add(27, 12, [3, 5, 7, 10], "F"); add(27, 14, [0, 3, 4, 7], "Csus4")
# bar 28  C/G  (orig Eb/Bb)
add(28, 0, [0, 4, 7, 11], "C/G"); add(28, 2, [0, 3, 4, 7], "Csus4"); add(28, 4, [0, 3, 4, 6], "G7sus4/C")
add(28, 6, [0, 4, 7, 11], "C/G"); add(28, 8, [0, 4, 7, 11], "C/G"); add(28, 10, [2, 4, 7, 11], "C/G + E")
add(28, 12, [0, 3, 4, 7], "Csus4"); add(28, 14, [0, 4, 7], "C/G")
# bar 29  F  (orig Ab)
add(29, 0, [3, 5, 7, 10], "F"); add(29, 2, [0, 3, 5, 7], "F/C"); add(29, 4, [0, 3, 5, 10], "F")
add(29, 6, [0, 3, 5, 7], "F/C"); add(29, 8, [0, 3, 5, 11], "F add9"); add(29, 10, [0, 3, 5, 10], "F")
add(29, 12, [0, 3, 5, 8], "F6"); add(29, 14, [3, 5, 7, 10], "F")
# bar 30  G  (orig Bb)
add(30, 0, [4, 5, 8, 11], "G add9"); add(30, 2, [4, 6, 8, 12], "G add9"); add(30, 4, [4, 6, 8, 11], "G")
add(30, 6, [1, 4, 5, 8], "Gsus2/D"); add(30, 8, [1, 4, 6, 8], "G/D"); add(30, 10, [0, 5, 8, 11], "Gsus4")
add(30, 12, [4, 6, 8, 11], "G"); add(30, 14, [4, 6, 8, 12], "G add9")
# bar 31  Am  (orig Cm)
add(31, 0, [2, 5, 7, 12], "Am"); add(31, 2, [2, 5, 7, 9], "Am"); add(31, 4, [0, 2, 5, 8], "Am add11")
add(31, 6, [2, 5, 7, 9], "Am"); add(31, 8, [5, 7, 9, 12], "Am"); add(31, 10, [2, 5, 7], "Am")
add(31, 12, [2, 5, 8, 9], "Asus4"); add(31, 14, [2, 5, 7, 9], "Am")
# bar 32  Am/G  (orig Cm/G)
add(32, 0, [2, 5, 6, 8], "Am9 (E A B D)"); add(32, 2, [2, 5, 7, 9], "Am"); add(32, 4, [2, 5, 8, 12], "Asus4")
add(32, 6, [2, 5, 6, 8], "Am9"); add(32, 8, [5, 6, 8, 9], "A B D E"); add(32, 10, [2, 5, 6, 8], "Am9")
add(32, 12, [4, 5, 7, 12], "Am7/G"); add(32, 14, [2, 5, 7, 9], "Am")
# bar 33  F  (orig Ab)
add(33, 0, [3, 5, 7, 10], "F"); add(33, 2, [0, 3, 5, 7], "F/C"); add(33, 4, [0, 3, 5, 10], "F")
add(33, 6, [0, 3, 5, 7], "F/C"); add(33, 8, [3, 5, 7, 10], "F"); add(33, 10, [0, 3, 5, 7], "F/C")
add(33, 12, [0, 3, 5, 8], "F6"); add(33, 14, [0, 3, 5, 11], "F add9")
# bar 34  G  (orig Bb)
add(34, 0, [4, 6, 8, 11], "G"); add(34, 2, [0, 5, 8, 11], "Gsus4"); add(34, 4, [4, 6, 8, 12], "G add9")
add(34, 6, [4, 5, 8, 11], "G add9"); add(34, 8, [4, 6, 8, 11], "G"); add(34, 10, [1, 4, 5, 8], "Gsus2/D")
add(34, 12, [4, 6, 8, 12], "G add9"); add(34, 14, [4, 5, 8, 11], "G add9")
# bar 35  Am  (orig Cm)
add(35, 0, [2, 5, 7, 12], "Am"); add(35, 2, [5, 7, 9, 12], "Am"); add(35, 4, [0, 5, 8, 9], "Am add11")
add(35, 6, [2, 5, 7, 9], "Am"); add(35, 8, [5, 7, 9, 12], "Am"); add(35, 10, [2, 5, 7, 9], "Am")
add(35, 12, [4, 5, 7, 12], "Am7"); add(35, 14, [2, 5, 7, 12], "Am")
# bar 36  Em  (orig G7sus -> Em)
add(36, 0, [2, 5, 8, 11], "Em11"); add(36, 2, [2, 5, 9], "E A E"); add(36, 4, [2, 5, 8, 12], "Asus4/E")
add(36, 6, [2, 4, 5, 9], "Em add11"); add(36, 8, [2, 4, 6, 9], "Em"); add(36, 10, [2, 4, 5, 9], "Em add11")
add(36, 12, [2, 4, 6, 9], "Em"); add(36, 14, [2, 4, 6], "Em")

# ---------------------------------------------------------------------------
# Bars 37-42: ending  Fmaj9 -> G6/9 -> Am11 -> Am  (transposed -3 from Ab/Bb/Cm)
# ---------------------------------------------------------------------------
add(37, 0, [0, 3, 5, 9], "Fmaj7"); add(37, 2, [3, 5, 7, 9], "Fmaj7"); add(37, 4, [1, 4, 5, 9], "F6/9")
add(37, 6, [0, 3, 5, 9], "Fmaj7"); add(37, 8, [3, 5, 7, 9], "Fmaj7"); add(37, 10, [1, 4, 5, 9], "F6/9")
add(37, 12, [0, 3, 5, 7], "F/C"); add(37, 14, [3, 5, 7, 9], "Fmaj7")
add(38, 0, [4, 6, 9, 12], "G6/9"); add(38, 2, [1, 4, 6, 9], "G6/9/D"); add(38, 4, [4, 6, 8, 12], "G add9")
add(38, 6, [1, 4, 5, 9], "G6/9"); add(38, 8, [4, 6, 9, 12], "G6/9"); add(38, 10, [1, 4, 6, 9], "G6/9/D")
add(38, 12, [4, 6, 8, 12], "G add9"); add(38, 14, [2, 5, 8, 9], "Asus4 (E A D E)")
add(39, 0, [0, 5, 8, 11], "Am11"); add(39, 2, [2, 5, 6, 8], "Am9 (E A B D)"); add(39, 4, [4, 5, 7, 12], "Am7")
add(39, 6, [0, 5, 8, 11], "Am11"); add(39, 8, [2, 5, 6, 8], "Am9 (E A B D)"); add(39, 10, [5, 7, 8, 11], "Am11")
add(39, 12, [2, 5, 7, 11], "Am7"); add(39, 14, [5, 7, 9, 12], "Am")
add(40, 0, [2, 5, 7, 12], "Am"); add(40, 2, [5, 7, 8, 11], "Am11"); add(40, 4, [5, 7, 9, 12], "Am")
add(40, 6, [5, 7, 8, 11], "Am11"); add(40, 8, [2, 5, 7, 12], "Am"); add(40, 10, [2, 5, 8, 12], "Asus4")
add(40, 12, [5, 7, 8, 11], "Am11"); add(40, 14, [2, 5, 7, 12], "Am")
add(41, 0, [5, 7, 8, 11], "Am11"); add(41, 4, [2, 5, 7, 12], "Am"); add(41, 8, [5, 7, 8, 11], "Am11")
add(41, 12, [0, 5, 7, 12], "Am")
add(42, 0, [5, 7, 9, 12], "Am (final)")


# ---------------------------------------------------------------------------
def build():
    seen: set[tuple[int, int]] = set()
    events: list[dict] = []
    grid_rows: list[tuple[int, float, list[int]]] = []
    for bar, pos, keys in sorted((b, p, k) for b, p, k, _ in LAYOUT):
        assert 0 <= pos < 16, (bar, pos)
        assert len(set(keys)) == len(keys), (bar, pos, keys)
        assert 1 <= len(keys) <= 4, (bar, pos, keys)
        for k in keys:
            assert 0 <= k < NUM_KEYS, (bar, pos, k)
        t = tms(bar, pos)
        placed = []
        for k in sorted(keys):
            if (t, k) in seen:
                continue
            seen.add((t, k))
            events.append({"time": t, "key": f"1Key{k}"})
            placed.append(k)
        if placed:
            grid_rows.append((bar, pos, placed))
    events.sort(key=lambda e: (e["time"], int(e["key"].split("Key")[1])))
    return events, grid_rows


def write_outputs(events: list[dict], grid_rows):
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    payload = [{
        "name": SONG_NAME,
        "author": SONG_AUTHOR,
        "transcribedBy": "",
        "bpm": BPM,
        "bitsPerPage": 16,
        "isEncrypted": False,
        "songNotes": events,
        "isComposed": False,
        "pitchLevel": 0,
    }]
    jpath = OUT_DIR / "Surinukeru_Kokoro_SkyMusicNightly.json"
    jpath.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # readable practice sheet
    lines: list[str] = []
    lines.append(SONG_NAME)
    lines.append(f"Sky COTL 15-key sheet  |  {BPM} BPM, 4/4  |  {len(events)} note presses")
    lines.append("")
    lines.append("Note names are the notes the Sky instrument sounds on a C-tuned harp.")
    lines.append("A few passages are transposed down 3 semitones into A minor so the whole")
    lines.append("song sits on the white keys (C4..C6).")
    lines.append("")
    lines.append("Key index (0-14) -> sounding note:")
    for row in range(3):
        lines.append("   " + "   ".join(f"{k:>2} = {KEY_NAMES[k]:<2}" for k in range(row * 5, row * 5 + 5)))
    lines.append("")
    lines.append("Format: 16th-position (1 beat = 4 sixteenths)   notes (+ joins a chord)")
    lines.append("")
    by_bar: dict[int, list[tuple[float, list[int]]]] = defaultdict(list)
    for bar, pos, keys in grid_rows:
        by_bar[bar].append((pos, keys))

    def bar_line(bar: int, parts: list[str]) -> str:
        return f"Bar {bar:02d} | " + " | ".join(parts) + " |"

    cur: list[str] = []
    last_bar = max(by_bar)
    for bar in range(1, last_bar + 1):
        items = by_bar.get(bar, [])
        if not items:
            if cur:
                lines.append(cur[0] if len(cur) == 1 else cur[0])
                cur = []
            continue
        parts = [f"{pos:4.1f} " + "+".join(KEY_NAMES[k] for k in keys) for pos, keys in items]
        text = bar_line(bar, parts)
        if len(text) <= 150:
            lines.append(text)
        else:
            # split long bars over two lines
            lines.append(bar_line(bar, parts[: len(parts) // 2]))
            lines.append(" " * 7 + "| " + " | ".join(parts[len(parts) // 2:]) + " |")
    tfile = OUT_DIR / "Surinukeru_Kokoro_readable_sheet.txt"
    tfile.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return jpath, tfile


def validate(jpath: Path):
    data = json.loads(jpath.read_text(encoding="utf-8"))
    assert isinstance(data, list) and len(data) == 1
    song = data[0]
    for k in ["name", "author", "transcribedBy", "bpm", "bitsPerPage", "isEncrypted", "songNotes", "isComposed", "pitchLevel"]:
        assert k in song, k
    assert "data" not in song and "type" not in song
    assert song["bpm"] == 76 and song["bitsPerPage"] == 16
    assert song["isComposed"] is False and song["isEncrypted"] is False and song["pitchLevel"] == 0
    sn = song["songNotes"]
    keys = {n["key"] for n in sn}
    assert keys <= {f"1Key{i}" for i in range(15)}, sorted(keys)
    times = [n["time"] for n in sn]
    assert all(isinstance(t, int) for t in times)
    assert times == sorted(times) and times[0] == 0
    assert len({(n["time"], n["key"]) for n in sn}) == len(sn)
    by_t = defaultdict(list)
    for n in sn:
        by_t[n["time"]].append(int(n["key"].split("Key")[1]))
    max_chord = max(len(v) for v in by_t.values())
    assert max_chord <= 4, max_chord
    # no triple-adjacent clusters inside a chord (e.g. A4-B4-C5)
    bad = []
    for t, ks in by_t.items():
        s = sorted(ks)
        for i in range(len(s) - 2):
            if s[i + 1] == s[i] + 1 and s[i + 2] == s[i] + 2:
                bad.append((t, s))
    print(f"VALID JSON: {len(sn)} events, {len(by_t)} onsets, max chord {max_chord}, "
          f"first={times[0]} ms, last={times[-1]} ms ({times[-1]/1000:.1f} s)")
    print(f"triple-adjacent clusters: {len(bad)}", bad[:5])


def report(grid_rows, events):
    counts = defaultdict(int)
    for e in events:
        counts[int(e["key"].split("Key")[1])] += 1
    print("Key usage:")
    for k in range(NUM_KEYS):
        bar = "#" * (counts[k] // 4)
        print(f"  key {k:2d} {KEY_NAMES[k]:<2}: {counts[k]:3d} {bar}")
    per_bar = defaultdict(int)
    for bar, pos, keys in grid_rows:
        per_bar[bar] += len(keys)
    print("Notes per bar:", " ".join(f"{b}:{per_bar[b]}" for b in sorted(per_bar)))
    print(f"total notes={sum(counts.values())}, min per bar={min(per_bar.values())}, max per bar={max(per_bar.values())}")


if __name__ == "__main__":
    events, grid_rows = build()
    jpath, tfile = write_outputs(events, grid_rows)
    print("wrote", jpath)
    print("wrote", tfile)
    validate(jpath)
    report(grid_rows, events)
