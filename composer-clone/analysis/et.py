from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find Et function
needle = 'function Et('
i=s.find(needle)
print(i)
print(s[i:i+1400])
