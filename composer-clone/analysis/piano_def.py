from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# Find the actual Sky instruments registry - the object that maps name -> definition
# search for 'Piano:Me' or "Piano":Me etc by looking around Me
# find where variable Me is defined
m = s.find("Me={displayName:`Piano`")
print(m)
print(s[max(0,m-120):m+1000])
