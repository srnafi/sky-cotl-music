import fs from 'fs';
import { parseMidiBuffer } from './src/parseMidi.ts';
function load(p){ const buf=fs.readFileSync(p); const ab=buf.buffer.slice(buf.byteOffset, buf.byteOffset+buf.byteLength); return parseMidiBuffer(ab,p); }
function stats(name,m){
  const ms=m.notes.map(n=>n.midi);
  const low=ms.filter(x=>x<60).length;
  const sus=m.notes.filter(n=>n.duration>=0.45).length;
  console.log(name, 'notes',m.notes.length,'low<60',low,'sust>=0.45',sus,'min',Math.min(...ms),'max',Math.max(...ms),'dur',m.duration.toFixed(2));
}
for(const n of ['transcription_piano.mid','transcription_other.mid','transcription_piano_other.mid','transcription_raw.mid']){
  stats(n, load('../../references/surinukeru-kokoro/'+n));
}
