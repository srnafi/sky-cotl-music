const fs=require('fs');
function strings(file){
  const s=fs.readFileSync(file,'utf8');
  const re=/["']([^"'\n\r]{2,180})["']/g;
  const out=[]; let m;
  while((m=re.exec(s))){ out.push(m[1]); }
  return [...new Set(out)];
}
const s=strings('E:/Sky Cotl Music/analysis/src/_app__immutable__nodes__0.BqAZDWYe.js');
const out=s.filter(x=>x.startsWith('/')||x.includes('specy')||x.includes('assets/')||x.includes('manifest')||x.includes('audio')||x.includes('.png')||x.includes('.webp')||x.includes('.mp3')||x.includes('.wav')||x.includes('.ico')||x.includes('http'));
fs.writeFileSync('E:/Sky Cotl Music/analysis/node0-urls.txt', out.sort().join('\n'));
console.log('ok', out.length);
