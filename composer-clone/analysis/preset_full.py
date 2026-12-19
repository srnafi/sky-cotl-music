from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find standard-21 definition context and any code that transforms presets
i = s.find('"standard-21"')
# show more including before and after
print(s[i-120:i+2600])
