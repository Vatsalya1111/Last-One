# Technical Architecture

## Overview

```
┌──────────────────────────── Browser ────────────────────────────┐
│ React 19 app (Vite)                                              │
│  pages/  Loading → Auth → Character → Dashboard → Intro          │
│          → Game (lazy, + Phaser chunk) → Ending                   │
│  components/  HUD modals, panels, ORION chat, UI kit             │
│                                                                  │
│  Zustand stores                                                  │
│   uiStore        screen, panel, toasts, confirm, backend/LLM flags│
│   settingsStore  persisted settings (localStorage)               │
│   authStore      user + session token (online or offline)        │
│   gameStore      character + ProgressState (the save)            │
│   runtimeStore   per-mission HUD/modal state                     │
│                                                                  │
│  game/engine/DisasterEngine  ←→ game/scenes/ScenarioScene (Phaser)│
│  game/disasters/<id>/*       scenario data                       │
│  features/ai  orionService → /api/ai/chat or orionBrain (local)   │
│  services     api, saveService, audio (WebAudio), voice (Speech)  │
└───────────────┬──────────────────────────────────────────────────┘
                │ fetch /api/* (JSON, Bearer token)
┌───────────────▼──────────── FastAPI ─────────────────────────────┐
│ api/auth.py  api/progress.py  api/ai.py   GET /api/health         │
│ core/config.py (env) core/security.py (scrypt, token digests)     │
│ services/ai/orion.py (persona, safety, Anthropic SDK, validation) │
│ database/db.py (SQLite, schema init, per-request connection)      │
└──────────────────────────────────────────────────────────────────┘
```

## Key design decisions

| Decision | Why |
|---|---|
| **No URL router**: a `screen` value in `uiStore` | The game is a linear flow of full-screen states; deep links aren't needed. Simpler transitions with `AnimatePresence`. |
| **One Phaser scene for all missions** | New disasters are data. The scene reads walls, objects and the hazard from `ScenarioConfig`. |
| **Engine separate from Phaser and React** | Rules can be driven headless (`engine.update(dt, x, y)`), which the dev hook used to script complete runs. |
| **Procedural graphics and audio** | No asset pipeline, tiny download, consistent style. Textures are generated with Phaser Graphics; sound with WebAudio oscillators and noise. |
| **Phaser lazy-loaded** | `GameScreen` is `React.lazy`, and Phaser is a separate manual chunk (1.2 MB / 318 kB gzip), loaded only when you play. The loading screen preloads it. |
| **Saves are local-first** | Every change is written to localStorage. The backend copy is a debounced (1.5 s) PUT. On login the newer `updatedAt` wins. Offline play never loses progress. |
| **Offline auth fallback** | If the backend is unreachable, accounts use PBKDF2-SHA256 (150k iterations) in localStorage. They're clearly labelled demo/offline: a local password hash is not production-grade identity. |
| **Frontend owns game rules** | It's single-player, so there's no server authority. The backend stores saves, a decision log and completions for analytics. |
| **LLM optional, behind the backend** | Keys never reach the browser. The scripted brain gives the same story beats without a key. |
| **i18n without a library** | `t(key)` for UI strings (Hindi typed against the English key set) and `p({en, hi})` for story content kept next to the data. |

## Rendering pipeline and interface layers

1. **World:** Phaser draws the mission to its canvas. This is the only part the 3D migration replaces ([MIGRATION_PLAN_3D.md](MIGRATION_PLAN_3D.md)).
2. **HUD** (`components/hud/Hud.tsx`): React, subscribed to `useRuntime` (10 Hz) and `useGame`.
3. **Compass, minimap, map** (`mapCanvas.ts`, `Navigation.tsx`): 2D canvases that read `engine.player`, `engine.heading` and `engine.waypoint()` directly about 30 times a second. Position never passes through React state, so walking causes no re-renders. They know nothing about Phaser and will work unchanged with the 3D world.
4. **Overlays:** modals in `useRuntime.modal` (`decision`, `outcome`, `log`, `sign`, `inventory`, `map`, `pause`, `complete`, `fail`). Any modal pauses the engine.

