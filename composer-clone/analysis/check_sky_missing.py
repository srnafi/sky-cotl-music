import json, os, re
from pathlib import Path
# verify no missing sky audio except Aurora 0-14 (which are variant-overridden defaults)
plan=json.loads(Path(r"E:\Sky Cotl Music\analysis\instrument-file-plan.json").read_text(encoding='utf-8'))
clone=Path(r"E:\Sky Cotl Music\clone")
sky = "Piano.GrandPiano.Contrabass.Cello.Violin.Guitar.LightGuitar.Harp.Horn.KrillHorn.Trumpet.Saxophone.Pipa.WinterPiano.Xylophone.Flute.TransverseFlute.Panflute.Ocarina.MantaOcarina.Harmonica.Aurora.Kalimba.ToyUkulele.Drum.FortuneDrum.Cymbals.Bells.SmallBell.DunDun.HandPan.TriumphHandPan.SFX_SineSynth.SFX_BassSynth.SFX_ChimeSynth.SFX_TR-909.SFX_Dance.SFX_BirdCall.SFX_CrabCall.SFX_FishCall.SFX_SpiritMantaCall.SFX_JellyCall.SFX_MantaCall.SFX_MothCall".split('.')
missing=[]
for name in sky:
    for f in plan[name]['files']:
        p = clone/'assets'/'audio'/'sky'/name/f
        if not p.exists():
            missing.append(f"sky/{name}/{f}")
print('missing',len(missing))
print(missing)
