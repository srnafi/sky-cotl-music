from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find the actual instrument registry object for sky (maps key -> def)
# Look for "Piano:Me" style in sky-specific object
# Maybe export name is different. Search for "Harmonica:Ce" or "MantaOcarina:ke"
for needle in ["MantaOcarina:ke","Harmonica:Ce","KrillHorn:De","TriumphHandPan:Xe","SFX_SineSynth:Ue"]:
    i=s.find(needle)
    print(needle, i)
