from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find all top-level-ish "sn=" assignments
import re
# also "sn,"
for m in re.finditer(r'(?<![A-Za-z0-9_$])sn\s*=', s):
    i=m.start()
    print('IDX',i)
    print(s[max(0,i-40):i+160])
    print('---')
# also check export mapping for sn
i=s.rfind('export{')
exp=s[i:]
# find sn as
m=re.search(r'([A-Za-z0-9_$]+)\s+as\s+sn\b', exp)
print('export as sn:', m.group(0) if m else None)
m=re.search(r'\bsn\s+as\s+([A-Za-z0-9_$]+)\b', exp)
print('sn exported as:', m.group(0) if m else None)
