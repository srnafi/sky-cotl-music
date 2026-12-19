from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# extract sky config instruments list
i = s.find("display:{name:`Sky`")
# find instruments.list after that
j = s.find("instruments:{list:", i)
# grab until defaultVolume or closing
k = s.find("defaultVolume", j)
print(s[j:k+120])
