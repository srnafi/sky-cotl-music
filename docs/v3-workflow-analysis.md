# Surinukeru Kokoro v3: Build Analysis

## 1. Summary

- v3 is a **deterministic rule-based build**, not a per-note hand arrangement.
- I rebuilt v3 from the session script and the two source MIDIs. The result is **byte-identical** to `backup_cello_split_v3`.
- The later claim that "half of v3 does not match the MIDI" is a comparison error. It compared raw MIDI pitches to transposed and folded Sky notes.
- The app fails because it uses a different pipeline. It uses one MIDI, ignores track roles, and transposes for range instead of key.
- Reproducibility is high for the same inputs and parameters. It is conditional for new MIDIs. It is low for arbitrary MP3s without a stronger transcription and review pipeline.

## 2. Timeline

| Time (UTC) | Phase | Input | Result |
|---|---|---|---|
| Dec 17 16:44 | Request | Nagi no Asukara "Fonte" | No existing Sky sheet found |
| Dec 17 17:01-17:21 | Fonte build | `fonte_solo.mid` | 406 presses, Sky Studio and Nightly JSON |
| Dec 17 18:04-20:15 | MP3 build | `Surinukeru Kokoro OST HD.mp3` | 799 presses, 42-bar hand-written layout |
| Dec 17 23:40-23:48 | 01b piano build | `01b piano.mid` | 571 notes, range problems |
| Dec 18 00:14-03:50 | 01a split | `01a Surinukeru Kokoro.mid` | Piano and violin tracks, holds added |
| Dec 18 04:13-04:20 | 3-track build | 01a + 01b | Piano 526, violin 151, cello 268 |
| Dec 18 04:30-04:39 | v1 | Feedback: cello overused | Cello 268 to 90, violin 151 |
| Dec 18 04:48-04:50 | v2 | Feedback: violin weak at 1:16 | Violin 306, cello 90, piano 526 |
| Dec 18 04:55-05:03 | v3 final | Feedback: more violin overall | Violin 503, cello 90, piano 526 |
| Dec 18 05:03 | Approval | "seems fine" | Final file accepted |
| Dec 19 17:37 | Later review | User attaches v3 backup | 526 / 306 / 90 used as golden reference |

## 3. The Three Files Named "v3"

| Name | Path | Piano | Violin | Cello | Status |
|---|---|---|---|---|---|
| v3 backup | `references/surinukeru-kokoro/output/backup_cello_split_v3/...json` | 526 | 306 | 90 | User's golden reference |
| v3 final | `references/surinukeru-kokoro/output/...PianoViolinCello...json` at git HEAD | 526 | 503 | 90 | Approved "seems fine" |
| App output | Same path in working tree | 577 | 433 | 15 | Current app result, not v3 |

The names are confusing. `backup_cello_split_v3` holds the version **before** the last "more violin" change. The final accepted file has 503 violin notes. The user later attached the 306-note backup and called it "good enough". Both are valid. The 306-note version is the cleaner reference.

## 4. Exact v3 Recipe

### 4.1 Sources

| Source | Track | Role | Notes | Pitch | Use |
|---|---|---|---|---|---|
| 01b piano | T0 | Piano right hand | 389 | 53-84 | Piano |
| 01b piano | T1 | Piano left hand | 234 | 40-69 | Piano, low notes to cello |
| 01a strings | T3 | Melody | 137 | 60-84 | Violin |
| 01a strings | T4 | Harmony | 28 | 59-81 | Violin |
| 01a strings | T5 | Texture | 230 | 53-69 | Violin, sustained only |
| 01a strings | T6 | Low strings | 43 | 47-60 | Cello |
| 01a piano | T0/T1 | Piano | 131 + 187 | 31-81 | Ignored |
| 01a track 2 | T2 | D3 pulse, channel 9 | 33 | 49 | Ignored |
| 01a track 7 | T7 | Short bass | 117 | 40-48 | Ignored |

