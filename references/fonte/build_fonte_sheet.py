"""Convert the "Fonte" (Nagi no Asukara OST) MIDI into Sky COTL 15-key sheet files.

Outputs (in ./output):
  Fonte_SkyStudio.json           Sky Studio / legacy Sky Music JSON (isComposed=true)
  Fonte_SkyStudio.txt            identical content, .txt copy (some Sky Studio builds expect .txt)
  Fonte_SkyMusicNightly.json     Sky Music Nightly legacy "oldSky" JSON (pitchLevel 0 -> C)
  Fonte_SkyMusicNightly_G.json   same, pitchLevel 7 (G) -> plays in the original key in Nightly
  Fonte_readable_sheet.txt       human-readable practice sheet (transposed note names)

Mapping decisions:
  * The MIDI is in G major / E minor (diatonic, except D# = raised 7th of E minor).
  * Sky's 15-key instrument is a C-major diatonic scale C4..C6, so the song is transposed
    up a fourth (G major -> C major, E minor -> A minor) so every diatonic note lands on a
    white key: G->C, A->D, B->E, C->F, D->G, E->A, F#->B.
  * The original spans 24 diatonic degrees (E2..G5), more than the 15 available keys, so
    notes are octave-folded into the C4..C6 window. The melody (G4..G5) lands unfolded in
    the upper octave (keys 7..14); the G3..F#4 register sits in keys 0..6; the four low
    accompaniment notes (E2, A2, C3, D3) are folded up octaves into keys 5, 1, 3, 4.
  * D# (D#3/D#4, 5 notes in 4 spots) snaps down a semitone to D (G#->G in the transposed
    key), the standard diatonic-instrument simplification of the leading tone.
"""
from __future__ import annotations

import json
import shutil
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

import mido

HERE = Path(__file__).resolve().parent
MIDI_PATH = Path(r"C:\Users\sezar\Downloads\nagi-no-asukara_fonte-solo_fonte_solo.mid")
OUT_DIR = HERE / "output"

SONG_NAME = "Fonte (Nagi no Asukara OST)"
SONG_AUTHOR = "Yoshiaki Dewa"
BPM = 120  # MIDI tempo is a constant 500000 us/beat

# ---------------------------------------------------------------------------
# Sky 15-key layout (verified against Sky Music Nightly's frozen legacy table)
# ---------------------------------------------------------------------------
NUM_KEYS = 15
# key index -> pitch name sounded on a C-tuned Sky instrument
KEY_SOUNDING_NAMES = [
    "C4", "D4", "E4", "F4", "G4",
    "A4", "B4", "C5", "D5", "E5",
    "F5", "G5", "A5", "B5", "C6",
]
# Sky Studio "ABC1/5" grid position and default Sky Studio PC keybind, for reference
KEY_ABC = ["A1", "A2", "A3", "A4", "A5", "B1", "B2", "B3", "B4", "B5", "C1", "C2", "C3", "C4", "C5"]
KEY_PC = list("YUIOP") + list("HJKL;") + list("NM,./")

# G-major diatonic scale: pitch class -> degree index within the octave (G=0 .. F#=6)
G_MAJOR_PC = {7: 0, 9: 1, 11: 2, 0: 3, 2: 4, 4: 5, 6: 6}
G_MAJOR_SEMITONES = [0, 2, 4, 5, 7, 9, 11]  # cumulative semitones from G

PITCH_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

# Window: degree 7..21 (G3..G5) sits on keys 0..14 without folding.
FOLD_LOW = 14   # m = d + 7; folded into [14, 28]; key = m - 14
FOLD_HIGH = 28


def pname(midi_pitch: int) -> str:
    return f"{PITCH_NAMES[midi_pitch % 12]}{midi_pitch // 12 - 1}"


@dataclass
class Note:
    tick: int          # onset in MIDI ticks
    dur_ticks: int
    pitch: int         # MIDI note number
    velocity: int
    channel: int
    ms: float = 0.0    # onset in milliseconds (filled after tempo map)


