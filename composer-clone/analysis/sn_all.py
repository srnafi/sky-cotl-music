from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find "sn=" definitions (all)
import re
for m in re.finditer(r'(?<![A-Za-z0-9_$])sn\s*=', s):
    i=m.start()
    print('IDX',i)
    print(s[i:i+200])
    print('---')