**Input ownership.** `GameScreen` handles the interface keys (I, M, F, 1–5, Tab, Esc) and ignores them while the player types or a modal needs them (in a decision, 1–5 pick options). The world renderer handles movement, Shift, E and Space. Letter shortcuts use `KeyboardEvent.code`, so they work with a Hindi layout.

**Quick slots** live in the save (`ProgressState.quickSlots`). `syncQuickSlots()` clears slots whose item ran out and fills free slots with newly found usable items. Saves from before this field existed are migrated in `useGame.load()`.

**Theme.** Design tokens are in `styles/index.css` (`@theme`): bone on smoked glass, amber for the player's actions, cyan reserved for ORION. `.btn`, `.slot`, `.key` and `.hud-panel` are unlayered CSS, so overriding them with a Tailwind utility needs the `!` modifier.

## 3D world

Two places use it:
- **The flood, earthquake and landslide missions.** `GameScreen` asks `worldFor()` in `world3d/missions.ts` whether the scenario has a 3D world, the player wants it (setting "Missions in 3D") and the device can run it (WebGL 2 and a mouse or trackpad). If not, it starts the Phaser scene. HUD, dialogs, inventory, map and ORION are the same components in both.
- **The 3D test area** (`pages/World3DScreen.tsx`, main menu). It is separate from the story and never writes the save.

| File in `game/world3d/` | Role |
|---|---|
| `Stage.tsx` | Canvas, physics, camera, adaptive resolution, lost-context detection |
| `MissionWorld.tsx` | A story mission: connects the engine to the player, water, weather, gates and wires |
| `TestStreet.tsx` | The practice street |
| `MissionObjects.tsx`, `reach.ts` | The scenario's own objects: models, markers, prompts, E to interact |
| `FloodWater.tsx`, `Storm.tsx` | Water surface, floating debris; lightning, thunder, water sound, flashlight and flare |
| `Quake.tsx`, `useCover.ts` | Shaking, ceiling lights, windows, shelves, fissures; getting under a desk |
| `Slide.tsx`, `Hillside.tsx`, `terrain.ts` | Mud, river and rope bridge; sloped ground and forest |
| `FallingDebris.tsx`, `Dust.tsx`, `Barriers.tsx`, `Glows.tsx` | Falling pieces with impact markers; dust; gates and rubble; small lamps |
| `spec.ts`, `missions.ts`, `capability.ts` | What a 3D mission file contains; which missions have one; device check |
| `PlayerController.tsx` | Capsule with rapier's character controller: slopes, kerbs, pushing, jump, crouch, hard landings |
| `PlayerCharacter.tsx` | Body, clothes and colours from the saved character; blended animations |
| `ThirdPersonCamera.tsx` | Over-the-shoulder camera; sweeps a ball through the level so it stays out of walls |
| `Environment.tsx` | Buildings, props, rocks, trees, puddles, lighting, fog |
| `WeatherSystem.tsx`, `InteractiveObjects.tsx` | Rain in a vertex shader; the test area's crates |
| `level.ts`, `motion.ts`, `quality.ts` | Data and pure rules, unit tested |
| `state.ts`, `useControls.ts` | Per-frame values as plain objects, a small store for the interface, input |

- **Frame order:** physics (priority -50), then animation and camera, then drawing. Physics runs at a fixed 60 Hz and is interpolated.
- **Draw calls:** walls are merged per material; grass and rubble are instanced.
- **Presets:** Low (no shadows, 0.75 resolution), Medium (1024 shadows), High (2048 shadows, up to 1.5). Below 45 FPS the resolution drops; if that doesn't help, the display is the limit and full sharpness returns.
- **Shared rule:** `engine/stamina.ts` is used by both the 2D engine and the 3D player.
- **Failure:** the test area shows a message and a way back. A mission whose 3D view breaks (loading error, lost WebGL context) offers to restart in 2D from the checkpoint.
- **Engine link:** after each physics step `MissionWorld` calls `engine.update()` with the position in map pixels. `WorldRules` replaces the hazard rate and supplies the real water depth at the player's feet. Teleports, gates and fail states come back as engine events and conditions.
- **Water:** one plane. Its shader works out the depth from the town's slope, for opacity and the foam edge. It does not mirror the scene; it reflects the sky only.
- **Mouse:** opening a panel releases the captured mouse without pausing; losing it any other way (Esc) pauses.

