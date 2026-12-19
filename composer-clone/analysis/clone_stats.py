from pathlib import Path
# count files in clone
root = Path(r"E:\Sky Cotl Music\clone")
files = [p for p in root.rglob('*') if p.is_file()]
total = sum(p.stat().st_size for p in files)
print('files', len(files))
print('bytes', total)
# by type
from collections import Counter
ext=Counter(p.suffix.lower() for p in files)
print(ext.most_common(20))
