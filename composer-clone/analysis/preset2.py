from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8',errors='ignore')
# find standard-21 but show raw around a single entry
i=s.find('"standard-21"')
# show 400 chars
print(s[i:i+260])
# also show ukulele-21
j=s.find('"ukulele-21"')
print('---')
print(s[j:j+260])
