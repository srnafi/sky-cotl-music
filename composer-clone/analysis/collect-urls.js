const fs=require('fs');
const path=require('path');
const root='E:/Sky Cotl Music/analysis';
const files=[];
function walk(d){ for(const e of fs.readdirSync(d,{withFileTypes:true})){ const p=path.join(d,e.name); if(e.isDirectory()) walk(p); else if(/\.(js|css|html|json|txt)$/i.test(e.name)) files.push(p); } }
walk(path.join(root,'src'));
walk(path.join(root,'assets'));
for(const extra of ['composer.html','page_index.html']){ const p=path.join(root,extra); if(fs.existsSync(p)) files.push(p); }
const urls=new Set();
const re=/["'\(]((?:https?:\/\/sky-music\.specy\.app\/|\/)[^"'\)\s]+?\.(?:js|css|png|webp|svg|ico|json|woff2|woff|ttf|mp3|wav|ogg|m4a|webmanifest)(?:\?[^"'\)\s]*)?)["'\)]/g;
for(const f of files){
  const s=fs.readFileSync(f,'utf8');
  let m; while((m=re.exec(s))){ let u=m[1]; u=u.replace('https://sky-music.specy.app',''); if(u.startsWith('//')) continue; urls.add(u.split('?')[0]); }
}
for(const line of fs.readFileSync(path.join(root,'composer-refs.txt'),'utf8').split(/\r?\n/)){
  const v=line.trim(); if(!v) continue;
  if(v.startsWith('http')){ try{ const u=new URL(v); if(u.host==='sky-music.specy.app') urls.add(u.pathname); }catch{} }
  else if(v.startsWith('/')) urls.add(v);
}
// also include manifest-referenced icons/screenshots
for(const p of ['/favicon.ico','/logo192.png','/logo512.png','/apple-touch-icon.png','/manifest.json','/service-worker.js','/manifestData/main.webp','/manifestData/player.webp','/manifestData/composer.webp','/manifestData/zenkeyboard.webp']) urls.add(p);
fs.writeFileSync(path.join(root,'all-asset-urls.txt'), [...urls].sort().join('\n'));
console.log([...urls].length);
