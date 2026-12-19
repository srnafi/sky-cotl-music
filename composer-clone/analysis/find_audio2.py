from pathlib import Path
s = Path(r"E:\Sky Cotl Music\analysis\src\_app__immutable__chunks__fCZxQY7k.js").read_text(encoding='utf-8', errors='ignore')
# find url builder for samples
for needle in ["assets/audio/", "sky", "Piano", "Metronome", "sample", "extension", ".mp3", ".wav"]:
    i=s.lower().find(needle.lower())
    if i!=-1:
        print('FOUND', needle, i)
        print(s[max(0,i-180):i+260])
        print('---')
