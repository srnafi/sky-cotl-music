import json
r=json.load(open(r"E:\Sky Cotl Music\analysis\download-audio-result.json",encoding='utf-8'))
errs=r['err']
# categorize
genshin=[e for e in errs if '/audio/genshin/' in e['url']]
sky=[e for e in errs if '/audio/sky/' in e['url']]
print('total_err',len(errs),'genshin',len(genshin),'sky',len(sky))
for e in sky[:30]:
    print(e['url'])
