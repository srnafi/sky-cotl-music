from pathlib import Path
import re
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8',errors='ignore')
# find standard-21 / note presets
i = s.find('standard-21')
print(i)
print(s[max(0,i-400):i+800])
