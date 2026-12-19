from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\weNjWfZz.js").read_text(encoding='utf-8', errors='ignore')
# find S usage
i = s.find('S(this.name')
print(s[max(0,i-200):i+200])
# also find what S is in this file - maybe it's not the imported sn?
# show import line
print('---')
print(s[:500])
