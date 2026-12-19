const fs=require('fs');
function strings(file){
  const s=fs.readFileSync(file,'utf8');
  const re=/[\"']([^\"'\\n\\r]{2,200})[\"']/g;
  const out=[]; let m; while((m=re.exec(s))){ out.push(m[1]); }
  return [...new Set(out)];
}
const f=process.argv[2];
const keys=(process.argv[3]||'').split('|').filter(Boolean);
const all=strings(f);
const out = keys.length? all.filter(x=>keys.some(k=>x.toLowerCase().includes(k.toLowerCase()))) : all;
console.log(out.sort().join('\n'));
