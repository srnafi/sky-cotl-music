$base='https://sky-music.specy.app/assets/audio/sky'
$names = "Piano","GrandPiano","Contrabass","Cello","Violin","Guitar","LightGuitar","Harp","Horn","KrillHorn","Trumpet","Saxophone","Pipa","WinterPiano","Xylophone","Flute","TransverseFlute","Panflute","Ocarina","MantaOcarina","Harmonica","Aurora","Kalimba","ToyUkulele","Drum","FortuneDrum","Cymbals","Bells","SmallBell","DunDun","HandPan","TriumphHandPan","SFX_SineSynth","SFX_BassSynth","SFX_ChimeSynth","SFX_TR-909","SFX_Dance","SFX_BirdCall","SFX_CrabCall","SFX_FishCall","SFX_SpiritMantaCall","SFX_JellyCall","SFX_MantaCall","SFX_MothCall"
foreach($n in $names){
  try {
    $r = Invoke-WebRequest -Uri "$base/$n/0.mp3" -Method Head -UseBasicParsing -TimeoutSec 20
    "OK $n $($r.StatusCode) $($r.Headers.'Content-Length')"
  } catch {
    $status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 'ERR' }
    "MISS $n $status"
  }
}