# ---------------------------------------------------------------------------
# MIDI parsing (with a proper tempo map, even though this file is constant 120)
# ---------------------------------------------------------------------------
def read_midi(path: Path) -> tuple[list[Note], list[tuple[int, int]], int]:
    mid = mido.MidiFile(path)
    tpq = mid.ticks_per_beat
    merged = list(mido.merge_tracks(mid.tracks))

    # tempo map: list of (absolute_tick, tempo_us_per_beat)
    tempo_map: list[tuple[int, int]] = []
    t = 0
    for msg in merged:
        t += msg.time
        if msg.type == "set_tempo":
            tempo_map.append((t, msg.tempo))
    if not tempo_map or tempo_map[0][0] != 0:
        tempo_map.insert(0, (0, 500000))

    def tick_to_ms(tick: int) -> float:
        ms = 0.0
        for i, (start_tick, tempo) in enumerate(tempo_map):
            end_tick = tempo_map[i + 1][0] if i + 1 < len(tempo_map) else tick
            if tick <= start_tick:
                break
            span = min(tick, end_tick) - start_tick
            ms += span * tempo / 1000.0 / tpq
        return ms

    # collect note on/off pairs
    t = 0
    active: dict[tuple[int, int], list[tuple[int, int]]] = defaultdict(list)
    notes: list[Note] = []
    for msg in merged:
        t += msg.time
        if msg.type == "note_on" and msg.velocity > 0:
            active[(msg.channel, msg.note)].append((t, msg.velocity))
        elif msg.type == "note_off" or (msg.type == "note_on" and msg.velocity == 0):
            k = (msg.channel, msg.note)
            if active[k]:
                start_tick, vel = active[k].pop(0)
                notes.append(Note(start_tick, t - start_tick, msg.note, vel, msg.channel))
    notes.sort(key=lambda n: (n.tick, n.pitch))
    for n in notes:
        n.ms = tick_to_ms(n.tick)
    return notes, tempo_map, tpq


# ---------------------------------------------------------------------------
# Diatonic mapping (G major -> C major keys, octave-folded into 15 keys)
# ---------------------------------------------------------------------------
def diatonic_degree(pitch: int) -> int | None:
    """G-major scale degree with G2 = 0. None if the pitch is chromatic (not in G major)."""
    pc = pitch % 12
    if pc not in G_MAJOR_PC:
        return None
    deg = G_MAJOR_PC[pc]
    offset = pitch - 43  # relative to G2
    for octave in range(-6, 7):
        if 12 * octave + G_MAJOR_SEMITONES[deg] == offset:
            return octave * 7 + deg
    raise ValueError(f"cannot place pitch {pitch}")


def map_pitch(pitch: int) -> tuple[int, int]:
    """Return (key_index 0..14, sounding transposed MIDI pitch on a C-major instrument)."""
    adjusted = pitch
    d = diatonic_degree(pitch)
    if d is None:
        # Chromatic note (D#3 / D#4 in this MIDI): snap down a semitone to the diatonic
        # degree below it (D# -> D, i.e. the raised 7th G# -> G after transposition).
        adjusted = pitch - 1
        d = diatonic_degree(adjusted)
        if d is None:
            raise ValueError(f"cannot map chromatic pitch {pitch}")
    m = d + 7
    while m < FOLD_LOW:
        m += 7
    while m > FOLD_HIGH:
        m -= 7
    key = m - 14
    assert 0 <= key < NUM_KEYS, (pitch, key)
    return key, 72 + key  # C4 (60) + key -> C4..C6 diatonic pitch (key k = C-major degree k)


