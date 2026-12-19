from pathlib import Path
import re
html = Path(r"E:\Sky Cotl Music\clone\composer\index.html").read_text('utf-8',errors='ignore')
for pat in [r'<title>([^<]+)</title>', r'name="description" content="([^"]+)"', r'property="og:url" content="([^"]+)"', r'rel="canonical" href="([^"]+)"']:
    m=re.search(pat, html)
    print(m.group(1) if m else None)
