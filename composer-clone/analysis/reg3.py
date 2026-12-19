from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find the actual registry that maps instrument name to definition object
# Look for "Aurora:pe" style inside a big object
# search for "{Aurora:" or "Aurora:pe"
import re
# find object literal containing Aurora:pe
idx = s.find('Aurora:pe')
if idx == -1:
    # try different spacing
    idx = s.find('Aurora:')
print('idx', idx)
# print context
print(s[max(0,idx-120):idx+1200])