# ---------------------------------------------------------------------------
# Build events
# ---------------------------------------------------------------------------
def build(notes: list[Note], tpq: int):
    by_tick: dict[int, list[Note]] = defaultdict(list)
    for n in notes:
        by_tick[n.tick].append(n)

    events: list[dict] = []
    adjustments: list[str] = []
    seen: set[tuple[int, int]] = set()  # (time_ms, key)
    folded_map: dict[int, int] = {}
    key_counts = [0] * NUM_KEYS

    for tick in sorted(by_tick):
        group = by_tick[tick]
        time_ms = int(round(group[0].ms))
        placed: dict[int, list[Note]] = defaultdict(list)
        for n in group:
            key, _ = map_pitch(n.pitch)
            placed[key].append(n)
            folded_map.setdefault(n.pitch, key)
            d = diatonic_degree(n.pitch)
            if d is not None and not (7 <= d <= 21):
                adjustments.append(
                    f"octave-fold {pname(n.pitch)} (beat {tick / tpq:.2f}) -> key {key} ({KEY_SOUNDING_NAMES[key]})"
                )
            if d is None:
                adjustments.append(
                    f"chromatic {pname(n.pitch)} (beat {tick / tpq:.2f}) -> {pname(n.pitch - 1)} -> key {key} ({KEY_SOUNDING_NAMES[key]})"
                )
        for key in sorted(placed):
            if len(placed[key]) > 1:
                originals = "+".join(pname(n.pitch) for n in placed[key])
                adjustments.append(
                    f"dedupe at beat {tick / tpq:.2f}: {originals} both land on key {key} ({KEY_SOUNDING_NAMES[key]}) -> one press"
                )
            if (time_ms, key) in seen:
                continue
            seen.add((time_ms, key))
            events.append({"time": time_ms, "key": f"1Key{key}"})
            key_counts[key] += 1

    events.sort(key=lambda e: (e["time"], int(e["key"].split("Key")[1])))
    return events, adjustments, key_counts, folded_map


