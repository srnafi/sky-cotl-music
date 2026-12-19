from pathlib import Path
import re, json
root = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks")
text = ''
for p in root.glob('*.js'):
    text += p.read_text(encoding='utf-8', errors='ignore') + "\n"
# find instrument objects by looking for name-like patterns near notes arrays with file:
# crude but effective: capture ... { ... name? ... notes:[{file:`...`} ...] ...}
# Also capture instrument key names from contexts like name:`Piano` maybe not directly; easier: find all file:`xxx.mp3`
files = sorted(set(re.findall(r"file:`([^`]+\.mp3)`", text)))
print('mp3_files', len(files))
print(files[:30])
# find instrument names by looking for "name:" in objects that include notes/file? hard.
# alternative: look for `${this.name}/${n}` pattern gave us structure; instrument names appear as list entries and as folder names.
# gather quoted names that also appear as directory-like in audio paths by scanning for "/Piano/" style? not in JS.
# But we can look for instrument list in BSP chunk.
