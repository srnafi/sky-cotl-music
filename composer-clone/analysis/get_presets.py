from pathlib import Path
import re, json

s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8', errors='ignore')

# extract presets
# standard-21 / ukulele-21 / drums-8 in ne
# standard-15 / drums-8 / bells-8 / handpan-8 / synth-8 in z
presets = {}

def grab_preset(name, text):
    # find "name":[ ... ] allowing nested braces
    marker = f'"{name}":['
    i = text.find(marker)
    if i == -1:
        marker = f"{name}:["
        i = text.find(marker)
    if i == -1:
        return None
    # parse manually by bracket counting
    i = text.find('[', i)
    depth=0
    start=i
    for j in range(i, len(text)):
        c=text[j]
        if c=='[': depth+=1
        elif c==']':
            depth-=1
            if depth==0:
                return text[start:j+1]
    return None

for name in ['standard-21','ukulele-21','drums-8','standard-15','bells-8','handpan-8','synth-8','drums-4']:
    v = grab_preset(name, s)
    presets[name]=v
    print(name, 'FOUND' if v else 'MISSING', len(v) if v else 0)

# save presets raw
Path(r"E:\Sky Cotl Music\analysis\presets_raw.txt").write_text('\n\n'.join([f'## {k}\n{v}' for k,v in presets.items()]), encoding='utf-8')
