from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find the map object that contains Piano:X,GrandPiano:X,...
needle = 'Piano:X,GrandPiano:X'
i = s.find(needle)
print(i)
# get full object
start=s.rfind('{',0,i)
depth=0
end=None
for j in range(start,len(s)):
    if s[j]=='{': depth+=1
    elif s[j]=='}':
        depth-=1
        if depth==0:
            end=j+1
            break
obj=s[start:end]
print(len(obj))
print(obj)
