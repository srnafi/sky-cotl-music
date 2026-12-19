from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\weNjWfZz.js").read_text('utf-8', errors='ignore')
# show the imports and the audio path line
print(s[:400])
print('---')
i=s.find('assets/audio/')
print(s[i-120:i+260])