Key point: v3 used **01b for piano** and **01a for strings**. It did not use 01a's piano tracks. The 01b piano part was more complete.

### 4.2 Constants

- BPM: 76
- Bar length: `4 * 60 / 76 = 3.1579 s`
- Split point: bar 24 = `75.79 s`
- Transpose after split: `-3` semitones
- Piano and violin range: C4-C6, MIDI 60-84
- Cello range: C2-C4, MIDI 36-60
- Piano tap length: 120 ms
- Violin texture threshold: 0.35 s (v3 backup) or 0.25 s (v3 final)
- Cello low-note threshold: 0.8 s for 01a T6, 0.9 s for 01b low notes
- Intro end: 25.26 s

### 4.3 Pitch Mapping

1. Add the section transpose. Section A gets 0. Section B gets -3.
2. Snap black keys down to the nearest white key.
3. Fold by octaves into the instrument range.
4. For cello, fold into C2-C4. Never lift a bass note into the piano range.

The -3 transpose is not arbitrary. Section A is A minor. Section B is C minor. Transposing C minor down 3 semitones gives A minor. That keeps the song on white keys.

### 4.4 Role Rules

**Piano**
- Take all notes from 01b T0 and T1.
- If the transposed pitch is 60 or higher, make a 120 ms tap.
- If the pitch is below 60 and the note is 0.9 s or longer, send it to cello.
- If the pitch is below 60 and the note is short, make a piano tap folded into C4-C5.
- If an intro note is long, duplicate it to violin as a hold.

**Violin**
- Take all notes from 01a T3 and T4.
- Add T5 notes of 0.35 s or longer.
- Add intro piano notes of 0.5 s or longer at mid/high pitch, or 0.8 s or longer at low pitch.
- Keep the source duration as the hold length.
- Dedupe by `(time, nominal)` and keep the longest hold.

**Cello**
- Take 01a T6 notes of 0.8 s or longer.
- Add 01b low notes of 0.9 s or longer, outside the intro.
- Keep the source duration as the hold length.
- Dedupe by `(time, nominal)` and keep the longest hold.

**All tracks**
- Use absolute song time.
- Do not quantize. The MIDI timing is already clean.
- Dedupe by `(timeMs, nominal)`. Keep the longest duration.

### 4.5 Version Changes

| Version | Piano | Violin | Cello | Change |
|---|---|---|---|---|
| 3-track | 526 | 151 | 268 | All low piano notes to cello |
| v1 | 526 | 151 | 90 | Cello only for sustained low notes, no intro |
| v2 | 526 | 306 | 90 | Add T5 >= 0.35 s, duplicate intro piano to violin |
| v3 final | 526 | 503 | 90 | Add T5 >= 0.25 s, more in 76-110 s, duplicate sustained piano |

The v2 change fixed the "violin disappears at 1:16" feedback. The v3 final change fixed the "1:20-1:28 is mute" feedback. Both changes only touched violin. Piano and cello stayed the same.

### 4.6 Output Format

Specy recorded v4:

```json
{
  "type": "recorded",
  "version": 4,
  "bpm": 76,
  "data": { "isComposed": false, "isComposedVersion": false, "appName": "Sky" },
  "tracks": [
    { "instrument": { "name": "Piano" }, "notes": [[60, 0, 120]] }
  ]
}
```

Each note is `[nominal, timeMs, durationMs]`. Piano uses 120 ms. Violin and cello use the real hold length.

## 5. Why v3 Works

- Each instrument has one job. Piano carries harmony and rhythm. Violin carries sustained melody and support. Cello carries a sparse low bed.
- The piano part is complete. It is not thinned by a generic rule.
- Low notes stay low. They go to cello at real pitch. They are not lifted into the melody range.
- The key is normalized by section. The song stays on white keys without random semitone shifts.
- Piano uses taps. Violin and cello use holds. The visual and audio behavior matches the instruments.
- The 1:16-1:28 build-up got extra violin. That fixed the "mute" feedback.

