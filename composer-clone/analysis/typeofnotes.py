from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# search for code that resolves a note preset string into note objects and assigns file names
# likely something like: resolveNotes or typeof notes === 'string'
patterns = ['typeof e.notes', 'typeof t.notes', 'typeof n.notes', 'notes:', 'presets', 'getNotes', 'resolveNotes', 'notePreset', 'buildNotes']
# look for "typeof" near "notes"
import re
for m in re.finditer(r"typeof\s+[A-Za-z_$0-9.]*notes", s):
    i=m.start()
    print(s[max(0,i-200):i+300])
    print('===')
