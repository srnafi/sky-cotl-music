from pathlib import Path
s = Path(r"E:\Sky Cotl Music\analysis\src\_app__immutable__chunks__GMuWcSfb.js").read_text(encoding='utf-8', errors='ignore')
needle='audio-midi-model'
i=s.find(needle)
print(i)
print(s[i-200:i+200])
