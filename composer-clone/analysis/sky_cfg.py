from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find Sky config (second id:`sky` or the one with storageId Sky display name Sky)
idx = s.find("display:{name:`Sky`")
print(idx)
print(s[max(0,idx-400):idx+1400])
