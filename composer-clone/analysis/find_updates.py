from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\nodes\0.BqAZDWYe.js").read_text("utf-8",errors="ignore")
# find updates
for needle in ["updates.json","raw.githubusercontent","githubusercontent","checkUpdate","updateMessage"]:
    i=s.lower().find(needle.lower())
    if i!=-1:
        print("FOUND", needle, i)
        print(s[max(0,i-180):i+260])
        print("---")
