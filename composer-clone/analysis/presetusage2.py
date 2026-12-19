from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8',errors='ignore')
# find where notes property is resolved when it's a string
i = s.find('notes:`standard-21`')
# search around this area more; maybe a resolver function exists
# look for 'standard-21' key usage in code
needle = 'standard-21'
pos=0
while True:
    i=s.find(needle,pos)
    if i==-1: break
    ctx=s[i-200:i+200]
    if 'icon' not in ctx[:120]: # skip definition body
        print('IDX',i)
        print(ctx)
        print('---')
    pos=i+1