## 6. The "Hand-Arranged" Claim Is Wrong

The session later claimed v3 was hand-arranged and that 254 of 526 piano notes did not match the MIDI. That claim is incorrect.

I rebuilt v3 from the exact session script and the two MIDIs. The output is byte-identical:

- v3 backup SHA-256: `d9a8abbe967002fd3c91b1c714a8748d827cae6c9a1785d4aca7fe277ad95f2c`
- Rebuilt v3 SHA-256: `d9a8abbe967002fd3c91b1c714a8748d827cae6c9a1785d4aca7fe277ad95f2c`
- v3 final SHA-256: `da3948bbd0da70691eafc4e73be0bcedb38ed44029afd44944fae4ab4e32676c`
- Rebuilt final SHA-256: `da3948bbd0da70691eafc4e73be0bcedb38ed44029afd44944fae4ab4e32676c`

Every v3 note maps to a source note:

| Track | v3 notes | Source set | Output not in source | Source not in output |
|---|---|---|---|---|
| Piano | 526 | 526 | 0 | 0 |
| Violin | 306 | 306 | 0 | 0 |
| Cello | 90 | 90 | 0 | 0 |

The mismatch came from comparing raw MIDI pitches to the transposed, snapped, and folded output. The comparison did not reverse the mapping. After bar 24, every note is 3 semitones lower. Many notes are also octave-folded. A raw pitch match will fail by design.

The only human decisions were parameters:

- Which source tracks to use.
- The split bar.
- The -3 transpose.
- The duration thresholds.
- The per-section violin boost.

Those are parameters, not per-note edits. That is why the build is reproducible.

## 7. Why the App Failed

| Factor | v3 | App |
|---|---|---|
| Source | 01b piano + 01a strings | One MIDI |
| Track roles | Explicit | Ignored |
| Transpose | Key-based, 0 then -3 | Range score, +7 or +12/+2 |
| Piano | 01b only, 526 | All tracks, 577 |
| Violin | 01a strings, 306 or 503 | Long notes from all tracks, 433 |
| Cello | 90 sustained low notes | 15 low notes |
| Pitch range | 60-81 | 60-84 |
| Reference file | v3 backup | App output overwrote it |

Root causes:

1. **Wrong source scope.** The app builds from one MIDI. With 01b, it has no strings. With 01a, it has piano and strings but no clean piano split. v3 used both.
2. **No track roles.** `parseMidi.ts` captures track index and name. `convert.ts` ignores both. It treats every long note as violin and every low note as cello.
3. **Wrong transpose goal.** The app scores transposes by how many notes land in C4-C6. That rewards lifting bass into the melody range. For 01b it picks +7, or +12 then +2. For 01a it picks +12. v3 keeps the piano at 0 and only applies -3 after the key change.
4. **Cello starvation.** The global lift moves low notes above MIDI 60. The app then treats them as piano notes. Cello sees only the few notes that remain below 60. The result is 15 cello notes instead of 90.
5. **Violin overload.** The app assigns long piano notes to violin. That creates 433 violin notes. v3 uses the string tracks and a sparse texture rule.
6. **Wrong reference.** The working tree `good_reference.json` is app output (577/433/15), not v3. The compare button loads this file. The app can compare itself to itself and look correct.
7. **No regression test.** Nothing rebuilds v3 from 01a and 01b and compares it to the golden file.

## 8. Reproducibility

### Same inputs, same parameters

Yes. The rebuild is byte-identical. Keep the source MIDIs and the build script. You can reproduce v3 at any time.

### New MIDI

Conditional. The pipeline is reproducible. The quality depends on the input:

