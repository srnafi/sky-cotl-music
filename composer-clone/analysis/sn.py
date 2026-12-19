from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find function sn (S in import?) Wait - import mapping was: sn as S
# so find export/def of sn
# search "sn="
# better search for function sn
import re
m = re.search(r'\bsn\s*=\s*function|\bfunction sn\b|\bsn\s*=\s*\(', s)
print(m)
if m:
    i=m.start()
    print(s[max(0,i-120):i+800])