## Data flow: one frame of gameplay

1. Phaser `update()` reads input and sets the player velocity (frozen during a modal or while holding cover).
2. `engine.update(dt, x, y, moving, sprinting)` applies the hazard, damage, stamina, hydration, triggers and goals, and derives the heading.
3. Damage and energy are flushed to `useGame` every 0.5 s. HUD values go to `useRuntime` at 10 Hz.
4. React HUD components subscribe to `useRuntime` and `useGame` and re-render.
5. Interacting (E/Space/tap) calls `engine.interact(obj)`, which can open a modal. The world pauses until the modal is resolved via `engine.choose` / `resolveOutcome` / `closeModal`.
6. `useGame` changes trigger `saveService` (subscribed) → localStorage now, backend PUT after the debounce.

## Mission lifecycle

```
GameScreen mounts (scenarioId pinned from the chapter)
  → new DisasterEngine(cfg)  (tops up health/energy/hydration to 30, snapshots the checkpoint)
  → Phaser.Game + ScenarioScene({ engine })
  … play …
  → engine.complete(): score, rewards, completeScenario, setChapter(next), modal 'complete'
       Continue → scenarioId = next scenario → engine + Phaser rebuilt   (or → EndingScreen)
  → engine.fail(): modal 'fail'
       Retry → restoreCheckpoint(), rebuild   |   Return to base → restoreCheckpoint()
```

The scenario id is held in component state, so `setChapter(next)` on completion doesn't tear down the scene before the player has read the results.

## Security

- Passwords: scrypt server-side, PBKDF2 for offline local accounts. Never stored in plaintext.
- Sessions: 32-byte random tokens, stored only as SHA-256 digests, with expiry. "Remember me" gives 30 days and keeps the token in localStorage; otherwise 1 day in sessionStorage.
- CORS limited to configured origins plus `*.vercel.app`.
- Save size capped at 200 KB, chat message 500 characters, history 20 turns. AI rate limit per user.
- No secrets in the repo. `.env` and `*.db` are git-ignored.

## Performance

- 3D code loads only for a 3D mission or the test area: three and helpers 1.1 MB (303 kB gzip), rapier 2.2 MB (842 kB gzip), assets 9 MB (each mission downloads only the textures it uses).
- Flood mission on an Intel integrated GPU, per frame: High 11 ms at 1440×810, Medium 10.5 ms at 1152×648, Low 3.5 ms at 864×486.
- Test area, same GPU: High 7.2 ms at 1152×648, Medium 7.8 ms at 1440×810, Low 2.4 ms at 720×405.
- Production bundle: main JS 626 kB (198 kB gzip), CSS 61 kB (12 kB gzip), GameScreen 74 kB, MissionWorld 50 kB, ScenarioScene 18 kB, Phaser 1.19 MB (318 kB gzip, lazy).
- Graphics quality "low" disables rain and particles. The fog uses one RenderTexture with an erased light circle.
- Ground is baked to a single texture per mission. Wall bodies are static. Danger-zone particles are created once.

## Testing approach used

- `tsc -b` (strict, `noUnusedLocals`) and `vite build` on every change.
- Backend smoke tests with HTTP calls (register/login/me/progress/complete/chat/guest/logout).
- In-browser play in the built-in browser: UI flows by clicking and typing. Missions were driven through the dev-only `window.__lastone` hook (`import.meta.env.DEV` only, confirmed absent from `dist`).
- Automated: Vitest suites in `frontend/src/**/__tests__` drive the engine headless through `src/test/helpers.ts` (`start`, `use`, `decide`, `answer`, `tick`). Pytest in `backend/tests` uses a temporary SQLite file per test and a fake LLM.
