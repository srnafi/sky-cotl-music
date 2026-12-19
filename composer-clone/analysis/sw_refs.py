from pathlib import Path
import re
s = Path(r"E:\Sky Cotl Music\analysis\assets\service-worker.js").read_text('utf-8', errors='ignore')
keep = sorted(set(re.findall(r'"(/[^"\s]+)"', s)))
# keep only relevant-ish
keep2=[u for u in keep if u.startswith('/_app/') or u.startswith('/assets/') or u.startswith('/manifestData/') or u in ('/favicon.ico','/logo192.png','/logo512.png','/manifest.json','/apple-touch-icon.png','/service-worker.js')]
Path(r"E:\Sky Cotl Music\analysis\sw-asset-refs.txt").write_text('\n'.join(keep2), encoding='utf-8')
print(len(keep2))
print('\n'.join(keep2[:25]))
