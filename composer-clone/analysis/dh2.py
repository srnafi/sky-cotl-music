from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\DhBc5yXN.js").read_text(encoding='utf-8', errors='ignore')
# show around app id / assets base again more fully
i = s.find('assets??')
print(s[max(0,i-200):i+400])
