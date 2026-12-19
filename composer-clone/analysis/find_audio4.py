from pathlib import Path
s = Path(r"E:\Sky Cotl Music\analysis\src\_app__immutable__chunks__weNjWfZz.js").read_text(encoding='utf-8', errors='ignore')
# find sample loading
for needle in ['assets/audio', 'sky/', 'Piano', '.mp3', 'getBuffers', 'loadInstrument', 'fetch', 'buffers']:
    i=s.lower().find(needle.lower())
    if i!=-1:
        print('FOUND', needle, i)
        print(s[max(0,i-180):i+260])
        print('---')
        break
# also search for "notes" and "folder"
for needle in ['folder', 'notes.', 'instrumentName']:
    i=s.lower().find(needle.lower())
    if i!=-1:
        print('FOUND2', needle, i)
        print(s[max(0,i-160):i+220])
        print('===')
        if needle=='folder':
            pass
