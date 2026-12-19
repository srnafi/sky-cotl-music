from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# search for a function that returns variant files / settings files
# maybe named differently. Look for 'variant' and 'files'
import re
for m in re.finditer(r"files", s):
    i=m.start()
    ctx=s[i-120:i+120]
    if 'variant' in ctx.lower() or 'options' in ctx.lower():
        # show only short
        pass
# look for function that takes (name,settings) and returns files array
# search for "settings" and "variant" near function
for m in re.finditer(r'function\s+[A-Za-z_$0-9]+\s*\([^)]*name[^)]*settings', s):
    i=m.start()
    print(s[i:i+300])
    print('---')
