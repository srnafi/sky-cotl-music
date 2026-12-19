from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find actual definition/export of sn
# maybe it's `sn=function` or `sn=(...)=>` later?
# search all positions of 'sn'
import re
# look for sn as a function that takes (name,settings) or (instrument, settings)
for m in re.finditer(r'(?<![A-Za-z0-9_$])sn\s*=', s):
    i=m.start()
    ctx=s[i:i+300]
    # skip the big table assignment
    if ctx.startswith('sn={Cb:'):
        continue
    print('IDX',i)
    print(ctx)
    print('====')
