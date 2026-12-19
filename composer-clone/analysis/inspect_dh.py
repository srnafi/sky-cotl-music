from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\DhBc5yXN.js").read_text(encoding='utf-8', errors='ignore')
# print around base/assets references
for needle in ['assets','base','audio','app']:
    i = s.lower().find(needle.lower())
    if i!=-1:
        print('---', needle, i)
        print(s[max(0,i-120):i+220])
