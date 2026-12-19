$base='http://127.0.0.1:4173'
$paths = @(
  '/',
  '/composer/',
  '/player/',
  '/vsrg-composer/',
  '/manifest.json',
  '/service-worker.js',
  '/_app/version.json',
  '/assets/audio-midi-model.json',
  '/assets/audio/reverb4.wav',
  '/assets/audio/MetronomeSFX/bar.mp3',
  '/assets/audio/sky/Piano/0.mp3',
  '/assets/audio/sky/Aurora/C4-C.mp3',
  '/assets/images/specy.png',
  '/robots.txt',
  '/sitemap.xml'
)
foreach($p in $paths){
  try {
    $r = Invoke-WebRequest -Uri ($base+$p) -UseBasicParsing -TimeoutSec 10
    "OK $($r.StatusCode) $p"
  } catch {
    $s=if($_.Exception.Response){[int]$_.Exception.Response.StatusCode}else{'ERR'}
    "MISS $s $p"
  }
}
