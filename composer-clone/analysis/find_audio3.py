from pathlib import Path
s = Path(r"E:\Sky Cotl Music\analysis\src\_app__immutable__chunks__fCZxQY7k.js").read_text(encoding='utf-8', errors='ignore')
# look around where samples are loaded
# find 'Piano' or 'assets/audio/sky' or fetch patterns
idx = 0
hits=[]
for needle in ['audio/sky', 'Piano', '/assets/audio', 'getAudioBuffer', 'load(', 'fetch(']:
    i=s.lower().find(needle.lower())
    if i!=-1:
        hits.append((needle,i))
print(hits[:10])
# show around "audio/sky"
i=s.find('audio/sky')
if i==-1:
    # search differently
    i=s.find('audio')
print('audio idx', i)
print(s[max(0,i-250):i+350])
