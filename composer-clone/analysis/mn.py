from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find Mn (the variant file resolver) full function
i = s.find('function Mn(e,t){')
print(s[i:i+500])
