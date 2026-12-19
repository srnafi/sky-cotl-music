from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\weNjWfZz.js").read_text(encoding='utf-8', errors='ignore')
# find import of s
print(s[:200])
# also find where s is defined/imported
# import{l as a}from"./DhBc5yXN.js";import{... sn as S,xn as C}from"./BSP62GTY.js";import{a as w,o as T}from"./Dkax7fYI.js"
# wait - in earlier snippet I saw `${a}/assets/audio/${s.id}/${this.name}/${n}` but s was not imported as that?
# Let's look around.
i=s.find("assets/audio/${s.id}")
print(s[i-120:i+200])
