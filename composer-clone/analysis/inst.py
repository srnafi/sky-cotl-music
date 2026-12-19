from pathlib import Path
# The instrument name list in BSP is the Sky app instrument list (12). 
# But the actual audio folder names used in path are this.name (instrument IDs/names) and file names like m60.mp3 etc.
# Also there may be more instruments than the 12 in list? Let's inspect BSP around instrument definitions more.
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text('utf-8',errors='ignore')
# find "const" blocks that define instruments with notes arrays
# look for displayName / family / notes:[{file:
import re
# find object literals containing file:`m48.mp3`
# get names around file arrays
# search for patterns: {displayName:`...`,...notes:[{file:
for m in re.finditer(r"displayName:`([^`]+)`[^{}]{0,300}?notes:\[", s):
    print('DISP', m.group(1))
# also look for variable names assigned
for m in re.finditer(r"([A-Za-z0-9_$]+)=\{displayName:`([^`]+)`", s):
    print('VAR', m.group(1), '=>', m.group(2))
