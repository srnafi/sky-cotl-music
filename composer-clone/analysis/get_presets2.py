from pathlib import Path
import re, json

s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8', errors='ignore')

# presets
def extract_array_after(marker):
    i = s.find(marker)
    if i == -1:
        return None
    i = s.find('[', i)
    depth=0
    start=i
    for j in range(i, len(s)):
        c=s[j]
        if c=='[': depth+=1
        elif c==']':
            depth-=1
            if depth==0:
                return s[start:j+1]
    return None

presets = {}
for name in ["standard-21","ukulele-21","drums-8","standard-15","drums-4","bells-8","handpan-8","synth-8"]:
    presets[name]=extract_array_after(f'"{name}":') or extract_array_after(f'{name}:')
    print(name, bool(presets[name]))

# parse a JS-ish object array into python-ish by simple tokenization is annoying.
# Instead, count items by counting '{nominal'
for k,v in presets.items():
    if not v: continue
    n = len(re.findall(r'\{nominal', v))
    print('count', k, n)

Path(r"E:\Sky Cotl Music\analysis\presets.json").write_text(json.dumps(presets), encoding='utf-8')
