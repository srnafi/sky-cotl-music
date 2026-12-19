from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find instrument catalog entries with notes
# find 'notes:' patterns and see how they look
import re
# find all instrument defs with displayName
# capture var = {displayName:`...`, ..., notes:...}
# easier: find "notes:" occurrences
for m in re.finditer(r"notes:", s):
    i=m.start()
    ctx=s[i:i+120]
    print(ctx[:120])
    print('===')
    # limit
