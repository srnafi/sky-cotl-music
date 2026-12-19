"""Quick audition render of the finished sheet JSON (soft plucked-harp tone)."""
import json, math, subprocess, wave
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "output"
SR = 44100
FREQ = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}

def key_to_hz(k: int) -> float:
    # key 0..6 = C4..B4, key 7..13 = C5..B5, key 14 = C6
    names = ["C", "D", "E", "F", "G", "A", "B"]
    name = names[k % 7]
    octv = 4 + k // 7
    midi = 12 * (octv + 1) + FREQ[name]
    return 440.0 * 2 ** ((midi - 69) / 12)

# verify mapping: key0 C4(60) -> midi 60, key6 B4(71), key7 C5(72), key14 C6(84)
assert key_to_hz(0) == 440.0 * 2 ** ((60 - 69) / 12)
assert key_to_hz(7) == 440.0 * 2 ** ((72 - 69) / 12)
assert key_to_hz(14) == 440.0 * 2 ** ((84 - 69) / 12)

song = json.loads((OUT / "Surinukeru_Kokoro_SkyMusicNightly.json").read_text(encoding="utf-8"))[0]
notes = song["songNotes"]
last_ms = max(n["time"] for n in notes)
lead_in = 2.0  # let it ring after the final chord
total = lead_in + last_ms / 1000.0 + 4.0
buf = np.zeros(int(total * SR) + SR, dtype=np.float32)

for n in notes:
    k = int(n["key"].split("Key")[1])
    f = key_to_hz(k)
    t0 = lead_in + n["time"] / 1000.0
    dur = 2.6
    i0 = int(t0 * SR)
    nsamp = int(dur * SR)
    t = np.arange(nsamp, dtype=np.float32) / SR
    env = np.exp(-t * 2.6) * (1 - np.exp(-t * 240.0))
    # soft harp-ish additive partials (mild inharmonic sheen, lower gain up high)
    tone = (
        1.00 * np.sin(2 * np.pi * f * t)
        + 0.42 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 2.0)
        + 0.18 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 4.5)
        + 0.07 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 7.0)
    )
    buf[i0:i0 + nsamp] += (0.16 * env * tone).astype(np.float32)

buf = buf[: int((lead_in + last_ms / 1000.0 + 2.8) * SR)]
peak = float(np.max(np.abs(buf)))
buf = buf / peak * 0.89
pcm = (buf * 32767).astype(np.int16)
stereo = np.repeat(pcm[:, None], 2, axis=1)
wav_path = OUT / "Surinukeru_Kokoro_preview.wav"
with wave.open(str(wav_path), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(stereo.tobytes())
print("wrote", wav_path, f"{len(buf)/SR:.1f}s")

ffmpeg = r"C:\Users\sezar\AppData\Local\Programs\Python\Python314\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe"
mp3_path = OUT / "Surinukeru_Kokoro_preview.mp3"
r = subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(wav_path), "-b:a", "160k", str(mp3_path)], capture_output=True, text=True)
print("mp3 rc", r.returncode, r.stderr.strip()[:200])
print("exists", mp3_path.exists(), mp3_path.stat().st_size if mp3_path.exists() else 0)
