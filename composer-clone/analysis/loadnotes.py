from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\weNjWfZz.js").read_text('utf-8',errors='ignore')
# look for how missing file is handled
i=s.find('this.instrumentData.notes.entries()')
print(s[i-100:i+500])
