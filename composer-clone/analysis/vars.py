from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# we need to know which var X/Cr/Er/wr/Tr correspond to which defs
# search for var X=... displayName?
for var in ['X','wr','Tr','Cr','Er']:
    # find "X={" or "X =" pattern
    import re
    m = re.search(rf'\b{re.escape(var)}\s*=\s*\{{displayName:`([^`]+)`', s)
    if m:
        print(var, '->', m.group(1))
        # show notes
        start = m.start()
        seg = s[start:start+300]
        nm = re.search(r'notes:(`([^`]+)`|\[)', seg)
        if nm:
            print('  notes', nm.group(2) or 'explicit')
    else:
        print(var, '-> not found by that pattern')
