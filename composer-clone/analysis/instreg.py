from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find the actual instrument registry map (name -> definition variable)
# Look for "Piano:Me" style
import re
m = re.search(r"\{(?:[A-Za-z0-9_\-]+:[A-Za-z_$0-9]+,){10,}", s)
if m:
    print(m.start())
    print(s[m.start():m.start()+800])
else:
    print('no match')
# also specifically find "Piano:"
i=s.find('Piano:Me')
print('Piano:Me', i)
# try other pattern
i=s.find(',Piano:')
print(',Piano:', i)
if i!=-1:
    print(s[max(0,i-200):i+600])
