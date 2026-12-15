# 3D Assets and Licences

Every file in `frontend/public/assets3d` (9 MB) comes from a CC0 1.0 (public domain) source: commercial use is allowed and attribution isn't required. Sources are recorded here anyway, so each licence can be checked.

| Files | Author and source | Licence |
|---|---|---|
| `characters/female.glb`, `characters/male.glb` | Quaternius, [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) | CC0 |
| `characters/animations.glb` (16 clips) | Quaternius, [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) | CC0 |
| `props/*.glb` (`covered_car`, `concrete_road_barrier`, `rock_moss_set_01`, `street_lamp_01`, `wooden_crate_02`, `barrel_01`, `metal_office_desk`, `steel_frame_shelves_03`, `rock_face_01`) | [Poly Haven](https://polyhaven.com/models), same names | CC0 |
| `textures/*` (`asphalt_02`, `concrete_wall_008`, `brick_wall_10`, `brown_mud_leaves_01`, `rock_face_03`, `weathered_planks`, `concrete_floor_worn_001`, `plaster_grey_04`) | [Poly Haven](https://polyhaven.com/textures), same names | CC0 |
| `sky.hdr` (`kloofendal_overcast_puresky`) | [Poly Haven](https://polyhaven.com/hdris) | CC0 |
| `public/cinematic/earth_day.webp`, `earth_lights.webp` | NASA Visible Earth: [Blue Marble land surface](https://visibleearth.nasa.gov/view.php?id=57752) and [city lights](https://visibleearth.nasa.gov/view.php?id=55167), from Wikimedia Commons | Public domain |
| `public/cinematic/*.webp` (the rest) | Frames of the opening film, made in this project | Own work |
| `public/fonts/*` (Barlow, Barlow Condensed, Noto Sans Devanagari) | [Google Fonts](https://fonts.google.com) | SIL Open Font License 1.1 |

**How the Quaternius files were obtained.** The author's own download goes through itch.io, so the files were taken from two public GitHub copies, pinned to a commit:
- `TM-fez/postapoc3-play` at `b89321ed` (bodies; only the Quaternius files were used). Its licence notes name the pack and CC0.
- `J-Ponzo/gltf-universal-animation-library` at `e24c23cf` (animations; CC0 licence file included).

The author's pages also state CC0. Before a commercial release, download both packs from the author and compare.

**Made in this project:** the jacket, trousers, boots and hair (shells cut from the base body by `build.mjs`), the backpack (`PlayerCharacter.tsx`), and the buildings, stairs, trees, grass, rubble, puddles, rain, flood water, debris, ambulance, tents and mission objects other than crates (code). All sounds are generated in `services/audio.ts`.

## Rebuilding the files

Needed only when an asset changes. The tools are not dependencies of the game, so install them in a folder outside the project:

```
npm install @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
```

1. `python frontend/scripts/assets/fetch_characters.py <raw>`
2. `python frontend/scripts/assets/fetch_polyhaven.py <raw>/ph`
3. Copy `build.mjs` into the tools folder and run `node build.mjs <raw> <project>/frontend/public/assets3d`
4. Optional, from `frontend/`: `node scripts/assets/measure.mjs public/assets3d/characters/animations.glb` prints clip lengths and ground speeds.

`build.mjs` simplifies the meshes, converts textures to WebP and applies meshopt compression. The animation bones are renamed to the names the bodies use.

## Adding Mixamo animations later

Mixamo needs an Adobe login, so the project owner has to download the files. Their skeleton differs from this one, so they must be retargeted in Blender to these bone names (`pelvis`, `spine_01`, `upperarm_l` and so on). Mixamo is not CC0; check Adobe's terms first.
