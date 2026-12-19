from pathlib import Path
s = Path(r"E:\Sky Cotl Music\analysis\src\_app__immutable__chunks__GMuWcSfb.js").read_text(encoding='utf-8', errors='ignore')
needle='DN4TpbUL'
i=s.find(needle)
print(i)
print(s[max(0,i-160):i+280])
