from pathlib import Path
import re, json

s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8', errors='ignore')

# extract preset names mapped in ne/z
# we already know preset contents sizes; now get actual entries
def parse_js_array_of_objects(arr_text):
    # very rough parser for these specific arrays
    # convert backticks to quotes for keys/strings we care about, handle !1/!0
    t = arr_text
    # replace `...` with "..."
    t = re.sub(r"`([^`]*)`", lambda m: '"' + m.group(1).replace('\\','\\\\').replace('"','\\"') + '"', t)
    t = t.replace('!0','true').replace('!1','false')
    # quote unquoted keys
    t = re.sub(r'(\{|,)\s*([A-Za-z_][A-Za-z0-9_]*)\s*:', r'\1"\2":', t)
    # remove trailing undefined-ish? none
    # handle numbers as is
    try:
        return json.loads(t)
    except Exception as e:
        # debug
        return None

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

preset_names = ["standard-21","ukulele-21","drums-8","standard-15","drums-4","bells-8","handpan-8","synth-8"]
presets = {}
for name in preset_names:
    raw = extract_array_after(f'"{name}":')
    obj = parse_js_array_of_objects(raw) if raw else None
    presets[name]=obj
    print(name, 'ok' if obj else 'FAIL', len(obj) if obj else 0)

Path(r"E:\Sky Cotl Music\analysis\presets_parsed.json").write_text(json.dumps(presets, indent=2), encoding='utf-8')
