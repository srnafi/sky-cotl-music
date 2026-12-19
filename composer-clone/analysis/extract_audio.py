from pathlib import Path
import re, json, os, urllib.request

root = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks")
text = ''
for p in root.glob('*.js'):
    text += p.read_text(encoding='utf-8', errors='ignore') + "\n"

# instrument names appear in list like [`Lyre`,...] and also as this.name in audio path.
# collect quoted tokens that look like instrument names
# From BSP we saw list.
m = re.search(r"instruments:\{list:\[(.*?)\],defaultVolume", text, re.S)
insts = []
if m:
    insts = re.findall(r"`([^`]+)`", m.group(1))
print('LIST_INSTRS', insts)

# also find all instrument-like object names by looking for name:'X'? not obvious.
# Find all string literals that appear as `${...}/${this.name}/${n}` context impossible statically except names.
# But also gather all file names mXX.mp3 etc
files = sorted(set(re.findall(r"file:`([^`]+)`", text)))
print('FILES', len(files))
print(files)

# also find any explicit audio path strings
paths = sorted(set(re.findall(r"assets/audio/[^\"'`\s)]+", text)))
print('AUDIO_PATHS', paths[:40])
