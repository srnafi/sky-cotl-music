from pathlib import Path
s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\weNjWfZz.js").read_text(encoding='utf-8', errors='ignore')
# find S and v and b
# they were imported from BSP62GTY as {A as o,Hn as s,V as c,Vn as l,c as u,fn as d,gt as f,in as p,jn as m,jt as h,kn as g,mn as _,on as v,pn as y,qn as b,rn as x,sn as S,xn as C}
# in code: r=S(this.name,this.settings), i=this.shape.labels; ... let n=r?.[e]??t.file
# also o=A? wait: "let r=S(this.name,this.settings)" means S is sn
# and "o as A" no. Let's just print around usage.
i = s.find('let r=S(')
print(s[max(0,i-200):i+300])
