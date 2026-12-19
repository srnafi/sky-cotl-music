from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find the actual instrument defs registry for Sky (object mapping names to defs)
# Look for "Piano:Me" in genshin? no.
# maybe registry is built as {Piano:Me,...} etc.
# search for 'Piano:Me' won't match. Search for 'GrandPiano:'
import re
# find big object with Piano:,Guitar:,Harp: as keys
m = re.search(r'\{Piano:[A-Za-z_$0-9]+,', s)
print(m.group(0)[:200] if m else 'none')
if m:
    print(m.start())
    print(s[m.start():m.start()+800])
# also try locating where all sky instruments are gathered
m2 = re.search(r'instruments:\{[A-Za-z0-9_\-]+:[A-Za-z_$0-9]+,[A-Za-z0-9_\-]+:[A-Za-z_$0-9]+', s)
print('m2', m2.start() if m2 else None)
