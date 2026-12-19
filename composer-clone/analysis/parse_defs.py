from pathlib import Path
import re, json

s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
presets = json.loads(Path(r"E:\Sky Cotl Music\analysis\presets_parsed.json").read_text(encoding='utf-8'))

# find variable definitions that look like instrument defs:  Xx={displayName:`...`, ...}
# We'll capture var name and the object literal text roughly.
pattern = re.compile(r'([A-Za-z_$][A-Za-z0-9_$]*)=\{displayName:`([^`]+)`')
defs = []
for m in pattern.finditer(s):
    var = m.group(1)
    name = m.group(2)
    start = m.start() + len(var) + 1  # points to {
    # find matching brace
    depth=0
    end=None
    for i in range(start, min(len(s), start+8000)):
        if s[i]=='{': depth+=1
        elif s[i]=='}':
            depth-=1
            if depth==0:
                end=i+1
                break
    if end:
        defs.append((var,name,s[start:end]))

print('defs', len(defs))

# For each def determine notes source
def parse_notes_from_def(obj_text):
    # find notes:
    m = re.search(r'notes:(`([^`]+)`|\[)', obj_text)
    if not m:
        return ('unknown', None)
    if m.group(2):
        return ('preset', m.group(2))
    # explicit array - extract
    arr_start = obj_text.find('[', m.start())
    depth=0
    for i in range(arr_start, len(obj_text)):
        c=obj_text[i]
        if c=='[': depth+=1
        elif c==']':
            depth-=1
            if depth==0:
                arr_text = obj_text[arr_start:i+1]
                # extract file names
                files = re.findall(r'file:`([^`]+)`', arr_text)
                # also count notes
                count = len(re.findall(r'\{nominal', arr_text))
                return ('explicit', {'files': files, 'count': count, 'has_file_field': len(files)>0})
    return ('unknown', None)

# Map display names / vars to useful info
var_info = {}
for var, disp, obj in defs:
    notes = parse_notes_from_def(obj)
    var_info[var] = {'displayName': disp, 'notes': notes}

# Show all defs
for var, info in var_info.items():
    print(var, '|', info['displayName'], '|', info['notes'][0], '|', (info['notes'][1] if isinstance(info['notes'][1], str) else (len(info['notes'][1].get('files',[])) if isinstance(info['notes'][1], dict) else info['notes'][1])))

Path(r"E:\Sky Cotl Music\analysis\instrument_defs.json").write_text(json.dumps(var_info, ensure_ascii=False, indent=2), encoding='utf-8')
