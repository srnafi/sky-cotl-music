from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find Sky app config full instruments section and default instrument
i = s.find("id:`sky`")
# find from there "instruments:"
j = s.find("instruments:", i)
print(s[j:j+600])
# also find default instrument mention
k = s.find("defaultInstrument", i)
print('---')
print(s[k:k+200])
