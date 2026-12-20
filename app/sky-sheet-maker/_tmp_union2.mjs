import fs from 'fs';
import { parseMidiBuffer } from './src/parseMidi.ts';
function load(p){ const buf=fs.readFileSync(p); const ab=buf.buffer.slice(buf.byteOffset, buf.byteOffset+buf.byteLength); return parseMidiBuffer(ab,p); }
function qtimes(file, shift=0.771){
  const midi=load(file);
  const bpm=76; const sixteenth=60/bpm/4;
  const notes=midi.notes.map(n=>({t:n.time-shift,d:n.duration,m:n.midi})).filter(n=>n.t>=-0.05).sort((a,b)=>a.t-b.t||a.m-b.m);
  const groups=[]; for(const ev of notes){ const g=groups[groups.length-1]; if(g&&Math.abs(ev.t-g.t)<=0.06) g.events.push(ev); else groups.push({t:ev.t,events:[ev]}); }
  const q=new Set();
  for(const g of groups){ const qi=Math.round(g.t/sixteenth); q.add(Math.round(qi*sixteenth*1000)); }
  return q;
}
const v3=JSON.parse(fs.readFileSync('../../references/surinukeru-kokoro/output/backup_cello_split_v3/Surinukeru_Kokoro_PianoViolinCello_recorded_SkyMusicNightly.json','utf8'));
const v3pStarts=[...new Set(v3.tracks[0].notes.map(n=>n[1]))].sort((a,b)=>a-b);
const qOther=qtimes('../../references/surinukeru-kokoro/transcription_piano_other.mid',0.771);
const qPiano=qtimes('../../references/surinukeru-kokoro/transcription_piano.mid',0.786);
const qO=qtimes('../../references/surinukeru-kokoro/transcription_other.mid',0.771);
const qRaw=qtimes('../../references/surinukeru-kokoro/transcription_raw.mid',0.781);
const union=new Set([...qOther,...qPiano,...qO,...qRaw]);
const missing=v3pStarts.filter(t=>!union.has(t));
console.log('missing from union', missing.length, 'of', v3pStarts.length);
console.log(missing.slice(0,30));
