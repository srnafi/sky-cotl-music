import json, os, threading, urllib.request
from pathlib import Path

tasks = json.loads(Path(r"E:\Sky Cotl Music\analysis\download-audio.json").read_text(encoding='utf-8'))
clone = Path(r"E:\Sky Cotl Music\clone")

lock = threading.Lock()
ok = 0
skip = 0
err = []
idx = 0

def worker():
    global ok, skip, idx
    while True:
        with lock:
            if idx >= len(tasks):
                return
            t = tasks[idx]
            idx += 1
        dest = Path(t['dest'])
        if dest.exists() and dest.stat().st_size > 0:
            with lock: skip += 1
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        try:
            req = urllib.request.Request(t['url'], headers={'User-Agent':'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=30) as r:
                data = r.read()
            tmp = str(dest) + '.tmp'
            with open(tmp, 'wb') as f:
                f.write(data)
            os.replace(tmp, str(dest))
            with lock: ok += 1
        except Exception as e:
            with lock:
                err.append({'url':t['url'], 'err': str(e)})

threads = [threading.Thread(target=worker) for _ in range(16)]
for th in threads: th.start()
for th in threads: th.join()

Path(r"E:\Sky Cotl Music\analysis\download-audio-result.json").write_text(json.dumps({'ok':ok,'skip':skip,'err':err[:50],'err_count':len(err)}, indent=2), encoding='utf-8')
print('ok', ok, 'skip', skip, 'err', len(err))
for e in err[:20]:
    print('ERR', e['url'], '::', e['err'][:120])
