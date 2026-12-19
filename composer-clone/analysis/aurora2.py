from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find "Aurora" def again and also look at how variant settings resolve to file list
i = s.find("displayName:`Aurora`")
# show more context including after
start = s.rfind('{', 0, i)
# find end
depth=0
end=None
for j in range(start,len(s)):
    if s[j]=='{': depth+=1
    elif s[j]=='}':
        depth-=1
        if depth==0:
            end=j+1
            break
print(s[start:end+200])
