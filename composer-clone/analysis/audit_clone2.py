from pathlib import Path
import re
root = Path(r"E:\Sky Cotl Music\clone")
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
    for m in re.finditer(r"""(?:src|href|content)\s*=\s*["']([^"']+)["']""", s, re.I):
        u = m.group(1).split('#')[0].split('?')[0]
        if u.startswith('//') or u.startswith('data:') or u.startswith('mailto:') or u.startswith('https:') or u.startswith('http:'):
            continue
        if u.startswith('/'):
            refs.add(u)
    for m in re.finditer(r"""["'`](\/(?:_app|assets|manifestData|blog)\/[^"'`\s)]+)["'`]""", s):
        u = m.group(1).split('#')[0].split('?')[0]
        refs.add(u)
missing = []
for u in sorted(refs):
    local = root / u.lstrip('/').replace('/', '\\')
    if not local.exists():
        missing.append(u)
Path(r"E:\Sky Cotl Music\analysis\clone-missing-refs2.txt").write_text('\n'.join(missing), encoding='utf-8')
print('refs', len(refs))
print('missing', len(missing))
for u in missing[:120]:
    print(u)
