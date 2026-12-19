from pathlib import Path
import re
s = Path(r"E:\Sky Cotl Music\analysis\assets\service-worker.js").read_text('utf-8', errors='ignore')
# find "precacheAndRoute" or "precache"
# show around all occurrences
for m in re.finditer(r'precache', s):
    i=m.start()
    print('IDX',i)
    print(s[max(0,i-120):i+400])
    print('====')