# ---------------------------------------------------------------------------
# Output writers
# ---------------------------------------------------------------------------
def write_json_outputs(events: list[dict]):
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    base = {
        "name": SONG_NAME,
        "author": SONG_AUTHOR,
        "transcribedBy": "",
        "bpm": BPM,
        "bitsPerPage": 16,
        "isEncrypted": False,
        "songNotes": events,
    }

    # Sky Studio: array-wrapped object, isComposed=true (matches Sky Studio's own export shape)
    sky_studio = [{**base, "isComposed": True, "pitchLevel": 0}]
    p = OUT_DIR / "Fonte_SkyStudio.json"
    p.write_text(json.dumps(sky_studio, ensure_ascii=False, indent=2), encoding="utf-8")
    shutil.copyfile(p, OUT_DIR / "Fonte_SkyStudio.txt")

    # Sky Music Nightly: legacy "oldSky" format (no `type` / `data`; isComposed=false)
    nightly_c = [{**base, "isComposed": False, "pitchLevel": 0}]
    (OUT_DIR / "Fonte_SkyMusicNightly.json").write_text(
        json.dumps(nightly_c, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    # same keys, Pitch G (+7 semitones basepoint): sounds in the original E minor / G major
    nightly_g = [{**base, "isComposed": False, "pitchLevel": 7}]
    (OUT_DIR / "Fonte_SkyMusicNightly_G.json").write_text(
        json.dumps(nightly_g, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def write_readable_sheet(notes: list[Note], events: list[dict]):
    beat_ms = 60000.0 / BPM
    # group events into 4-beat bars
    bars: dict[int, list[tuple[float, list[str]]]] = defaultdict(list)
    by_time: dict[int, list[str]] = defaultdict(list)
    for e in events:
        key = int(e["key"].split("Key")[1])
        by_time[e["time"]].append(KEY_SOUNDING_NAMES[key])
    for time_ms in sorted(by_time):
        beat = time_ms / beat_ms
        bar = int(beat // 4) + 1
        beat_in_bar = beat - (bar - 1) * 4
        names = "+".join(by_time[time_ms])
        bars[bar].append((beat_in_bar, names))

    lines: list[str] = []
    lines.append(SONG_NAME)
    lines.append("Sky COTL 15-key sheet (converted from MIDI)  |  120 BPM, 4/4")
    lines.append("")
    lines.append("Transposed up a fourth: original E minor / G major -> A minor / C major,")
    lines.append("so it fits the 15-key C-major instrument. Note names below are what the")
    lines.append("Sky instrument plays when you press the key.")
    lines.append("")
    lines.append("Layout (3 rows x 5 keys, key index 0-14):")
    for row in range(3):
        cells = []
        for col in range(5):
            k = row * 5 + col
            cells.append(f"{KEY_SOUNDING_NAMES[k]:>2} [{k:>2}|{KEY_ABC[k]}|{KEY_PC[k]}]")
        lines.append("   " + "   ".join(cells))
    lines.append("")
    lines.append("Each line is one 4-beat bar.  Format:  beat-in-bar  notes (+ joins a chord)")
    lines.append("")
    for bar in sorted(bars):
        parts = []
        for beat_in_bar, names in bars[bar]:
            parts.append(f"{beat_in_bar:5.2f} {names}")
        lines.append(f"Bar {bar:02d} | " + " | ".join(parts) + " |")
    lines.append("")
    lines.append("Legend: key index | Sky Studio ABC grid | Sky Studio default PC key")
    (OUT_DIR / "Fonte_readable_sheet.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return bars


# ---------------------------------------------------------------------------
def main():
    notes, tempo_map, tpq = read_midi(MIDI_PATH)
    print(f"MIDI: {MIDI_PATH.name}: {len(notes)} notes, tpQ={tpq}, tempo events={tempo_map[:4]}")
    events, adjustments, key_counts, folded_map = build(notes, tpq)

    write_json_outputs(events)
    bars = write_readable_sheet(notes, events)

    print(f"\nEmitted {len(events)} note events across {len(bars)} bars.")
    print("\nPitch mapping (original -> key / sounding note on C-tuned Sky instrument):")
    for p in sorted(folded_map):
        k = folded_map[p]
        print(f"  {pname(p):>4} ({p:3d}) -> key {k:2d}  sounds {KEY_SOUNDING_NAMES[k]}")

    print("\nKey usage:")
    for k in range(NUM_KEYS):
        print(f"  key {k:2d} {KEY_SOUNDING_NAMES[k]:>2} ({KEY_ABC[k]}, PC '{KEY_PC[k]}'): {key_counts[k]:3d}")

    print(f"\nAdjustments ({len(adjustments)}):")
    for a in adjustments:
        print("  " + a)

    # --- validation ---
    print("\nValidation:")
    out = json.loads((OUT_DIR / "Fonte_SkyStudio.json").read_text(encoding="utf-8"))
    assert isinstance(out, list) and len(out) == 1
    song = out[0]
    sn = song["songNotes"]
    assert len(sn) == len(events)
    keys = {n["key"] for n in sn}
    assert keys == {f"1Key{i}" for i in range(15)}, sorted(keys)
    times = [n["time"] for n in sn]
    assert times == sorted(times) and times[0] == 0
    assert all(isinstance(t, int) for t in times)
    assert len({(n["time"], n["key"]) for n in sn}) == len(sn), "duplicate (time,key)"
    assert max(times) <= 164000
    for fname in ["Fonte_SkyStudio.json", "Fonte_SkyStudio.txt", "Fonte_SkyMusicNightly.json", "Fonte_SkyMusicNightly_G.json"]:
        d = json.loads((OUT_DIR / fname).read_text(encoding="utf-8"))
        assert isinstance(d, list) and len(d) == 1 and len(d[0]["songNotes"]) == len(sn), fname
        # Nightly's oldSky detector: no `data` key, `songNotes` present, no truthy `type`
        obj = d[0]
        assert "data" not in obj and "type" not in obj and isinstance(obj["songNotes"], list), fname
        print(f"  OK {fname}: {len(obj['songNotes'])} notes, isComposed={obj['isComposed']}, pitchLevel={obj['pitchLevel']}, "
              f"size={ (OUT_DIR / fname).stat().st_size } bytes")

    # Simulate Nightly RecordedSong.fromOldFormat decoding
    PITCHES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
    for fname in ["Fonte_SkyMusicNightly.json", "Fonte_SkyMusicNightly_G.json"]:
        obj = json.loads((OUT_DIR / fname).read_text(encoding="utf-8"))[0]
        pitch = PITCHES[obj.get("pitchLevel", 0)]
        offset = PITCHES.index(pitch)
        idx = [int(n["key"].split("Key")[1]) for n in obj["songNotes"]]
        assert all(0 <= i < 15 for i in idx)
        ids = [60 + i for i in idx]  # simplified diatonic ids 0..14 -> 60..84
        print(f"  Nightly decode {fname}: pitch={pitch} (+{offset} semitones), notes={len(ids)}, "
              f"nominal id range {min(ids)}..{max(ids)}, sounded range {min(ids)+offset}..{max(ids)+offset}")

    print(f"\nFirst 12 events: {events[:12]}")
    print(f"Last 5 events:   {events[-5:]}")


if __name__ == "__main__":
    main()
