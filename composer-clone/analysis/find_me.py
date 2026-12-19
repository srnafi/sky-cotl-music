from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# Find the actual instruments registry object that maps keys to instrument defs
# Look for the pattern where instrument defs are collected
# Maybe "const Tt=" or "instruments:" object with Piano:Me
# Search for "Piano:Me" not found. But maybe different names.
# Let's find where Me (Piano def var) is referenced after definition
start = s.find("Me={displayName:`Piano`")
# search forward for Me usage
pos = start + 1
for i in range(20):
    j = s.find('Me', pos)
    if j == -1: break
    ctx = s[max(0,j-80):j+120]
    if 'Piano' in ctx or 'instruments' in ctx.lower() or ':' in ctx:
        print('---')
        print(j)
        print(ctx)
    pos = j+1
