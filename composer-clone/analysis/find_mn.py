from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find Mn definition
import re
m = re.search(r'(?<![A-Za-z0-9_$])Mn\s*=\s*function', s)
if not m:
    m = re.search(r'(?<![A-Za-z0-9_$])function\s+Mn\b', s)
if not m:
    m = re.search(r'(?<![A-Za-z0-9_$])Mn\s*=\s*\(', s)
print(m)
if m:
    i=m.start()
    print(s[max(0,i-60):i+500])
