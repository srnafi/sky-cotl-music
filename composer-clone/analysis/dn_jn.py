from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find Dn and jn and On used by Mn
for name in ['function Dn','function jn','function On','function An']:
    i=s.find(name+'(')
    if i!=-1:
        print('---', name)
        print(s[i:i+400])
