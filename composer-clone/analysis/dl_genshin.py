import json, os, threading, urllib.request
from pathlib import Path

plan = json.loads(Path(r"E:\Sky Cotl Music\analysis\instrument-file-plan.json").read_text(encoding="utf-8"))
clone = Path(r"E:\Sky Cotl Music\clone")
base='https://genshin-music.specy.app'
genshin=['Lyre','Vintage-Lyre','Zither','Old-Zither','Ukulele','LingeringEuphonia','LeapingSpiritPiano','HarmonicKey','DunDun','DjemDjemDrum','NightwindHorn','Vodyanitsa']

tasks = []
for name in genshin:
    for f in plan[name]['files']:
        url = f"{base}/assets/audio/genshin/{name}/{f}"
        dest = clone / 'assets' / 'audio' / 'genshin' / name / f
        if not dest.exists() or dest.stat().st_size == 0:
            tasks.append({'url':url,'dest':str(dest)})

lock = threading.Lock()
ok = 0
err = []
idx = 0

def worker():
    global ok, idx
    while True:
        with lock:
            if idx >= len(tasks):
                return
            t = tasks[idx]
            idx += 1
        dest = Path(t['dest'])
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

threads = [threading.Thread(target=worker) for _ in range(12)]
for th in threads: th.start()
for th in threads: th.join()
print('ok', ok, 'err', len(err))
for e in err[:20]:
    print('ERR', e['url'], '::', e['err'][:120])
