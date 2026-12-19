from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find actual instrument definition registry (audio defs)
# look for pattern: {Aurora:pe,... Piano:Me,...}
# search for "Contrabass:H" (we know H is contrabass var)
idx = s.find('Contrabass:H')
print(idx)
# get object around it
start=s.rfind('{',0,idx)
# find matching
depth=0
end=None
for i in range(start,len(s)):
    if s[i]=='{': depth+=1
    elif s[i]=='}':
        depth-=1
        if depth==0:
            end=i+1
            break
obj=s[start:end]
print(len(obj))
print(obj[:1200])
