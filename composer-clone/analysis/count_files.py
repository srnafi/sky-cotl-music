import json
p=json.load(open(r"E:\Sky Cotl Music\analysis\instrument-file-plan.json",encoding="utf-8"))
# sky and genshin lists
sky = "Piano.GrandPiano.Contrabass.Cello.Violin.Guitar.LightGuitar.Harp.Horn.KrillHorn.Trumpet.Saxophone.Pipa.WinterPiano.Xylophone.Flute.TransverseFlute.Panflute.Ocarina.MantaOcarina.Harmonica.Aurora.Kalimba.ToyUkulele.Drum.FortuneDrum.Cymbals.Bells.SmallBell.DunDun.HandPan.TriumphHandPan.SFX_SineSynth.SFX_BassSynth.SFX_ChimeSynth.SFX_TR-909.SFX_Dance.SFX_BirdCall.SFX_CrabCall.SFX_FishCall.SFX_SpiritMantaCall.SFX_JellyCall.SFX_MantaCall.SFX_MothCall".split('.')
genshin=['Lyre','Vintage-Lyre','Zither','Old-Zither','Ukulele','LingeringEuphonia','LeapingSpiritPiano','HarmonicKey','DunDun','DjemDjemDrum','NightwindHorn','Vodyanitsa']
seen=set(); total=0
for k in sky+genshin:
    if k in seen: continue
    seen.add(k)
    v=p[k]
    files=v.get('files',[])
    total += len(files)
    print(k,len(files))
print('UNIQUE_INSTR',len(seen),'TOTAL_FILES',total)
