from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\DhBc5yXN.js").read_text("utf-8",errors="ignore")
import re
m=re.search(r'version:"([^"]+)"', s)
print('version in DhBc', m.group(0)[:120] if m else None)
m=re.search(r"xe=`([^`]+)`", s)
print('xe', m.group(1) if m else None)
