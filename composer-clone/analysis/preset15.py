from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# search for where preset string is resolved to notes array
needle = 'typeof'
# not useful. Look for notes expansion
# Maybe "notes" property is normalized: if string, look up preset
for pat in ['typeof e.notes', 'typeof t.notes', 'notes:', 'presets', 'getNotes']:
    pass
# look around "notes" resolution
idx = s.find('standard-15')
# show around occurrences
pos=0
hits=[]
while True:
    i=s.find('standard-15', pos)
    if i==-1: break
    hits.append(i)
    pos=i+1
print('count', len(hits))
for i in hits[:8]:
    print('IDX',i)
    print(s[max(0,i-160):i+220])
    print('----')
