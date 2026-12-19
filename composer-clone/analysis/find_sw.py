from pathlib import Path
# find service worker registration
for p in Path(r"E:\Sky Cotl Music\clone\_app\immutable").rglob("*.js"):
    s=p.read_text("utf-8",errors="ignore")
    if "serviceWorker" in s and "register" in s:
        i=s.find("serviceWorker")
        print(p.name)
        print(s[max(0,i-200):i+300])
        print("===")
        break
