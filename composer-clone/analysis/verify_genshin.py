import json
from pathlib import Path
# verify genshin downloaded
plan=json.loads(Path(r"E:\Sky Cotl Music\analysis\instrument-file-plan.json").read_text(encoding='utf-8'))
clone=Path(r"E:\Sky Cotl Music\clone")
genshin=['Lyre','Vintage-Lyre','Zither','Old-Zither','Ukulele','LingeringEuphonia','LeapingSpiritPiano','HarmonicKey','DunDun','DjemDjemDrum','NightwindHorn','Vodyanitsa']
missing=[]
for name in genshin:
    for f in plan[name]['files']:
        p = clone/'assets'/'audio'/'genshin'/name/f
        if not p.exists() or p.stat().st_size==0:
            missing.append(str(p))
print('missing',len(missing))
