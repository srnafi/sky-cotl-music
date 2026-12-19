"""Faithful Python port of Sky Music Nightly's built-in MIDI importer
(MidiParser.svelte -> midiImport.ts -> noteIds.ts) for Sky's standard-15 instrument,
used to work out which converter settings reproduce the hand-made "Fonte" sheet.

Source of truth (cloned 2026-12):
  src/lib/core/Songs/midiImport.ts    importMidiTracks(), transformMidiNumber(), suggestOffset()
  src/lib/core/Songs/noteIds.ts       snapMidiToGridPeriodically(), foldNumberIntoRange(),
                                      liftSnappedNumber(), basepointOffset(), numberToButton()
  src/lib/components/pages/Composer/MidiParser/MidiParser.svelte  bpm = round(midiBpm*4) || 220
"""
from __future__ import annotations

import json
import math
from collections import defaultdict
from pathlib import Path

import mido

HERE = Path(__file__).resolve().parent
MIDI_PATH = Path(r"C:\Users\sezar\Downloads\nagi-no-asukara_fonte-solo_fonte_solo.mid")
MY_SHEET = HERE / "output" / "Fonte_SkyMusicNightly.json"

PITCHES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]
PITCH_INDEX = {p: i for i, p in enumerate(PITCHES)}
GRID = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84]  # Sky standard-15 (Piano etc.)
GRID_PCS = {n % 12 for n in GRID}
MIN_NOTE, MAX_NOTE = min(GRID), max(GRID)
TEMPO_CHANGERS = [1, 0.5, 0.25, 0.125]  # Sky composer tempo changers (1, 1/2, 1/4, 1/8)
ROUND_TIME = lambda x: int(math.floor(x + 0.5)) if x >= 0 else -int(math.floor(-x + 0.5))


def basepoint_offset(pitch: str) -> int:
    return PITCH_INDEX[pitch]


def snap_midi_to_grid_periodically(n: float) -> tuple[float, bool]:
    if not math.isfinite(n):
        return -1, False
    nearest = min(((n - pc) % 12) for pc in GRID_PCS)
    is_acc = (n % 12) not in GRID_PCS
    return n - nearest, is_acc


def fold_number_into_range(pitch: str, number: float, max_octaves: float) -> float:
    if not math.isfinite(number):
        return number
    offset = basepoint_offset(pitch)
    value = number - offset
    if MIN_NOTE <= value <= MAX_NOTE:
        return number

    def dist(c: float) -> float:
        if c < MIN_NOTE:
            return MIN_NOTE - c
        if c > MAX_NOTE:
            return c - MAX_NOTE
        return 0.0

    if value > MAX_NOTE:
        at_or_below = MAX_NOTE - ((MAX_NOTE - value) % 12)
        still_above = at_or_below + 12
        target = still_above if dist(still_above) <= dist(at_or_below) else at_or_below
    else:
        at_or_above = MIN_NOTE + ((value - MIN_NOTE) % 12)
        still_below = at_or_above - 12
        target = still_below if dist(still_below) <= dist(at_or_above) else at_or_above

    if max_octaves == float("inf"):
        cap = float("inf")
    elif math.isfinite(max_octaves) and max_octaves > 0:
        cap = math.floor(max_octaves)
    else:
        cap = 0
    if cap == 0:
        return number
    required = round(abs(target - value) / 12)
    folded = target if cap >= required else value + (1 if target > value else -1) * cap * 12
    return folded + offset


def note_id_to_button(nominal_id: float) -> int:
    return GRID.index(int(nominal_id)) if nominal_id in GRID else -1


def lift_snapped_number(pitch: str, nominal_id: float) -> float:
    button = note_id_to_button(nominal_id)  # registerShift = 0 for Piano
    sounding = nominal_id if button == -1 else GRID[button]
    return sounding + basepoint_offset(pitch)


def voiceable(pitch: str, number: float) -> bool:
    return (number - basepoint_offset(pitch)) in GRID


def transform(midi: float, pitch: str, global_offset: int, local_offset: int | None, max_scaling: float):
    pitch_offset = basepoint_offset(pitch)
    eff_offset = local_offset if local_offset is not None else global_offset
    grid_number = midi - eff_offset - pitch_offset
    if not math.isfinite(grid_number):
        return dict(number=float("nan"), is_accidental=False, voiceable=False, bound=0)
    folded = fold_number_into_range(pitch, grid_number + pitch_offset, max_scaling) - pitch_offset
    snapped_id, is_acc_any = snap_midi_to_grid_periodically(folded)
    exact = folded + pitch_offset
    keeps_exact = is_acc_any and voiceable(pitch, exact)
    number = exact if keeps_exact else lift_snapped_number(pitch, snapped_id)
    is_voiceable = voiceable(pitch, number)
    lo = MIN_NOTE + pitch_offset
    hi = MAX_NOTE + pitch_offset
    bound = -1 if number < lo else (1 if number > hi else 0)
    return dict(
        number=number,
        is_accidental=is_acc_any and not keeps_exact,
        voiceable=is_voiceable,
        bound=0 if is_voiceable else bound,
    )


