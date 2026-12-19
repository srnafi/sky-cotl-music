from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8',errors='ignore')
# find standard-21 definition fully
i=s.find('"standard-21"')
print(s[i:i+1800])
