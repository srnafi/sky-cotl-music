from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# maybe sn is exported differently. search "sn," or "sn}" near exports
# search for "sn as" not present. but import said "sn as S"
# in source maybe "sn" function defined as `sn=(e,t)=>...`
import re
m = re.search(r'\bsn\s*=\s*\([^)]*\)\s*=>', s)
print(m)
if m:
    i=m.start()
    print(s[max(0,i-120):i+500])
# also "pn as y" etc
m = re.search(r'\bpn\s*=\s*function|\bpn\s*=\s*\(', s)
print(m)
