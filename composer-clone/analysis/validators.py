from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# also find xt and Ct W
for name in ['function xt(','function Ct(','function W(']:
    i=s.find(name)
    if i!=-1:
        print('NAME',name,i)
        print(s[i:i+500])
        print('---')
