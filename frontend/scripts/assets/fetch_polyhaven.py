"""Download CC0 models, textures and one sky from the Poly Haven API (1k versions)."""
import json, os, sys, urllib.request
out = sys.argv[1]
def get(u, raw=False):
    r = urllib.request.Request(u, headers={'User-Agent': 'asset-fetch'})
    d = urllib.request.urlopen(r, timeout=90).read()
    return d if raw else json.loads(d)
def save(u, p):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    d = get(u, True); open(p, 'wb').write(d); return len(d)
total = 0
for a in ['concrete_road_barrier','covered_car','rock_moss_set_01','street_lamp_01','wooden_crate_02','Barrel_01','metal_office_desk','steel_frame_shelves_03','rock_face_01']:
    g = get(f'https://api.polyhaven.com/files/{a}')['gltf']['1k']['gltf']
    n = save(g['url'], f'{out}/{a}/{a}.gltf')
    for k, v in g['include'].items():
        assert '..' not in k
        n += save(v['url'], f'{out}/{a}/{k}')
    total += n; print(a, round(n/1e6, 2), 'MB')
for a in ['asphalt_02','concrete_wall_008','brick_wall_10','brown_mud_leaves_01','rock_face_03','weathered_planks','concrete_floor_worn_001','plaster_grey_04']:
    f = get(f'https://api.polyhaven.com/files/{a}'); n = 0
    for m in ('Diffuse','nor_gl','arm'):
        n += save(f[m]['1k']['jpg']['url'], f'{out}/tex/{a}_{m.lower()}.jpg')
    total += n; print(a, round(n/1e6, 2), 'MB')
n = save(get('https://api.polyhaven.com/files/kloofendal_overcast_puresky')['hdri']['1k']['hdr']['url'], f'{out}/sky.hdr'); total += n
print('sky', round(n/1e6, 2), 'MB; total', round(total/1e6, 1), 'MB')
