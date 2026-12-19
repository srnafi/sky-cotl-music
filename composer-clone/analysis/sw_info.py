from pathlib import Path
# get service worker details
s = Path(r"E:\Sky Cotl Music\clone\service-worker.js").read_text('utf-8',errors='ignore')
# extract version/app id
import re
m=re.search(r'id:`([^`]+)`', s); print('id', m.group(1) if m else None)
m=re.search(r'storageId:`([^`]+)`', s); print('storageId', m.group(1) if m else None)
m=re.search(r'`(\d{4}-\d{2}-\d{2}_[0-9-]+)`', s); print('version', m.group(1) if m else None)
# precacheEntries
m=re.search(r'precacheEntries:\[([^\]]*)\]', s)
print('precacheEntries empty?', (m.group(1).strip()=='' ) if m else 'notfound')
# runtime caching rules
print('has runtimeCaching', 'runtimeCaching' in s)
print('skipWaiting false', 'skipWaiting:!1' in s or 'skipWaiting:!1' in s)
print('clientsClaim true', 'clientsClaim:!0' in s)
