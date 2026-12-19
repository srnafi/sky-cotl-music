from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find Et usage and see how it builds notes
# also look up the rest of Et
i = s.find('function Et(')
print(s[i:i+2200])
