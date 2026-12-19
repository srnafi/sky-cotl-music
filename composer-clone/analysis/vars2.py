from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# maybe X is a table, not instrument def
# look at 'X=' nearby
i = s.find('X={')
print(s[i:i+200])
print('---')
# look for wr Tr Cr Er
for v in ['wr','Tr','Cr','Er']:
    i=s.find(f'{v}=')
    print(v, i)
    print(s[i:i+160])
