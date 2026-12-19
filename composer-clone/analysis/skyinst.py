from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8',errors='ignore')
# find sky instruments data
# Look for the Sky app config block
i = s.find("id:`sky`")
# find instruments object after this
j = s.find("instruments:", i)
print(s[j:j+1200])