- A clean multi-track MIDI with separate piano, strings, and bass can produce a v3-style sheet.
- A single-track piano MIDI has no string track. Violin and cello must be derived from piano notes. The result will be a piano arrangement with color, not a true ensemble.
- A mixed MIDI with many overlapping tracks needs track classification and melody detection. Generic duration rules will fail.

What generalizes:

- The Sky mapping.
- The instrument ranges.
- The role rules.
- Key-based transposition.
- Dedupe and timing rules.
- Validation checks.

What does not generalize:

- The exact source track choice.
- The split bar.
- The duration thresholds.
- The per-section balance.
- The assumption that a clean 01b-style piano exists.

### New MP3

No, not reliably. The MP3 path in the session was manual:

1. Demucs `htdemucs_6s` stem separation.
2. `piano_transcription_inference` on the full mix and the piano stem.
3. `basic-pitch` on the other stem.
4. CQT plots, chroma analysis, and bar-by-bar inspection.
5. A hand-written 42-bar `build_sheet.py` with explicit voicings.

That is not an automatic converter. The app's current MP3 path uses `basic-pitch` on the full mix. That is a weaker method. It will produce a draft, not a v3-level sheet. Label MP3 output as a draft and provide a review step.

## 9. Rules for the App

These rules reproduce the v3 style. They do not promise a byte-identical result for new songs.

### Input and tracks

1. Parse every MIDI track with program, channel, name, note count, pitch range, median duration, and polyphony.
2. Drop percussion (channel 9 or 10).
3. Classify tracks by program and behavior:
   - Piano: programs 0-7, wide polyphony, mixed short and long notes.
   - Strings: programs 40-51, sustained notes, mid/high register.
   - Bass or cello: programs 32-43 or low register with long notes.
4. Merge same-channel piano tracks. For example, 01b T0 and T1 are two hands of one piano.
5. If multiple piano sources exist, prefer the one with the most complete song coverage. Do not prefer the one with the most notes.

### Key and transpose

6. Detect the key in 8-bar windows. Use a pitch-class histogram or chroma.
7. Find one split point at a bar boundary where the key changes.
8. Transpose each section by the interval that maps its tonic to A minor or C major. This keeps the song on white keys.
9. Do not score transposes by "how many notes land in C4-C6". That lifts bass and starves cello.
10. Keep the piano in its original octave unless the melody is outside C4-C6.
11. Fold out-of-range notes by octaves. Do not transpose the whole track to fix a few notes.

### Mapping

12. Piano and violin: 15 white keys from C4 to C6.
13. Cello: 15 white keys from C2 to C4.
14. Snap black keys down to the nearest white key.
15. For cello, keep low notes low. Never lift a bass note into the piano range.

### Roles

16. Piano gets the clean piano track. Use 120 ms taps. Low short notes become taps in C4-C5. Low sustained notes go to cello.
17. Violin gets the string tracks. Start with the melody. Add sustained harmony only when it supports the melody. Merge repeated notes into phrase holds. Keep at least two sixteenths between violin onsets.
18. Cello gets low sustained notes only. Use a threshold near 0.8-0.9 s. Skip the intro unless there is no other bass. Keep one or two voices.
19. Do not assign whole tracks rigidly. A melody moment can be a piano tap plus a violin hold.
20. Never drop a melody note to satisfy a density cap. Drop inner harmony first, then bass.

### Timing and output

21. Use absolute song time. Preserve the tempo map.
22. Quantize only when at least 85% of onsets fit a sixteenth grid. Otherwise keep raw milliseconds.
23. Dedupe by `(timeMs, nominal)`. Keep the longest duration.
24. Output Specy recorded v4 with notes `[nominal, timeMs, durationMs]`.
25. Validate melody coverage. At least 90% of source melody onsets should appear in piano or violin within 60 ms.
26. Validate ranges, per-section density, and empty tracks.

### UI

27. Show detected tracks and roles. Let the user reassign them.
28. Show the key, split bar, and transpose. Let the user override them.
29. Show per-section density and warnings.
30. Keep a fixed golden reference. Never overwrite it with app output.

