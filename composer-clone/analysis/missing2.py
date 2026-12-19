from pathlib import Path
import re
root=Path(r"E:\Sky Cotl Music\clone")
exts={".html",".js",".css",".json",".webmanifest",".txt",".svg"}
refs=set()
for p in root.rglob("*"):
    if not p.is_file() or p.suffix.lower() not in exts: continue
    s=p.read_text(encoding="utf-8",errors="ignore")
    for m in re.finditer(r"""["'`](\/(?:_app|assets|manifestData|blog)\/[^"'`\s)]+)["'`]""", s):
        u=m.group(1).split("#")[0].split("?")[0]
        refs.add(u)
missing=[]
for u in sorted(refs):
    local = root / u.lstrip("/").replace("/", "\\")
    if not local.exists():
        missing.append(u)
print("missing", len(missing))
for m in missing:
    print(m)
