from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find where presets z/ne are referenced to build file names
# look for "z[" or "ne["
import re
for m in re.finditer(r"\bne\[|\bz\[", s):
    i=m.start()
    print(s[max(0,i-200):i+250])
    print('===')
