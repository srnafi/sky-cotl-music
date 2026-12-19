Fonte (Nagi no Asukara OST) - Sky COTL 15-key sheet
===================================================

Converted from: nagi-no-asukara_fonte-solo_fonte_solo.mid
Tempo: 120 BPM, 4/4
Notes: 406 key presses (407 MIDI notes; 1 pair collapsed, see below)
Length: last note at 2:40.75 (160,750 ms)
Generator: ../build_fonte_sheet.py

Files
-----
Fonte_SkyMusicNightly.json      -> Sky Music Nightly (sky-music.specy.app): plays in C major / A minor
Fonte_SkyMusicNightly_G.json    -> Sky Music Nightly: same keys with Pitch = G (+7 semitones), so playback
                                   matches the original E minor / G major key (one octave higher register)
Fonte_SkyStudio.json            -> Sky Studio app (Android/iOS) JSON sheet
Fonte_SkyStudio.txt             -> identical content with .txt extension (Sky Studio / sheet makers that
                                   expect JSON-in-.txt)
Fonte_readable_sheet.txt        -> human-readable practice sheet (letter notes per bar + key legend)

How to import
-------------
Sky Music Nightly (https://sky-music.specy.app):
  Library -> Import (or drag & drop the file onto the page) and pick Fonte_SkyMusicNightly.json.
  It imports as a normal recorded song (Harp/Piano, pitch C). Use the _G file instead if you want
  it to sound in the original key.

Sky Studio app:
  Import the sheet and select Fonte_SkyStudio.json (if the app only accepts .txt, use Fonte_SkyStudio.txt;
  on Android you can also copy Fonte_SkyStudio.txt into Android/data/com.Maple.SkyStudio/files/Sheet).

Other tools (sky-music.github.io visual sheet maker, Sky Music Nightly Composer MIDI/JSON import, etc.)
accept the same JSON files.

What was changed from the MIDI
------------------------------
* The MIDI is in G major / E minor and spans E2-G5 (24 diatonic degrees). Sky's 15-key instrument is a
  C-major scale C4-C6, so the song is transposed up a perfect fourth (G major -> C major, E minor -> A minor):
      G->C, A->D, B->E, C->F, D->G, E->A, F#->B
  and octave-folded into the 15-key window:
      melody G4-G5        -> keys 7-14  (C5-C6)   no folding needed
      middle G3-F#4       -> keys 0-6   (C4-B4)   no folding needed
      low bass/accompaniment notes are folded up octaves:
          E2 -> key 5 (A4)    A2 -> key 1 (D4)    C3 -> key 3 (F4)    D3 -> key 4 (G4)
* D# (D#3 and D#4, 5 notes in 4 places: beats 184, 227.38, 280, 283.5) is not in G major and has no
  Sky key; it snaps down to D (G#->G after transposition). At beat 184 the octave pair D#3+D#4 then
  lands on the same key, so it is written as a single press.
* Note durations are not stored in Sky Studio/Nightly legacy sheets (all presses; hold-style sustain is
  handled by the app's player, not by the sheet).

Key map (Sky Studio layout, 3 rows x 5 keys)
--------------------------------------------
  key  0 = C4   key  1 = D4   key  2 = E4   key  3 = F4   key  4 = G4
  key  5 = A4   key  6 = B4   key  7 = C5   key  8 = D5   key  9 = E5
  key 10 = F5   key 11 = G5   key 12 = A5   key 13 = B5   key 14 = C6

  Sky Studio default PC keys:  Y U I O P  /  H J K L ;  /  N M , . /
  Sky Studio ABC positions:    A1 A2 A3 A4 A5  /  B1 B2 B3 B4 B5  /  C1 C2 C3 C4 C5

Reproducing this with Sky Music Nightly's built-in MIDI importer ("Create from MIDI")
---------------------------------------------------------------------------------------
Set these in the importer UI (do not edit the MIDI):

  Import settings
    Tempo (BPM)                = 480        (auto-filled: 4 x the MIDI's 120; don't set 120)
    Base Pitch                 = C          (for the C major / A minor version, like Fonte_SkyMusicNightly.json)
                                 G          (for the original-key version, like Fonte_SkyMusicNightly_G.json)
    Global note offset         = -5         (with Base Pitch C)
                                 -12        (with Base Pitch G)
                                 ("Suggest" fills the right value once Base Pitch is set)
    Include accidentals        = ON         (keeps the 5 D# notes, which snap down to D)
    Include out of range notes = OFF

  Track settings -> expand the track row (arrow on the right)
    Max notes octave scaling   = 2          (folds E2/A2/C3/D3 up into the 15-key range;
                                             default "No scaling" drops 65 low notes)
    Local track notes offset   = empty      ("No offset")
    Pitch                      = Use song pitch

  Expected stats:  Number of notes 407 | accidentals 5 | outside of range 0 | merged repeats 1
  -> 406 key presses, the same keys in the same order as the hand-made sheet
  (timing quantized to Nightly's 1/8-beat column = 15.6 ms; triplets shift by at most 5 ms;
   note lengths are kept as held-note spans in the Composer).
  Simulated in ../sim_nightly_import.py against Nightly's midiImport.ts / noteIds.ts.
