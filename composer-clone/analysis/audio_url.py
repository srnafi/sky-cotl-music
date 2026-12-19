from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\weNjWfZz.js").read_text(encoding='utf-8', errors='ignore')
# show around the audio URL construction with more context
i=s.find("assets/audio/${s.id}/${this.name}/${n}")
print(s[i-260:i+120])
