from pathlib import Path
import re
root = Path(r"E:\Sky Cotl Music\analysis\src")
pat = re.compile(r"https?://[^\s\"'`)\]]+")
hosts={}
for p in root.glob('*.js'):
    s=p.read_text(encoding='utf-8', errors='ignore')
    for m in pat.findall(s):
        host = re.sub(r'^(https?://[^/]+).*', r'\1', m)
        hosts.setdefault(host, set()).add(m)
for host in sorted(hosts):
    print('HOST', host)
    for u in sorted(list(hosts[host]))[:8]:
        print(' ', u)
