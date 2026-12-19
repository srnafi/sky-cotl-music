from pathlib import Path
import re, json, os, urllib.request

base = 'https://sky-music.specy.app'
clone = Path(r"E:\Sky Cotl Music\clone")
chunks_text = ''
for p in (clone / '_app/immutable/chunks').glob('*.js'):
    chunks_text += p.read_text(encoding='utf-8', errors='ignore') + "\n"

# instrument names used as folder names in sky app
# from sky config list
sky_list = "Piano.GrandPiano.Contrabass.Cello.Violin.Guitar.LightGuitar.Harp.Horn.KrillHorn.Trumpet.Saxophone.Pipa.WinterPiano.Xylophone.Flute.TransverseFlute.Panflute.Ocarina.MantaOcarina.Harmonica.Aurora.Kalimba.ToyUkulele.Drum.FortuneDrum.Cymbals.Bells.SmallBell.DunDun.HandPan.TriumphHandPan.SFX_SineSynth.SFX_BassSynth.SFX_ChimeSynth.SFX_TR-909.SFX_Dance.SFX_BirdCall.SFX_CrabCall.SFX_FishCall.SFX_SpiritMantaCall.SFX_JellyCall.SFX_MantaCall.SFX_MothCall".split('.')
# also genshin ones from observed list
genshin_list = ['Lyre','Vintage-Lyre','Zither','Old-Zither','Ukulele','LingeringEuphonia','LeapingSpiritPiano','HarmonicKey','DunDun','DjemDjemDrum','NightwindHorn','Vodyanitsa']
all_instruments = sorted(set(sky_list + genshin_list))

# explicit files from chunks
explicit = set(re.findall(r"`([^`]+\.(?:mp3|wav))`", chunks_text))
explicit = [f for f in explicit if '/' not in f and '\\' not in f and not f.startswith('${')]

# also presets imply file names: m${nominal}?? no, Et uses `${n}.mp3` default (index), not nominal.
# But we need to be smart: for preset-based instruments, files are 0.mp3..N-1.mp3 (by Et: file default `${n}.mp3`)
presets = json.loads(Path(r"E:\Sky Cotl Music\analysis\presets_parsed.json").read_text(encoding='utf-8'))
# instrument defs: determine which use which preset or explicit notes
s = (clone / '_app/immutable/chunks/BSP62GTY.js').read_text(encoding='utf-8', errors='ignore')

# Map var -> instrument key name by scanning object patterns "Key:Var" is hard because values are vars.
# but we can find for each instrument def var its displayName and notes.
# Build var->(displayName, notesToken)
def find_def(display_name):
    # find `displayName:`display_name``
    needle = f"displayName:`{display_name}`"
    i = s.find(needle)
    if i == -1:
        return None
    # get notes token after this point
    j = s.find('notes:', i)
    k = s.find('}', j)
    # but notes can be array; handle
    seg = s[j:j+200]
    m = re.search(r"notes:(`[^`]+`|\[)", seg)
    if not m: return {'notes':'unknown','seg':seg}
    token = m.group(1)
    if token.startswith('`'):
        return {'notes_preset': token.strip('`')}
    # explicit array
    # extract array
    arr_start = j + seg.find('[')
    depth=0
    for x in range(arr_start, len(s)):
        c=s[x]
        if c=='[': depth+=1
        elif c==']':
            depth-=1
            if depth==0:
                arr = s[arr_start:x+1]
                return {'notes_explicit': arr}
    return {'notes':'unknown'}

# Need mapping from instrument folder name to displayName/def
# From source we know some: Piano->Piano, etc. Also GrandPiano uses Piano def? check.
# We'll brute force by trying common names and also use the known var defs.
# Build name->def by looking up instrument folder names that appear as keys in known maps? easier: use the list.
# For Sky, folder name == key like 'Piano', 'LightGuitar', 'SFX_TR-909' etc.
# For each, we need to know which definition it uses.
# We saw registry-like maps in code: {Piano:X,GrandPiano:X,...} etc in some tables.
# Let's extract those mappings.
# Find "tables:Object.freeze({" or the big map around 99149
m = re.search(r"tables:Object\.freeze\(\{([^}]+(?:\{[^}]*\}[^}]*)*)\}\)", s)
# Not reliable. Instead look for the actual instrument objects map by searching for 'GrandPiano:X'
idx = s.find('GrandPiano:X')
print('grandpiano map idx', idx)
# find the surrounding object
# go back to nearest '{'
start = s.rfind('{', 0, idx)
end = s.find('}', idx)
# but object may be larger
# find matching brace
depth=0
obj_start=None
for i in range(idx, -1, -1):
    if s[i]=='}': depth+=1
    elif s[i]=='{':
        if depth==0:
            obj_start=i
            break
        depth-=1
# find matching end
depth=0
obj_end=None
for i in range(obj_start, len(s)):
    if s[i]=='{': depth+=1
    elif s[i]=='}':
        depth-=1
        if depth==0:
            obj_end=i+1
            break
obj = s[obj_start:obj_end]
print('obj len', len(obj))
# parse entries like Name:Var or "SFX_TR-909":Var
entries = re.findall(r'([A-Za-z0-9_\-"]+):([A-Za-z_$0-9]+)', obj)
name_to_var = {}
for k,v in entries:
    k=k.strip('"')
    name_to_var[k]=v
print('entries', len(name_to_var))
for k in ['Piano','GrandPiano','Aurora','SFX_TR-909','DunDun','Drum']:
    print(k, '->', name_to_var.get(k))

Path(r"E:\Sky Cotl Music\analysis\sky_inst_map.json").write_text(json.dumps(name_to_var, indent=2), encoding='utf-8')
