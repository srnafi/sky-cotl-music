from pathlib import Path
import re
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8', errors='ignore')
# collect all explicit mp3/wav filenames in instrument defs and also settings variant files
files = set(re.findall(r"`([^`]+\.(?:mp3|wav))`", s))
# filter to plausible audio file names
files = sorted([f for f in files if '/' not in f and '\\' not in f])
print(len(files))
for f in files:
    print(f)
