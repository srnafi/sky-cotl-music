from pathlib import Path
import re
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find mn and sn definitions
for name in ['mn','sn','pn','on','jn','kn']:
    # look for `name=` assignment
    m = re.search(rf'(?<![A-Za-z0-9_$]){name}=([^;]{{0,400}})', s)
    if m:
        i=m.start()
        print('====', name)
        print(s[i:i+300])
