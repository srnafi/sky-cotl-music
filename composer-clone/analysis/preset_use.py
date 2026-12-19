from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# look for "file" being assigned to preset notes or for a function that expands presets
# search for `file:` pattern in context of presets
import re
# find where ne and z are used
for m in re.finditer(r"\bne\b|\bz\b", s):
    i=m.start()
    ctx=s[max(0,i-60):i+120]
    if 'standard-21' in ctx or 'standard-15' in ctx or 'notes' in ctx.lower() and ('map' in ctx or 'file' in ctx):
        print(ctx)
        print('---')
