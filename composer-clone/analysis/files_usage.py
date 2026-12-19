from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# maybe the variant file resolver is "dn" or "fn" etc. Look for code that reads .files from settings options
import re
# find ".files" usage
for m in re.finditer(r'\.files', s):
    i=m.start()
    ctx=s[max(0,i-200):i+200]
    print(ctx)
    print('===')
