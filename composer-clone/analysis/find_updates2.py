from pathlib import Path
# look for the github updates url in all chunks
for p in Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks").rglob("*.js"):
    s=p.read_text("utf-8",errors="ignore")
    if "githubusercontent" in s.lower() or "updates.json" in s.lower():
        i=s.lower().find("githubusercontent")
        if i==-1: i=s.lower().find("updates.json")
        print(p.name)
        print(s[max(0,i-220):i+320])
        print("===")