def read_notes():
    mid = mido.MidiFile(MIDI_PATH)
    tpq = mid.ticks_per_beat
    merged = list(mido.merge_tracks(mid.tracks))
    t = 0
    active = defaultdict(list)
    notes = []
    for msg in merged:
        t += msg.time
        if msg.type == "note_on" and msg.velocity > 0:
            active[(msg.channel, msg.note)].append(t)
        elif msg.type == "note_off" or (msg.type == "note_on" and msg.velocity == 0):
            k = (msg.channel, msg.note)
            if active[k]:
                start = active[k].pop(0)
                ms = start * 500.0 / tpq  # constant tempo 500000 us/beat
                notes.append((int(round(ms)), int(round((t - start) * 500.0 / tpq)), msg.note))
    notes.sort(key=lambda n: n[0])
    return notes


def suggest_offset(notes, pitch, include_oat_does_not_matter=True):
    # maxScaling 0 for the scoring? No: scoring uses each track's maxScaling (default 0 -> no folding)
    def score(offset, max_scaling=0):
        acc = 0
        stranded = 0
        for _, _, midi in notes:
            tr = transform(midi, pitch, offset, None, max_scaling)
            if tr["is_accidental"]:
                acc += 1
            if not tr["voiceable"]:
                stranded += 1
        return acc, stranded

    best_sem, best_acc = 0, float("inf")
    for sem in range(-6, 6):
        c = score(sem)[0]
        if c < best_acc or (c == best_acc and abs(sem) < abs(best_sem)):
            best_acc, best_sem = c, sem
    best_off = best_sem
    best = (best_sem,) + score(best_sem)
    for octv in range(-3, 4):
        off = best_sem + octv * 12
        res = score(off)
        if res[1] < best[2] or (res[1] == best[2] and abs(off) < abs(best_off)):
            best = (off,) + res
            best_off = off
    return best  # offset, accidentals, stranded


