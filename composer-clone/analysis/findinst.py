from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8',errors='ignore')
names=['Lyre','Vintage-Lyre','Zither','Old-Zither','Ukulele','LingeringEuphonia','LeapingSpiritPiano','HarmonicKey','DunDun','DjemDjemDrum','NightwindHorn','Vodyanitsa']
for name in names:
    needle = f'displayName:`{name}`'
    i=s.find(needle)
    if i==-1:
        i=s.lower().find(name.lower())
    print(name, 'found' if i!=-1 else 'NOT FOUND')
i=s.find("displayName:`Lyre`")
print('---')
print(s[i:i+900])
