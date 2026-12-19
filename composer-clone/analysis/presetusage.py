from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8',errors='ignore')
# find where standard-21 is mapped to notes with files
# look for 'm${' or template
idx = s.find("`m${")
print(idx)
if idx!=-1:
    print(s[idx-250:idx+250])
# also search for "notes" preset resolver
needle='standard-21'
# find in code contexts (not definition)
pos=0
count=0
while True:
    i=s.find(needle,pos)
    if i==-1: break
    ctx=s[max(0,i-120):i+200]
    if 'notes:' not in ctx or 'shape' in ctx or 'settings' in ctx or 'i18n' in ctx:
        print('CTX', i)
        print(ctx)
        print('====')
    pos=i+1
    count+=1
    if count>10: break
