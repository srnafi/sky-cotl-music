from pathlib import Path
import re
root=Path(r"E:\Sky Cotl Music\clone")
absu=set()
for p in root.rglob('*.html'):
    s=p.read_text('utf-8',errors='ignore')
    for m in re.finditer(r"https://sky-music\.specy\.app[^\"'\s<)]+", s):
        absu.add(m.group(0))
print(len(absu))
for u in sorted(absu)[:40]:
    print(u)
