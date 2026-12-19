from pathlib import Path
import re
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# look for GrandPiano: <var>
for name in ['GrandPiano','WinterPiano','LightGuitar','ToyUkulele','MantaOcarina','KrillHorn','TransverseFlute','TriumphHandPan','SmallBell','SFX_BassSynth','SFX_ChimeSynth','SFX_Dance','SFX_BirdCall','SFX_CrabCall','SFX_FishCall','SFX_SpiritMantaCall','SFX_JellyCall','SFX_MantaCall','SFX_MothCall']:
    # find name:Var pattern
    m = re.search(rf'\b{re.escape(name)}\s*:\s*([A-Za-z_$][A-Za-z0-9_$]*)', s)
    if m:
        print(name, '->', m.group(1))
    else:
        print(name, '-> NOT FOUND')