def run_import(notes, pitch="C", offset=0, include_accidentals=True, include_out_of_range=False,
               max_scaling=0, local_offset=None, bpm=480,
               instrument_sustain=True):
    beat_ms = 60000 / bpm
    finest = min(TEMPO_CHANGERS)
    unit_ms = beat_ms * finest
    pitch_offset = basepoint_offset(pitch)
    layer_pitch = pitch

    total = 0
    accidentals = 0
    oor = 0
    dropped_acc = 0
    placed = []  # (time_ms, layer, number, dur_ms)
    for time_ms, dur_ms, midi in notes:
        total += 1
        tr = transform(midi, layer_pitch, offset, local_offset, max_scaling)
        if tr["is_accidental"]:
            accidentals += 1
        if not include_accidentals and tr["is_accidental"]:
            dropped_acc += 1
            continue
        if not tr["voiceable"]:
            oor += 1
            if not include_out_of_range:
                continue
        placed.append((time_ms, 0, tr["number"], dur_ms))

    placed.sort(key=lambda x: x[0])
    tol = unit_ms / 2
    groups = []
    for n in placed:
        cur = groups[-1] if groups else None
        if cur and n[0] - cur[0][0] < tol:
            cur.append(n)
        else:
            groups.append([n])

    start_time = groups[0][0][0] if groups else 0
    slots = []
    for g in groups:
        slot = round((g[0][0] - start_time) / unit_ms)
        if slots and slots[-1][0] == slot:
            slots[-1][1].extend(g)
        else:
            slots.append([slot, list(g)])

    # column unit table: changer -> units relative to finest
    table = sorted(
        [(i, math.floor(c / finest)) for i, c in enumerate(TEMPO_CHANGERS) if c > 0 and math.floor(c / finest) >= 1],
        key=lambda x: -x[1],
    )
    units_per_beat = table[0][1]

    def fill(units):
        out = []
        rem = units
        for tc, u in table:
            while rem >= u:
                out.append(tc)
                rem -= u
        return out

    columns = []  # each: dict(tc, notes=[dict(track,id,span)], start_units)
    col_start_units = []
    chord_col_idx = []
    cursor = 0
    for tc in fill(slots[0][0]):
        columns.append({"tc": tc, "notes": []})
        col_start_units.append(cursor)
        cursor += next(u for i, u in table if i == tc)
    for idx, (slot, g) in enumerate(slots):
        nxt = slots[idx + 1] if idx + 1 < len(slots) else None
        trailing = max(units_per_beat, *[round(n[3] / unit_ms) for n in g])
        gap = nxt[0] - slot if nxt else trailing
        lengths = fill(max(gap, 1))
        chord_col_idx.append(len(columns))
        for tc in lengths:
            columns.append({"tc": tc, "notes": []})
            col_start_units.append(cursor)
            cursor += next(u for i, u in table if i == tc)
    col_start_units.append(cursor)

    for idx, (slot, g) in enumerate(slots):
        ci = chord_col_idx[idx]
        col = columns[ci]
        for time_ms, layer, number, dur_ms in g:
            can_hold = instrument_sustain
            span = 1
            if can_hold and dur_ms > 0:
                end_slot = slot + round(dur_ms / unit_ms)
                end = ci + 1
                while end < len(col_start_units) - 1 and col_start_units[end] < end_slot:
                    end += 1
                span = max(1, end - ci)
            col["notes"].append({"track": layer, "id": number, "span": span})

    merged = 0
    for col in columns:
        if len(col["notes"]) < 2:
            continue
        seen = {}
        kept = []
        for note in col["notes"]:
            key = f"{note['track']}-{note['id']}"
            if key in seen:
                seen[key]["span"] = max(seen[key]["span"], note["span"])
                merged += 1
            else:
                seen[key] = note
                kept.append(note)
        col["notes"] = kept

    # compute times like ComposedSong.toRecordedSong
    exact = 0.0
    presses = []  # (time_ms, button_index, span, id)
    column_times = []
    for col in columns:
        t = ROUND_TIME(exact)
        column_times.append(t)
        for note in col["notes"]:
            button = GRID.index(int(note["id"] - pitch_offset)) if (note["id"] - pitch_offset) in GRID else -1
            presses.append({"time": t, "button": button, "span": note["span"], "id": note["id"]})
        exact += beat_ms * TEMPO_CHANGERS[col["tc"]]

    presses.sort(key=lambda p: (p["time"], p["button"]))
    return {
        "columns": columns, "column_times": column_times, "presses": presses,
        "total": total, "accidentals": accidentals, "outOfRange": oor,
        "droppedAccidentals": dropped_acc, "merged": merged, "bpm": bpm,
    }


def my_sheet_events():
    d = json.loads(MY_SHEET.read_text(encoding="utf-8"))[0]
    ev = sorted([(n["time"], int(n["key"].split("Key")[1])) for n in d["songNotes"]])
    return ev


def compare(res, label):
    mine = my_sheet_events()
    presses = res["presses"]
    conv = [(p["time"], p["button"]) for p in presses if p["button"] >= 0]
    # exact key+time match and near-time match
    exact = len(set(conv) & set(mine))
    mine_times = defaultdict(list)
    for t, k in mine:
        mine_times[k].append(t)
    near = 0
    max_diff = 0
    unmatched = []
    for t, k in conv:
        candidates = mine_times.get(k, [])
        if not candidates:
            unmatched.append((t, k))
            continue
        d = min(abs(t - mt) for mt in candidates)
        if d <= 16:
            near += 1
            max_diff = max(max_diff, d)
        else:
            unmatched.append((t, k))
    missing = []
    conv_times = defaultdict(list)
    for t, k in conv:
        conv_times[k].append(t)
    for t, k in mine:
        if not conv_times.get(k) or min(abs(t - ct) for ct in conv_times[k]) > 16:
            missing.append((t, k))
    print(f"\n=== {label} ===")
    print(f"  bpm={res['bpm']} total={res['total']} accidentals={res['accidentals']} "
          f"outOfRange={res['outOfRange']} droppedAcc={res['droppedAccidentals']} "
          f"merged={res['merged']} placed={len(conv)} columns={len(res['columns'])}")
    print(f"  vs my sheet (406 events): exact(time,key)={exact} near(<=16ms,key)={near}/{len(conv)} "
          f"max_time_diff={max_diff}ms unmatched={len(unmatched)} missing={len(missing)}")
    if unmatched[:8]:
        print("  unmatched sample (converter time, button):", unmatched[:8])
    if missing[:8]:
        print("  missing sample (my time, key):", missing[:8])
    return dict(conv=conv, unmatched=unmatched, missing=missing)


