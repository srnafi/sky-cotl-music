from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text("utf-8",errors="ignore")
# extract sky config facts
import re
m=re.search(r"analytics:\{tagId:`([^`]+)`,configId:`([^`]+)`\}", s)
print('analytics', m.group(1) if m else None, m.group(2) if m else None)
m=re.search(r"updateChannelKey:`([^`]+)`", s)
print('updateChannelKey', m.group(1) if m else None)
m=re.search(r"canonicalOrigin:`([^`]+)`", s)
print('canonicalOrigin', m.group(1) if m else None)
m=re.search(r"transferOrigins:\[([^\]]+)\]", s)
print('transferOrigins', m.group(1)[:200] if m else None)
# storage id
m=re.search(r"storageId:`([^`]+)`", s)
print('storageId first', m.group(1) if m else None)
# version constant
m=re.search(r"Gt=`([^`]+)`", s)
print('app version const Gt', m.group(1) if m else None)
