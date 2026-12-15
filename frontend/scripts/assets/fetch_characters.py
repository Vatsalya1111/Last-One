"""Download the CC0 Quaternius bodies and animation library from pinned commits: python fetch_characters.py <raw folder>"""
import json, os, sys, urllib.request
out = sys.argv[1]
CHAR = 'https://raw.githubusercontent.com/TM-fez/postapoc3-play/b89321edcb220a6ed570e015ce092b661ed8eb18/v7/models/'
UAL = 'https://raw.githubusercontent.com/J-Ponzo/gltf-universal-animation-library/e24c23cf2a1323488a3faa226ea7ea21f644b73e/glTF/'
def save(url, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with urllib.request.urlopen(url, timeout=90) as r, open(path, 'wb') as f:
        f.write(r.read())
for n in ('Female', 'Male'):
    for e in ('gltf', 'bin'):
        save(f'{CHAR}char/Superhero_{n}_FullBody.{e}', f'{out}/char/char/Superhero_{n}_FullBody.{e}')
for t in ('T_Eye_Brown.png', 'T_Superhero_Female_Normal.jpg', 'T_Superhero_Female_Dark_BaseColor.jpg', 'T_Superhero_Female_Roughness.jpg',
          'T_Superhero_Male_Normal.jpg', 'T_Superhero_Male_Dark.jpg', 'T_Superhero_Male_Roughness.jpg'):
    save(f'{CHAR}tex1k/{t}', f'{out}/char/tex1k/{t}')
for e in ('gltf', 'bin'):
    save(f'{UAL}AnimationLibrary_Godot_Standard.{e}', f'{out}/ual/AnimationLibrary_Godot_Standard.{e}')
# The source repository leaves out the hair and eye-normal textures; drop the references to them.
for n in ('Female', 'Male'):
    p = f'{out}/char/char/Superhero_{n}_FullBody'
    g = json.load(open(p + '.gltf'))
    images = [i for i, im in enumerate(g['images']) if im['uri'].startswith('../tex1k')]
    textures = [i for i, t in enumerate(g['textures']) if t['source'] in images]
    for m in g['materials']:
        for holder in (m, m.get('pbrMetallicRoughness', {})):
            for k in [k for k in holder if k.endswith('Texture')]:
                if holder[k]['index'] in textures:
                    holder[k]['index'] = textures.index(holder[k]['index'])
                else:
                    del holder[k]
    g['textures'] = [{**g['textures'][i], 'source': images.index(g['textures'][i]['source'])} for i in textures]
    g['images'] = [g['images'][i] for i in images]
    json.dump(g, open(p + '_clean.gltf', 'w'))
