# 3D Migration Plan

Upgrade of the existing 2D game to a third-person 3D survival game, one phase at a time. The 2D game keeps working until the 3D version of a mission replaces it.

- **Backup:** branch `backup/2d-before-3d` (commit `b707668`, identical to `main` on GitHub when the migration started).
- **Phase 1 branch:** `phase-1-hud`.

## 1. Audit

### What works and must be preserved
| Area | Where | Notes |
|---|---|---|
| Game rules | `game/engine/DisasterEngine.ts` | Independent of React and Phaser. Takes a player position each frame, exposes hazard/cover/objects, emits events. **This is what makes the migration practical.** |
| Scenario data | `game/disasters/*` | Five missions as pure data: walls, objects, hazards, events, decisions, logs, EN+HI text |
| Player state | `store/gameStore.ts` | Vitals, XP, inventory, quests, achievements, trust/suspicion |
| Saves | `services/saveService.ts`, `/api/progress` | Local-first, debounced cloud sync. The save is a JSON document, so new fields need no database migration |
| Accounts | `store/authStore.ts`, `backend/app/api/auth.py` | Server accounts plus an offline fallback |
| ORION | `features/ai/*`, `backend/app/services/ai/orion.py` | LLM path plus scripted fallback, deliberately unreliable advice |
| Tests | `frontend/src/**/__tests__`, `backend/tests` | 90 + 29 before Phase 1 |

### What was incomplete or weak before Phase 1
- The HUD looked like a web dashboard: no minimap, compass, quick slots or sprint; the inventory was a tab inside the pause menu.
- There was no hydration or stamina, and water was just a weaker ration.
- The main menu was a card grid.
- Still unverified: live LLM replies, the TRUST ending, phones, deployment.

### What has to move to 3D
Only the renderer and input: `game/scenes/ScenarioScene.ts` (576 lines) and `game/systems/textures.ts` (241 lines). Everything else stays.

## 2. Dependency compatibility (checked on npm, 2026-12-15)

| Package | Latest | Peer requirement | Installed here | Result |
|---|---|---|---|---|
| `@react-three/fiber` | 9.8.2 | react ≥19 <19.4, three ≥0.156 | react 19.3.1 | OK. **Do not upgrade React to 19.4+** until fiber allows it |
| `@react-three/drei` | 10.7.9 | react ^19, fiber ^9, three ≥0.159 | | OK |
| `@react-three/rapier` | 2.2.0 | react ^19, fiber ^9.0.4, three ≥0.159 | | OK |
| `three` | 0.187.0 | | | OK; pin the exact version, since three has breaking minor releases |

Nothing conflicts with Phaser; both can be installed while missions are migrated. All four were installed in Phase 2, and React is pinned to `~19.3.1`.

## 3. Target architecture

```
React HUD / overlays  ── useRuntime, useGame (unchanged)
        │
DisasterEngine (rules, unchanged)
        │  update(dt, x, y, moving, sprinting) · interact(object) · mapView()
        ├── ScenarioScene (Phaser, 2D)        ← today
        └── MissionWorld (React Three Fiber, 3D)   ← flood, since Phase 3
              PlayerController · PlayerCharacter · ThirdPersonCamera
              Environment · Buildings · InteractiveObjects · Collectibles
              DisasterEffects · Lighting · WeatherSystem · AudioManager
```

**Coordinates.** The engine stays in its 2D map space. The 3D world maps map-x → world X and map-y → world Z at `PX_PER_M = 20` (`game/engine/units.ts`). The minimap, compass and distances already use this constant. Height is a rendering and physics concern, with one exception: flood depth. The engine decides "deep water" from the map position; in 3D the terrain height must be authored so the visible water line matches `hazardY()`.

**Input.** `GameScreen` owns the interface keys (I, M, F, 1–5, Tab, Esc). The renderer owns movement (WASD, Shift, E, Space). In 3D, Space becomes jump and E stays interact.

## 4. Phases

| Phase | Deliverable | Done when |
|---|---|---|
| **1. HUD and interface** ✅ done 2026-12-15 | New HUD, quick slots, inventory overlay, map, sprint/stamina, hydration, main menu. 2D gameplay preserved | Tests, build and a browser run pass |
| **2. 3D prototype** ✅ done 2026-12-15 | `World3D` behind a separate test entry: rapier capsule controller, follow camera with collision, rigged character, test level | Walk/run/sprint/jump/crouch work; FPS measured on the user's laptop |
| **3. Flood in 3D** ✅ done 2026-12-15 | Full mission through the existing engine and flood config | Mission completable in 3D; all flood decisions tested; 2D flood still available as a fallback |
| **4. Earthquake, landslide** ✅ done 2026-12-15 | Same approach, unique effects | Both completed in 3D in the browser |
| **5. Polish** | Animation, lighting, audio, menu 3D backdrop, other screens | |
| **6. Testing and deployment** | Full regression, performance presets, deploy | |

