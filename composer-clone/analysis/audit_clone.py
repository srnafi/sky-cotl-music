from pathlib import Path
import re
root = Path(r"E:\Sky Cotl Music\clone")
# collect url-like refs from html/js/css/json
exts = {'.html','.js','.css','.json','.webmanifest','.txt','.svg'}
refs = set()
for p in root.rglob('*'):
    if not p.is_file(): 
        continue
    if p.suffix.lower() not in exts:
        continue
    try:
        s = p.read_text(encoding='utf-8', errors='ignore')
    except Exception:
        continue
    # find absolute-path refs
    for m in re.finditer(r"""(?:(?:src|href|content|url\(|from|import)\s*[:=(]\s*["']?)(/[^"'\s\)\(>]+)""", s, re.I):
        u = m.group(1).split('#')[0].split('?')[0]
        if u.startswith('//'): continue
        refs.add(u)
    # also catch "assets/..." and "/_app/..." inside JS strings
    for m in re.finditer(r"""["'`](\/(?:_app|assets|manifestData|blog)\/[^"'`\s)]+)["'`]""", s):
        u = m.group(1).split('#')[0].split('?')[0]
        refs.add(u)
    # catch relative? no, clone uses absolute

missing = []
for u in sorted(refs):
    local = root / u.lstrip('/').replace('/', '\\')
    if not local.exists():
        missing.append(u)
Path(r"E:\Sky Cotl Music\analysis\clone-missing-refs.txt").write_text('\n'.join(missing), encoding='utf-8')
print('refs', len(refs))
print('missing', len(missing))
for u in missing[:120]:
    print(u)
