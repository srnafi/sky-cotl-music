import json, os
from pathlib import Path
plan = json.loads(Path(r"E:\Sky Cotl Music\analysis\instrument-file-plan.json").read_text(encoding="utf-8"))
clone = Path(r"E:\Sky Cotl Music\clone")
genshin=['Lyre','Vintage-Lyre','Zither','Old-Zither','Ukulele','LingeringEuphonia','LeapingSpiritPiano','HarmonicKey','DunDun','DjemDjemDrum','NightwindHorn','Vodyanitsa']
missing=[]
present=0
for name in genshin:
    for f in plan[name]['files']:
        p = clone / 'assets' / 'audio' / 'genshin' / name / f
        if p.exists():
            present+=1
        else:
            missing.append(f"genshin/{name}/{f}")
print('present',present,'missing',len(missing))
# group missing by instrument
from collections import Counter
c=Counter(m.split('/')[1] for m in missing)
print(c.most_common())
for m in missing[:30]:
    print(m)
