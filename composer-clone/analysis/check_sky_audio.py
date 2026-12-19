import json, os
from pathlib import Path
plan = json.loads(Path(r"E:\Sky Cotl Music\analysis\instrument-file-plan.json").read_text(encoding="utf-8"))
clone = Path(r"E:\Sky Cotl Music\clone")
sky = "Piano.GrandPiano.Contrabass.Cello.Violin.Guitar.LightGuitar.Harp.Horn.KrillHorn.Trumpet.Saxophone.Pipa.WinterPiano.Xylophone.Flute.TransverseFlute.Panflute.Ocarina.MantaOcarina.Harmonica.Aurora.Kalimba.ToyUkulele.Drum.FortuneDrum.Cymbals.Bells.SmallBell.DunDun.HandPan.TriumphHandPan.SFX_SineSynth.SFX_BassSynth.SFX_ChimeSynth.SFX_TR-909.SFX_Dance.SFX_BirdCall.SFX_CrabCall.SFX_FishCall.SFX_SpiritMantaCall.SFX_JellyCall.SFX_MantaCall.SFX_MothCall".split('.')

missing=[]
present=0
for name in sky:
    files = plan[name]['files']
    for f in files:
        p = clone / 'assets' / 'audio' / 'sky' / name / f
        if p.exists():
            present+=1
        else:
            missing.append(f"sky/{name}/{f}")
print('present',present,'missing',len(missing))
for m in missing[:60]:
    print(m)
