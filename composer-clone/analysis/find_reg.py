from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find the actual sky instrument definition map (name->def)
# search for "Piano:Me" in a context that includes many sky instruments
import re
# look for Aurora:pe
m = re.search(r'Aurora\s*:\s*pe', s)
print(m)
# look for Piano:Me
m = re.search(r'\bPiano\s*:\s*Me\b', s)
print(m)
# look for the registry object containing GrandPiano
# find all "GrandPiano:" occurrences
for m in re.finditer(r'GrandPiano', s):
    i=m.start()
    print('---')
    print(s[max(0,i-120):i+200])