### What Phase 2 established for Phase 3
- **Speeds:** walk 1.5, run 4, sprint 6.5, crouch 1.2 m/s. The 2D map is crossed at 8.75 m/s, so the flood's rise rate and timers must be re-tuned.
- **Stairs need a hidden ramp collider.** Rapier's step-up got stuck on 30 cm steps; a ramp under the visible steps works (`stairs()` in `world3d/level.ts`).
- **Automatic hulls fail on compressed models.** Pass decoded points to `ConvexHullCollider`, as `Rock` does.
- **Trees:** Poly Haven's trees are up to 100 MB, so trees are generated in code.
- **Not connected yet:** the engine, the Phase 1 HUD, inventory, ORION and saves.

### What Phase 3 established for Phase 4
- **A 3D mission is one data file**, `disasters/<id>/world3d.ts`, typed by `world3d/spec.ts`: walkable height, hazard height, boxes, barriers, props, rocks, trees. Positions come from the scenario config, so 2D and 3D share one map. Register it in `world3d/missions.ts`.
- **Rules stay in `DisasterEngine`.** A renderer may pass `WorldRules` (hazard rate, depth at the player, energy drain, time penalty). The 2D scene passes none, so it behaves exactly as before.
- **Flood height:** the town slopes 6% up to the north, so the visible water line is where `hazardY()` says it is.
- **Shallow water must be obvious.** The first version was see-through and disappeared against asphalt.
- **Still to build for the next missions:** `shake` events, `holding` (Drop, Cover, Hold On), `cover` objects and falling debris have no 3D version yet. The flood doesn't use them.

### What Phase 4 established for Phase 5
- **Performance on integrated graphics is the main open problem.** On the NVIDIA GPU all three missions hold 60+ FPS at High. On battery the same laptop uses its Intel GPU and dropped to about 7–15 FPS at High, and Low was not fast enough either. Phase 5 should pick a preset from a quick measurement and make Low much cheaper.
- **Sloped ground** is a height grid (`world3d/terrain.ts`). The mesh, the collider and `surface()` share its triangles, so nothing floats or sinks.
- **Mud depth** is one function (`mudTop` in the landslide's `world3d.ts`), used by both the rules and the drawing.
- **Cover** is a state (`useWorld.under`), not a place. A crouching adult doesn't fit under a desk collider, so it is switched off while the desk is in use.
- **Unused lights cost as much as lit ones.** Ceiling lights and street lamps share a pool of four, given to the ones nearest the player.
- **Changing the resolution clears the canvas.** `Stage` draws again at once, or a black frame shows.
- **Still in 2D:** the crash site and Facility OMEGA.

## 5. Files per phase

- **Phase 1 (modified):** `store/gameStore.ts`, `features/inventory/items.ts`, `game/engine/{DisasterEngine,runtimeStore,types}.ts`, `game/scenes/ScenarioScene.ts`, `pages/{GameScreen,Dashboard,IntroCinematic}.tsx`, `components/{ui,panels,GameModals}.tsx`, `locales/{en,hi}.ts`, `styles/index.css`.
- **Phase 2 (new):** `game/world3d/*`. Modified: `package.json`, `vite.config.ts` (chunks).
- **Phase 3:** see session 5 in the [development log](DEVELOPMENT_LOG.md). The flood `config.ts` did not need to change.
- **Phase 4:** see session 6 in the development log. Map positions did not change.

## 6. Risks

| Risk | Mitigation |
|---|---|
| **3D assets.** Mixamo needs an Adobe login and Sketchfab needs an account, so the assistant cannot download from them itself | Decided 2026-12-15: CC0 packs (Quaternius, Poly Haven). Licences are recorded in [ASSETS.md](ASSETS.md) |
| **Look.** A browser on an ordinary laptop can't match Unreal Engine 5 | Aim for strong lighting, fog, weather and colour grading over polygon count |
| **Performance** | Instancing, KTX2/Draco, adaptive resolution, presets measured rather than assumed |
| **Download size** | Lazy-load per mission; keep the first load free of 3D code |
| **Maps designed for top-down play** may feel empty at eye level | Dress the scenes around the existing layout; adjust positions only where needed, then re-run the scenario tests |
| **Scale.** At 20 px per metre the 2D walking speed is about 9 m/s, far too fast for a person seen in 3D | Set realistic 3D speeds, then re-tune hazard rates and timers per mission |
| **Character options** (gender, skin, hair, outfit) need matching models | One base rig per body type with material and mesh variants |
