from pathlib import Path
import re
html = Path(r"E:\Sky Cotl Music\clone\composer\index.html").read_text("utf-8",errors="ignore")
# analytics
m=re.search(r'G-[A-Z0-9]+', html)
print('gtag in html?', m.group(0) if m else None)
# beacon token
m=re.search(r'"token":"([^"]+)"', html)
print('cf beacon token', m.group(1) if m else None)
# build version in html
m=re.search(r'"buildVersion"\s*:\s*"([^"]+)"', html)
print('buildVersion', m.group(1) if m else None)
# data-sveltekit
print('data-sveltekit-preload-data' in html)
# service worker registration is in JS, not HTML
