from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
STEMS = HERE / "separated" / "htdemucs_6s" / "audio_44k_stereo"
for name in ["piano", "other", "bass", "guitar", "drums", "vocals"]:
    x, sr = sf.read(str(STEMS / f"{name}.wav"), always_2d=True)
    mono = x.mean(axis=1)
    n = int(sr * 10)
    rms = []
    for i in range(0, len(mono), n):
        seg = mono[i:i + n]
        rms.append(20 * np.log10(np.sqrt((seg ** 2).mean()) + 1e-9))
    print(f"{name:7s} sr={sr} len={len(mono)/sr:.1f}s  rms/10s: " + " ".join(f"{r:5.1f}" for r in rms))
