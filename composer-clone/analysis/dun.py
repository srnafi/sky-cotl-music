from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# DunDun appears in both? sky list had DunDun and also genshin list had DunDun.
# find the two defs: re (genshin) has displayName DunDun, _e (sky) also has DunDun
# which one is used by which app?
# Look at the registry maps / app configs.
# Sky instruments list includes DunDun. Genshin includes DunDun.
# Check sky DunDun def (var _e)
i=s.find("const _e={displayName:`DunDun`") if False else s.find("_e={displayName:`DunDun`")
print(i)
print(s[i:i+220])
# genshin one
i2=s.find("re={displayName:`DunDun`")
print(i2)
print(s[i2:i2+220])
