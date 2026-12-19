from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find Aurora_Short def
i = s.find("Aurora_Short")
print(i)
print(s[max(0,i-200):i+400])
