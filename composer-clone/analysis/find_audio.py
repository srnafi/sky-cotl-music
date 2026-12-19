from pathlib import Path
import re
root = Path(r"E:\Sky Cotl Music\analysis\src")
pat = re.compile(r"assets/audio[^\s\"'`)\]]+")
vals=set()
for p in root.glob('*.js'):
    s=p.read_text(encoding='utf-8', errors='ignore')
    for m in pat.findall(s):
        vals.add(m)
print('\n'.join(sorted(vals)))
