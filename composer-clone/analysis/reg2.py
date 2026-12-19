from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find the big instrument registry object: it likely maps instrument key -> variable
# around where we saw "Piano:Me" in a localized names map? That was i18n names, not registry.
# look for an object with many instrument keys mapping to vars
# search for "Piano:Me," as registry?
i = s.find('Piano:Me,')
print('pianome', i)
# search for "Lyre:oe" etc
i=s.find('Lyre:oe')
print('lyre', i)
# search for object literal that contains Piano and Harp as keys with var values
import re
m = re.search(r"\{Aurora:pe,Bells:me,", s)
if m:
    print(m.start())
    print(s[m.start():m.start()+1200])
else:
    # try to find "Aurora:"
    i=s.find('Aurora:pe')
    print('aurora', i)
    print(s[max(0,i-200):i+1200])
