from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8',errors='ignore')
names=['Lyre','Vintage-Lyre','Zither','Old-Zither','Ukulele','LingeringEuphonia','LeapingSpiritPiano','HarmonicKey','DunDun','DjemDjemDrum','NightwindHorn','Vodyanitsa']
# find each displayName definition context
for name in names:
    # try displayName:`name` or `Vintage Lyre` variants
    candidates = [f"displayName:`{name}`"]
    if name == 'Vintage-Lyre':
        candidates.append("displayName:`Vintage Lyre`")
    if name == 'Old-Zither':
        candidates.append("displayName:`Old Zither`")
    if name == 'HarmonicKey':
        candidates.append("displayName:`Harmonic Keys`")
    if name == 'DjemDjemDrum':
        candidates.append("displayName:`DjemDjem Drum`")
    if name == 'NightwindHorn':
        candidates.append("displayName:`Nightwind Horn`")
    if name == 'LeapingSpiritPiano':
        candidates.append("displayName:`Leaping Spirit Piano`")
    if name == 'LingeringEuphonia':
        candidates.append("displayName:`Lingering Euphonia`")
    found=False
    for c in candidates:
        i=s.find(c)
        if i!=-1:
            # get to notes part
            snippet=s[i:i+500]
            print('NAME', name, '=>', c)
            print(snippet)
            print('---')
            found=True
            break
    if not found:
        print('NOTFOUND', name)
