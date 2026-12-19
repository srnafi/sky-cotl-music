from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\composer\index.html").read_text('utf-8',errors='ignore')
# print the kit.start block
i=s.find('kit.start')
print(s[i:i+500])
