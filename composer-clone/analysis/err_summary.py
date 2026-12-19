import json
from pathlib import Path
# which missing errors were genshin vs sky and which sky ones?
r=json.load(open(r"E:\Sky Cotl Music\analysis\download-audio-result.json",encoding='utf-8'))
errs=r['err']
genshin=[e['url'] for e in errs if '/audio/genshin/' in e['url']]
sky=[e['url'] for e in errs if '/audio/sky/' in e['url']]
print('genshin_err',len(genshin))
print('sky_err',len(sky))
# unique genshin instruments affected
from collections import Counter
c=Counter()
for u in genshin:
    # .../audio/genshin/<name>/<file>
    parts=u.split('/audio/genshin/')[1].split('/')
    c[parts[0]]+=1
print(c.most_common())