## 10. Workspace Issues

### Critical

1. **The golden reference was overwritten. It is now restored.** The app example is the v3 backup (526/306/90). The output file is the v3 final (526/503/90). The old app output is saved as `app_output_before_fix_577-433-15.json`.
2. **The output file was overwritten. It is now restored from git HEAD.**
3. **Version names are still ambiguous.** `backup_cello_split_v3` is not the final v3. Rename to `v3_reference_306.json` and `v3_final_503.json` when convenient.
4. **The compare feature now loads the restored v3 backup.** Keep this file fixed. Never overwrite it with app output.

### High

5. **The app ignores track roles.** Add program and channel to `parseMidi.ts`. Use them in `convert.ts`.
6. **The transpose objective is wrong.** Replace range scoring with key normalization. Penalize lifting bass.
7. **Cello is starved.** Build cello from sustained low notes across all tracks. Do not let a global transpose move them above C4.
8. **Violin is overloaded.** Use string tracks, not all long notes. Enforce a minimum onset gap.
9. **Piano includes non-piano notes.** Use the piano track only.
10. **No regression test.** Add a test that rebuilds v3 from 01a and 01b and asserts byte equality with the golden file.

### Medium

11. **MP3 overpromises.** Basic-pitch on a full mix is not enough. Add stem separation, piano transcription, and a review step. Label output as draft.
12. **Repo hygiene.** Move the 35 MB session JSON to `docs/sessions/` and gitignore it. Remove `_tmp_m3.mjs` and `_tmp_union2.mjs`. Keep `.venv`, stems, and audio out of git.
13. **Missing algorithm doc.** Add `docs/algorithm.md` with the rule set and parameter defaults.
14. **Duplicate code.** `src_backup_before_rebuild` duplicates old code. Use a git tag or branch instead.
15. **Duplicate clones.** `clone/` and `composer-clone/` overlap. Keep one and archive the other.

## 11. Evidence

- Exact v3 builder: session message 644 (v3 backup) and 652 (v3 final).
- v3 backup: 526 piano taps, 306 violin holds, 90 cello holds, ranges 60-81 / 60-81 / 40-59.
- v3 final: 526 piano taps, 503 violin holds, 90 cello holds, same ranges.
- App output: 577 piano taps, 433 violin holds, 15 cello holds, ranges 60-84 / 60-84 / 45-53.
- v3 source mapping: 526/526 piano, 306/306 violin, 90/90 cello notes match the source sets.
- Key evidence: section A pitch classes E, B, G, A, C, D, F. Section B pitch classes C, A#, G, D, F, D#, G#. This is A minor to C minor.
- App transpose simulation: 01b global +7, split +12 then +2. 01a global +12. v3 uses 0 then -3.
- Exact rebuild scripts are in the session export at messages 644 and 652. The hashes above prove the rebuild. Move these scripts to a permanent test folder before deleting the session export.

## 12. App Update (Current)

The app now follows the rules above.

- Strength sliders are gone. The user turns Piano, Violin, and Cello on or off.
- The app reads track program, channel, register, duration, and polyphony. It classifies piano, strings, bass, and percussion tracks.
- Transpose is key-based, not range-based. It maps each section to A minor or C major and keeps bass low.
- Piano uses the piano track and keeps the full melody. Violin uses string tracks first, then long piano notes. Cello uses sustained low notes only.
- A single 01b piano MIDI now builds to 525 piano, 211 violin, and 66 cello notes. The old app built 577 / 433 / 15.
- A single 01a full MIDI builds to 251 piano, 292 violin, and 91 cello notes.
- The golden reference is restored. The app example is the v3 backup (526 / 306 / 90). The output file is the v3 final (526 / 503 / 90). The old app output is saved as `app_output_before_fix_577-433-15.json`.
