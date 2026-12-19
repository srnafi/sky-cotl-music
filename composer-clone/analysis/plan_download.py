import json, os
from pathlib import Path
plan = json.loads(Path(r"E:\Sky Cotl Music\analysis\instrument-file-plan.json").read_text(encoding="utf-8"))
clone = Path(r"E:\Sky Cotl Music\clone")
base='https://sky-music.specy.app'
sky = "Piano.GrandPiano.Contrabass.Cello.Violin.Guitar.LightGuitar.Harp.Horn.KrillHorn.Trumpet.Saxophone.Pipa.WinterPiano.Xylophone.Flute.TransverseFlute.Panflute.Ocarina.MantaOcarina.Harmonica.Aurora.Kalimba.ToyUkulele.Drum.FortuneDrum.Cymbals.Bells.SmallBell.DunDun.HandPan.TriumphHandPan.SFX_SineSynth.SFX_BassSynth.SFX_ChimeSynth.SFX_TR-909.SFX_Dance.SFX_BirdCall.SFX_CrabCall.SFX_FishCall.SFX_SpiritMantaCall.SFX_JellyCall.SFX_MantaCall.SFX_MothCall".split('.')
genshin=['Lyre','Vintage-Lyre','Zither','Old-Zither','Ukulele','LingeringEuphonia','LeapingSpiritPiano','HarmonicKey','DunDun','DjemDjemDrum','NightwindHorn','Vodyanitsa']

tasks = []
for name in sky:
    files = plan[name]['files']
    for f in files:
        url = f"{base}/assets/audio/sky/{name}/{f}"
        dest = clone / 'assets' / 'audio' / 'sky' / name / f
        if not dest.exists():
            tasks.append({'url':url,'dest':str(dest)})
for name in genshin:
    files = plan[name]['files']
    for f in files:
        url = f"{base}/assets/audio/genshin/{name}/{f}"
        dest = clone / 'assets' / 'audio' / 'genshin' / name / f
        if not dest.exists():
            tasks.append({'url':url,'dest':str(dest)})

# dedupe
seen=set(); uniq=[]
for t in tasks:
    if t['url'] in seen: continue
    seen.add(t['url']); uniq.append(t)
Path(r"E:\Sky Cotl Music\analysis\download-audio.json").write_text(json.dumps(uniq, indent=2), encoding='utf-8')
print('tasks', len(uniq))
# show a few
for t in uniq[:10]:
    print(t['url'])
