from pathlib import Path
import re, json

s = Path(r"E:\Sky Cotl Music\clone\_app\immutable\chunks\BSP62GTY.js").read_text(encoding='utf-8', errors='ignore')
presets = json.loads(Path(r"E:\Sky Cotl Music\analysis\presets_parsed.json").read_text(encoding='utf-8'))

# instrument defs
pattern = re.compile(r'([A-Za-z_$][A-Za-z0-9_$]*)=\{displayName:`([^`]+)`')
defs = {}
for m in pattern.finditer(s):
    var = m.group(1)
    name = m.group(2)
    start = m.start() + len(var) + 1
    depth=0
    end=None
    for i in range(start, min(len(s), start+12000)):
        if s[i]=='{': depth+=1
        elif s[i]=='}':
            depth-=1
            if depth==0:
                end=i+1
                break
    if not end:
        continue
    obj = s[start:end]
    # notes
    nm = re.search(r'notes:(`([^`]+)`|\[)', obj)
    notes_kind=None; notes_val=None
    if nm:
        if nm.group(2):
            notes_kind='preset'; notes_val=nm.group(2)
        else:
            arr_start = obj.find('[', nm.start())
            depth=0
            for i in range(arr_start, len(obj)):
                c=obj[i]
                if c=='[': depth+=1
                elif c==']':
                    depth-=1
                    if depth==0:
                        arr_text = obj[arr_start:i+1]
                        notes_kind='explicit'
                        notes_val = arr_text
                        break
    # settings variants files
    variant_files = []
    for fm in re.finditer(r'files:\[([^\]]+)\]', obj):
        variant_files += re.findall(r'`([^`]+)`', fm.group(1))
    defs[var] = {'displayName': name, 'notes_kind': notes_kind, 'notes_val': notes_val, 'variant_files': variant_files, 'obj': obj}

# build folder->def var mapping
# from sky list in code: Piano.GrandPiano...
sky_list = "Piano.GrandPiano.Contrabass.Cello.Violin.Guitar.LightGuitar.Harp.Horn.KrillHorn.Trumpet.Saxophone.Pipa.WinterPiano.Xylophone.Flute.TransverseFlute.Panflute.Ocarina.MantaOcarina.Harmonica.Aurora.Kalimba.ToyUkulele.Drum.FortuneDrum.Cymbals.Bells.SmallBell.DunDun.HandPan.TriumphHandPan.SFX_SineSynth.SFX_BassSynth.SFX_ChimeSynth.SFX_TR-909.SFX_Dance.SFX_BirdCall.SFX_CrabCall.SFX_FishCall.SFX_SpiritMantaCall.SFX_JellyCall.SFX_MantaCall.SFX_MothCall".split('.')
genshin_list = ['Lyre','Vintage-Lyre','Zither','Old-Zither','Ukulele','LingeringEuphonia','LeapingSpiritPiano','HarmonicKey','DunDun','DjemDjemDrum','NightwindHorn','Vodyanitsa']

# also need to resolve which var each key uses.
# We know some: Piano->Me, Contrabass->H etc from var_info.
# Build displayName->var and also key->var by known mappings from the big table
# table around 99150 gave some (Piano:X,...) but X was wrong - that table was position tables, not instrument defs.
# Another map: find where instrument defs are collected. Look for `Piano:Me` maybe not.
# But we can map by displayName + known keys.
# Make manual/heuristic mapping from key name to def var by matching displayName.
name_to_var = {info['displayName']: var for var,info in defs.items()}

# also aliases
aliases = {
    'Vintage-Lyre': 'Vintage Lyre',
    'Old-Zither': 'Old Zither',
    'LeapingSpiritPiano': 'Leaping Spirit Piano',
    'LingeringEuphonia': 'Lingering Euphonia',
    'HarmonicKey': 'Harmonic Keys',
    'DjemDjemDrum': 'DjemDjem Drum',
    'NightwindHorn': 'Nightwind Horn',
    'GrandPiano': 'Grand Piano',
    'LightGuitar': 'Light Guitar',
    'ToyUkulele': 'Toy Ukulele',
    'MantaOcarina': 'Manta Ocarina',
    'WinterPiano': 'Winter Piano',
    'TransverseFlute': 'Transverse flute',
    'SmallBell': 'Small bell',
    'TriumphHandPan': 'Triumph HandPan',
    'KrillHorn': 'Tuned Krill Horn',
    'SFX_SineSynth': 'Sine Synth',
    'SFX_BassSynth': 'Bass Synth',
    'SFX_ChimeSynth': 'Chime Synth',
    'SFX_TR-909': 'TR-909',
    'SFX_Dance': 'Dance',
    'SFX_BirdCall': 'Bird Call',
    'SFX_CrabCall': 'Crab Call',
    'SFX_FishCall': 'Fish Call',
    'SFX_SpiritMantaCall': 'Spirit Manta Call',
    'SFX_JellyCall': 'Jelly Call',
    'SFX_MantaCall': 'Manta Call',
    'SFX_MothCall': 'Moth Call',
    'Aurora_Short': 'Aurora', # will need special handling
}

def resolve_var(key):
    # direct displayName match
    for var,info in defs.items():
        if info['displayName'] == key:
            return var
    if key in aliases:
        dn = aliases[key]
        for var,info in defs.items():
            if info['displayName'] == dn:
                return var
    # case-insensitive
    for var,info in defs.items():
        if info['displayName'].lower().replace(' ','') == key.lower().replace('-','').replace('_',''):
            return var
    return None

# compute required files for each instrument key
report = {}
for key in sky_list + genshin_list:
    var = resolve_var(key)
    if not var:
        report[key] = {'error':'no var', 'files': []}
        continue
    info = defs[var]
    files = []
    if info['notes_kind'] == 'preset':
        preset = presets.get(info['notes_val'])
        if preset is None:
            report[key] = {'error': f"missing preset {info['notes_val']}", 'files': []}
            continue
        # Et default file name is `${n}.mp3` where n is index
        for idx, note in enumerate(preset):
            # explicit file in note?
            if 'file' in note:
                files.append(note['file'])
            else:
                files.append(f"{idx}.mp3")
    elif info['notes_kind'] == 'explicit':
        arr = info['notes_val']
        explicit_files = re.findall(r'file:`([^`]+)`', arr)
        count = len(re.findall(r'\{nominal', arr))
        if explicit_files:
            files = explicit_files
        else:
            # default index-based
            files = [f"{i}.mp3" for i in range(count)]
    else:
        report[key] = {'error':'unknown notes kind', 'files': []}
        continue
    # add variant files
    for vf in info['variant_files']:
        if vf not in files:
            files.append(vf)
    report[key] = {'var': var, 'displayName': info['displayName'], 'notes_kind': info['notes_kind'], 'preset': info['notes_val'] if info['notes_kind']=='preset' else None, 'files': files}

Path(r"E:\Sky Cotl Music\analysis\instrument-file-plan.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')

# summary
for k,v in report.items():
    if 'error' in v:
        print('ERR', k, v['error'])
    else:
        print('OK', k, '->', v['displayName'], 'files=', len(v['files']))
