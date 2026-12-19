from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find app configs
for needle in ['id:`genshin`','id:`sky`','storageId:`Genshin`','storageId:`Sky`']:
    i=s.find(needle)
    print('FOUND', needle, i)
    print(s[max(0,i-120):i+260])
    print('---')
