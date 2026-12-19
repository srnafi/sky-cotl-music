from pathlib import Path
root = Path(r"E:\Sky Cotl Music\clone")
# count audio files per instrument
for app in ['sky','genshin']:
    base = root/'assets'/'audio'/app
    if not base.exists():
        continue
    total=0
    for d in sorted(base.iterdir()):
        if d.is_dir():
            n=len(list(d.glob('*.mp3')))
            total+=n
            print(app, d.name, n)
    print(app,'TOTAL',total)
