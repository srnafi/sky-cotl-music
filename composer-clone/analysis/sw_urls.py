from pathlib import Path
import re
sw = Path(r"E:\Sky Cotl Music\analysis\assets\service-worker.js").read_text(encoding='utf-8', errors='ignore')
# look for url strings
# serwist precache manifests often look like [{url:"...",revision:"..."}]
urls = re.findall(r'url:"([^"]+)"', sw)
print('url_count', len(urls))
for u in urls[:30]:
    print(u)
# also look for audio
audio=[u for u in urls if 'audio' in u.lower()]
print('audio_count', len(audio))
for u in audio[:60]:
    print(u)
