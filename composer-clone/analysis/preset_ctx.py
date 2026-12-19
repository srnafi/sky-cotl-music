from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find where standard-21 gets turned into notes with .mp3 filenames
# search for "standard-21" and then nearby function/code that maps
# maybe "m" + nominal + ".mp3"?
idx = s.find('standard-21')
# look backwards/forwards for function definitions around note presets
print(s[max(0,idx-900):idx+200])
