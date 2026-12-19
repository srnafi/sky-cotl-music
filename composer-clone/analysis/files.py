from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find "file:" occurrences and surrounding context
for i, line in enumerate(s.split('file:')):
    if i==0: 
        continue
    # show around split point by reconstructing index
    pass
# better use regex
import re
for m in list(re.finditer(r"file:`([^`]+)`", s))[:10]:
    i=m.start()
    print('FILE', m.group(1))
    print(s[max(0,i-180):i+120])
    print('---')
