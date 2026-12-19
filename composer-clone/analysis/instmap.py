from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find instrument key/name mapping? actual folder name is this.name (instrument key) from registry.
# in BSP we saw var Me={displayName:`Piano`,...} and later they build a registry mapping.
# find where Me is used in an object as value with key Piano
import re
# look for pattern like Piano:Me or `Piano`:Me
# easier: find "Piano" as key near Me
idx = s.find('Me=')
# not right. Search for 'Piano:'
for m in re.finditer(r"([A-Za-z0-9_\-]+)\s*:\s*([A-Za-z0-9_$]+)\s*,", s):
    # heuristic: value var names like Me, oe etc and key looks like instrument name
    pass
# better look for object containing many instruments
needle = 'Piano:'
i = s.find(needle)
print(i)
print(s[max(0,i-200):i+400])
