from pathlib import Path
s=Path(r"E:\Sky Cotl Music\clone\composer\index.html").read_text("utf-8",errors="ignore")
i=s.lower().find('rel="manifest"')
print(i)
if i!=-1:
    print(s[i-20:i+220])
i=s.lower().find("apple-touch-icon")
print("apple", i)
i=s.lower().find("favicon")
print("fav", i)
