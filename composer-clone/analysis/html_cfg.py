from pathlib import Path
import re
s = Path(r"E:\Sky Cotl Music\clone\composer\index.html").read_text('utf-8',errors='ignore')
m = re.search(r'base:\s*"([^"]*)"', s)
print('base=', m.group(1) if m else None)
m = re.search(r'assets:\s*"([^"]*)"', s)
print('assets=', m.group(1) if m else None)
m = re.search(r'version:\s*"([^"]*)"', s)
print('version=', m.group(1) if m else None)