def main():
    notes = read_notes()
    print(f"MIDI notes: {len(notes)}; first onset {notes[0][0]} ms, last {notes[-1][0]} ms")

    print("\n--- What 'Suggest' (global offset) returns for each Base Pitch (maxScaling 0, as shipped) ---")
    for pitch in ["C", "G"]:
        off, acc, stranded = suggest_offset(notes, pitch)
        print(f"  Base Pitch {pitch}: suggests offset {off:+d} -> {acc} accidentals, {stranded} unplayable")

    print("\n--- Baseline: everything at defaults except Tempo auto=480 ---")
    defaults = dict(pitch="C", offset=0, max_scaling=0)
    compare(run_import(notes, **defaults), "DEFAULTS: Base C, offset 0, maxScaling 0, accidentals ON, OOR OFF")

    print("\n--- Changing only Base Pitch to G (offset 0, maxScaling 0) ---")
    compare(run_import(notes, pitch="G", offset=0, max_scaling=0), "Base G, offset 0, maxScaling 0")

    print("\n--- Changing Base Pitch G + Suggest offset (-12) but maxScaling 0 ---")
    compare(run_import(notes, pitch="G", offset=-12, max_scaling=0), "Base G, offset -12, maxScaling 0")

    print("\n--- Base Pitch G + offset -12 + maxScaling 2 ---")
    compare(run_import(notes, pitch="G", offset=-12, max_scaling=2), "Base G, offset -12, maxScaling 2 (plays in original key, 1 octave up)")

    print("\n--- Base Pitch C + offset -5 + maxScaling 2 ---")
    compare(run_import(notes, pitch="C", offset=-5, max_scaling=2), "Base C, offset -5, maxScaling 2 (plays in C major/A minor, like my main sheet)")

    print("\n--- Sanity: Base C + offset -5 + maxScaling 1 (is 2 octaves needed?) ---")
    compare(run_import(notes, pitch="C", offset=-5, max_scaling=1), "Base C, offset -5, maxScaling 1")

    print("\n--- Sanity: Base G + offset -12 + maxScaling 1 ---")
    compare(run_import(notes, pitch="G", offset=-12, max_scaling=1), "Base G, offset -12, maxScaling 1")

    print("\n--- Alternative checks ---")
    for pitch, off in [("C", 0), ("C", -5), ("C", 7), ("G", -12), ("G", -5), ("G", 0), ("G", 7), ("G", 5), ("C", 5)]:
        res = run_import(notes, pitch=pitch, offset=off, max_scaling=3)
        conv = [(p["time"], p["button"]) for p in res["presses"] if p["button"] >= 0]
        mine = set(my_sheet_events())
        exact = len(set(conv) & mine)
        print(f"  pitch {pitch} offset {off:+d} maxScaling 3: placed={len(conv)} acc={res['accidentals']} "
              f"oor={res['outOfRange']} merged={res['merged']} exact matches vs mine={exact}/406")

    # detail of recommended conversion A: note times and spans
    res_a = run_import(notes, pitch="C", offset=-5, max_scaling=2)
    print("\nRecommended A (pitch C, offset -5, maxScaling 2): first 12 presses:")
    for p in res_a["presses"][:12]:
        print("   ", p)
    print("Last 5 presses:")
    for p in res_a["presses"][-5:]:
        print("   ", p)

    # key usage + merged note detail for A
    cnt = [0] * 15
    for p in res_a["presses"]:
        if p["button"] >= 0:
            cnt[p["button"]] += 1
    print("\nKey usage A:", cnt, "sum", sum(cnt))

    # where are the accidentals / merged notes in A?
    print("\nAccidental / merged notes in A:")
    for time_ms, dur_ms, midi in notes:
        tr = transform(midi, "C", -5, None, 2)
        if tr["is_accidental"]:
            print(f"  accidental midi {midi} at {time_ms} ms -> number {tr['number']} (button {GRID.index(int(tr['number']))})")
    for i, col in enumerate(res_a["columns"]):
        if len(col["notes"]) > 1:
            ids = [n["id"] for n in col["notes"]]
            if len(set(ids)) < len(ids):
                print(f"  merged column {i} at {res_a['column_times'][i]} ms ids={ids}")
            else:
                print(f"  chord column {i} at {res_a['column_times'][i]} ms ids={ids}")

    # spans summary
    spans = [p["span"] for p in res_a["presses"]]
    print("\nA spans: >1 count", sum(1 for s in spans if s > 1), "max span", max(spans))

    # D# snapping detail
    print("\nD# handling in recommended settings:")
    for time_ms, dur_ms, midi in notes:
        if midi % 12 == 3:
            tr = transform(midi, "C", -5, None, 2)
            print(f"  midi {midi} at {time_ms} ms -> accidental={tr['is_accidental']} number={tr['number']} button={GRID.index(int(tr['number'])) if tr['voiceable'] else -1}")


if __name__ == "__main__":
    main()
