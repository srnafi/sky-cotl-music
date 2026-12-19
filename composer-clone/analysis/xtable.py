from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
# find the actual sky instrument registry map: which var corresponds to which key?
# We saw "Piano:X,GrandPiano:X..." but X was not an instrument def var (X was empty object?). Need to resolve.
# Find X definition
i=s.find('X={displayName')
print('X display', i)
# find 'X=' near the table
i=s.find('},X=Object') 
print(i)
print(s[i:i+200])
# maybe X is a table mapping names? Wait look at the big table again.
# It was: {Piano:X,GrandPiano:X,...,Aurora:X,Aurora_Short:X,Bells:wr,HandPan:Tr,Drum:Cr,...}
# So X maps to same thing for many instruments - probably the standard 15-note position table.
# Yes: Object.freeze([60,62,...]) style. That fits.
