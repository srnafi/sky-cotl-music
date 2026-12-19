from pathlib import Path
s = Path(r"E:\Sky Cotl Music\analysis\assets\service-worker.js").read_text('utf-8', errors='ignore')
# inspect around precache manifest
i=s.find('precache')
print(i)
print(s[i:i+500])
# also find urls containing _app
j=s.find('/_app/immutable')
print('idx', j)
print(s[max(0,j-120):j+220])
