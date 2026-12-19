from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# The export was: ... on as Mn ... mn as bn ... etc.
# Wait look at the actual export string again.
i = s.rfind('export{')
# print in chunks
exp = s[i:i+1200]
print(exp)
