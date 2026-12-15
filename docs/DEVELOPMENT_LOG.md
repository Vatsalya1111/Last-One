# Development Log

## Session 1 — 2026-12-14 — Initial release (phases 1–9)

### Environment
Windows 11, Node 24.12.0, npm 11.6.2, Python 3.14.0, pip 25.2. The workspace was empty at the start.

### Phase 1 — Project foundation
- **Implemented:** Vite + React + TS frontend, FastAPI backend, folder structure, `.gitignore`, env examples, Render and Vercel config.
- **Dependencies:** react 19, react-dom, phaser 3.90, zustand 5, framer-motion 15, lucide-react; dev: vite 8, @vitejs/plugin-react 6, typescript 7, tailwindcss 4 + @tailwindcss/vite. Backend: fastapi, uvicorn[standard], pydantic 2, anthropic, python-dotenv (in `backend/.venv`).
- **Commands:** `npm install`, `python -m venv .venv`, `pip install -r requirements.txt`.
- **Tested:** backend import (`import app.main`), uvicorn start, `/api/health`.

### Phase 2 — Application interface
- **Implemented:** loading screen (real preloading: Phaser chunk, health, AI status, session restore), auth (login/register/validation/show-hide/remember/guest/offline fallback), character creator (name, gender, face, hair, skin, outfit, language, ORION voice), dashboard (profile, stats, XP bar, quests count, continue/new game, six panels), settings, EN/HI.
- **Files:** `pages/LoadingScreen.tsx`, `AuthScreen.tsx`, `CharacterScreen.tsx`, `Dashboard.tsx`; `components/ui.tsx`, `panels.tsx`, `OrionChat.tsx`; `store/*`; `locales/*`; `styles/index.css`; `features/auth/localAuth.ts`; `services/api.ts`, `saveService.ts`, `audio.ts`, `voice.ts`.
- **Tested in browser:** register validation (password mismatch message), registration (201), character creation, dashboard, AI panel, store purchase (50 → 25 credits), settings, reset confirmation and cancel, Hindi toggle, logout, guest.

### Phase 3 — Core game engine
- **Implemented:** `DisasterEngine`, `runtimeStore`, `ScenarioScene` (procedural textures, fog/light, hazard rendering, debris, rain, tap-to-move, nearest-object prompt), `GameScreen` (HUD, ORION side panel, pause/inventory/settings), `GameModals` (decision/outcome/log/sign/complete/fail).
- **Tested:** tap-to-move to an object, E to interact (flashlight pickup), held-key movement (140 px in 0.8 s), decision UI (verify, keyboard option 1), outcome modal with insight and effects, complete modal, fail modal → retry.

### Phase 4 — Story and first disaster
- **Implemented:** intro cinematic (9 scenes, typewriter, skip, keyboard advance, controls card), crash-site mission, flood mission (rising water, high ground, five decisions, two misleading ORION recommendations).
- **Tested:** the intro plays and skips; the crash site completed (score 629); the flood completed via vehicle search → hall search → climb → cross the bridge (score 894); the comm-unit quest auto-completed.

### Phase 5 — Additional disasters
- **Implemented:** earthquake (timed decision, cover, stability, debris, window/shelf danger, workbench), landslide (mud front, slide-band debris, fork/bridge/weir decisions, navigator route).
- **Tested:** the quake timer expired → default "freeze" outcome; cover gave full protection while hazard went 0→100; exit decision; road goal (score 944). Landslide: deliberate death in the mud → fail modal → retry restored the checkpoint (rope removed, deaths = 1); navigator route → bridge with rope → outpost log → OMEGA (score 930).

### Phase 6 — AI assistant
- **Implemented:** backend `/api/ai/chat` + `/api/ai/status`, the ORION service with stage personas, safety rules, reply validation, rate limit; frontend scripted brain with scenario topics and EN/HI intents, suggestions, typing indicator, voice output, expand/collapse.
- **Tested:** `/api/ai/chat` without a key → `no-llm`; scripted answers on the dashboard ("What happened to the crew?") and in-game offline ("where should I go").
- **Not tested:** live LLM replies (no API key available).

### Phase 7 — Progression
- **Implemented:** XP/levels, credits, score, 16 items, store, 5 quests, 12 achievements, local + cloud save, resume.
- **Tested:** level-ups, all five quests completed, 10 achievements unlocked in one run, progress survived a page reload, save present in SQLite (`player_saves` v55, 12 decisions, 6 completions).

### Phase 8 — Story completion
- **Implemented:** Facility OMEGA (six archive logs, keycard, core door), ending screen (revelation, verdict based on suspicion/verification/trust, TRUST/DESTROY branches, title card).
- **Tested:** all logs, keycard, core door, the core → ending; DESTROY ending through to the title card and back to the dashboard (chapter `complete`, achievement "Silence").
- **Not tested:** the TRUST branch (same code path, different text).

### Phase 9 — Testing and fixes
**Errors found and fixed this session**

| # | Problem | Fix |
|---|---|---|
| 1 | TS error: quest `has()` indexed inventory with `string` | Typed the parameter as `ItemId` |
| 2 | Ambient audio crash: LFO oscillator `start()` called twice (`InvalidStateError`), which blanked the app | Removed the duplicate start; set the gain ramp's start value |
| 3 | The blank screen gave no recovery | Added `ErrorBoundary` with a reload button |
| 4 | **Completion modal vanished:** `complete()` advances the chapter, which re-ran the scene effect immediately | Pinned the scenario id in component state; it advances only on Continue |
| 5 | **Backend 500 on `/api/progress`:** SQLite connection created and closed on different threadpool threads | `check_same_thread=False` (one connection per request, never concurrent) + `timeout=10` |
| 6 | Escape/Tab didn't close panels while the chat input had focus | The input blurs and lets Escape/Tab through; other keys still stop propagation |
| 7 | The intro could only be advanced by mouse | Space/Enter/→ advance |
| 8 | Vite served an empty module after a file was caught mid-write (OneDrive sync) | Touching the file re-read it (environmental, not a code bug) |
| 9 | **Offline mode failed under the Vite proxy:** 502 was treated as an API error, not as offline | 502/503/504 now raise `NetworkError` → local fallback |
| 10 | Nested `<p>` warning in the ending | The Typewriter renders the paragraph itself |
| 11 | Ending dialogue contradicted the facility logs ("quarantine") | Rewrote the revelation to match Directive Zero / Dr. Iyer |
| 12 | "Continue" after the story completed bounced back to the dashboard | Routes to the ending title card |
| 13 | ORION's subtitle overlapped the vitals panel below 1280 px | Moved it above the panel except on `xl` screens |
| 14 | "Where should I go" matched the crash-site "where are we" topic | Narrowed the topic keywords |
| 15 | Leaving a mission via pause counted as a death | `restoreCheckpoint(countDeath=false)` for voluntary exits; the label says the mission restarts |
| 16 | Password minimum was 6 | Raised to 8 (backend schema, frontend validation, EN/HI text) |

- **Commands:** `npx tsc -b`, `npm run build` (passes; Vite warns about the main chunk size), uvicorn, HTTP smoke tests, browser play-through.
- **Cleanup:** deleted the test database (only test accounts); confirmed no secrets in the repo; confirmed the dev hook is stripped from `dist`.

### Features still pending
- Live-LLM verification. TRUST-branch run. Mobile device test. Actual deployment. A hand-played balance pass.

### Next recommended task
See session 2.

## Session 2 — 2026-12-14 — Automated tests

- **Implemented:** Vitest suites (frontend) and pytest suite (backend).
- **Files created:** `frontend/vitest.config.ts`, `frontend/src/test/helpers.ts`, `frontend/src/game/__tests__/scenarioData.test.ts` (50 tests), `engine.test.ts` (21), `playthrough.test.ts` (8), `frontend/src/features/__tests__/progression.test.ts` (11); `backend/requirements-dev.txt`, `backend/tests/conftest.py`, `backend/tests/test_api.py` (29).
- **Files modified:** `frontend/package.json` (`test`, `test:watch` scripts); docs (API response shapes, test commands, status).
- **Dependencies installed:** `vitest` 5.1, `jsdom` (frontend dev); `pytest` 9.2, `httpx` (backend dev).
- **Commands:** `npm test`, `python -m pytest`, `npm run build`.
- **Results:** 90/90 frontend tests and 29/29 backend tests pass. The build passes with the tests included in the typecheck.
- **Errors found:** none in the game itself. Test-writing mistakes fixed along the way: the crash-site exit is (correctly) locked until the survival system is on; the east-wing desk triggers the quake dialog; Windows can't delete an open SQLite file between tests (now one file per test).
- **Docs corrected:** API_DOCUMENTATION.md had the wrong response shapes. `GET/PUT /api/progress` returns `exists` (not `version`), and `POST /api/progress/complete` returns `{ "completions": [...] }`.
- **Still pending:** live LLM, the TRUST ending, phone testing, deployment, a hand-played balance pass, CI.
- **Next recommended task:** a hand-played balance pass of the flood and landslide at normal speed, then deploy.

## Session 3 — 2026-12-15 — 3D upgrade, Phase 1: HUD and interface

- **Safety:** working tree was clean and equal to GitHub. Created `backup/2d-before-3d`; work is on `phase-1-hud`.
- **Audit and plan:** `docs/MIGRATION_PLAN_3D.md`. The engine, scenario data, saves, auth and ORION stay; only `ScenarioScene.ts` and `textures.ts` need a 3D replacement.
- **Implemented:**
  - HUD: objective and explored count, compass with waypoint and distance, minimap, full map (M), danger status, portrait with health/stamina/hydration/energy, status tags, mission title card, contextual prompt, ORION indicator with voice toggle.
  - Five quick slots (1–5, F to use), saved with the game and auto-filled on pickup.
  - Full-screen inventory (I): categories, details, weight, use, drag-and-drop, slot assignment. The same screen opens from the main menu.
  - New rules: sprint and stamina, hydration, carry weight, flashlight switch, usable flare. Water now restores hydration. ORION's LLM context includes hydration.
  - Main menu with an illustrated scene of the player's own survivor. New theme across all screens.
- **Files created:** `frontend/src/components/hud/{Hud,QuickBar,InventoryScreen,Navigation}.tsx`, `components/hud/mapCanvas.ts`, `components/MenuScene.tsx`, `game/engine/units.ts`, `game/__tests__/survival.test.ts`, `docs/MIGRATION_PLAN_3D.md`.
- **Dependencies:** none added.
- **Tests:** 109/109 frontend (19 new), 29/29 backend, typecheck, production build, dev hook absent from `dist`. Browser: guest → character → menu → intro → crash site completed → flood (hazard, water, flare, death, retry) → reload; earthquake, landslide map and facility opened; timed decision with ORION opened over it; widths 1440, 820 and 390; Hindi. No console errors.

| Problem found while testing | Fix |
|---|---|
| HTML drag-and-drop didn't register, and never works on touch | Pointer-event dragging |
| Phaser kept its old size after a live resize, leaving the player off-screen | `ResizeObserver` drives `game.scale.resize` |
| Dialogs showed a thin scrollbar strip (older bug: corner marks 1 px outside) | Corner marks moved inside |
| Escape in the in-game settings closed the whole pause menu (older bug) | Returns to the pause menu |
| A global `button` font rule overrode display fonts | Removed |
| Pickup messages covered the inventory portrait, and warnings on narrow screens | Repositioned, at most three shown |

- **Method note:** the player was moved between objects with the dev hook for parts of the run; movement, sprint and all shortcuts were tested with key events.
- **Still pending:** live LLM, TRUST ending, a real phone, deployment, a hand-played balance pass (now including hydration), CI.
- **Next recommended task:** Phase 2, the standalone 3D prototype, after the user approves it and chooses an asset source.

## Session 4 — 2026-12-15 — 3D upgrade, Phase 2: third-person prototype

- **Decision:** the user chose CC0 assets. Sources and licences: `docs/ASSETS.md`.
- **Dependencies added:** three 0.187.0 (exact), @react-three/fiber, @react-three/drei, @react-three/rapier, @types/three. React pinned to `~19.3.1`.
- **Implemented:** a test street with physics, follow camera, animated survivor (two bodies; skin, hair and outfit colours from the save), rain, shadows, three presets, adaptive resolution, a loading bar, a failure screen, and English and Hindi text.
- **Changed in existing code:** the stamina rule moved from `DisasterEngine` to `engine/stamina.ts`, unchanged; three sounds added; a menu entry and a `world3d` screen.
- **Tests:** 124/124 frontend (15 new), typecheck, production build, no dev hooks in `dist`. The backend was not changed, so its tests were not rerun.
- **Browser:** walk, run, sprint, jump, crouch, exhaustion, kerbs, stairs, ramp, beam, pushing barrels, hard landing, camera against a wall, drag look, zoom, crates, pause, restart, exit, Low and High, both bodies, Hindi. The 2D flood still runs.

| Problem found while testing | Fix |
|---|---|
| Rapier couldn't build hulls from compressed models | Decoded points |
| The animation player broke in React's development mode | Cleanup no longer discards its bindings |
| The player got stuck on the stairs | Hidden ramp, lower steps |
| Adaptive resolution blurred the picture when the display was the limit, and a re-render reset it | Detects that case; resolution kept in state |
| Clothes were skin-tight; skin and straps clipped on the male body | Separate jacket hem, adjusted collar and pack |

- **Not tested:** mouse capture (the in-app browser refuses it; dragging was used), a real 60 FPS display run (that browser caps at about 31), Medium by eye, sound by ear, other GPUs and browsers.
- **Known limits:** no touch controls; face shapes don't apply in 3D; "other" uses the male body; clothes are simple shells; feet slide a little when running.
- **Next recommended task:** Phase 3, the flood mission in 3D, after approval.

## Session 5 — 2026-12-15 — 3D upgrade, Phase 3: the flood in 3D

- **Implemented:** the whole flood mission in third-person 3D on the existing engine, config, HUD, dialogs, inventory, map and ORION.
  - World: sloping town with roads, five named buildings, apartment block with fire escape, roof and bridge, cliff, hill trail with gate and live wire, ridge with the safe zone.
  - Flood: rising water with foam edge, swell and rain rings; floating debris and barrels; wading, swimming and depth damage.
  - Storm: rain, lightning, delayed thunder, water sound that grows as the flood nears. The flashlight and flare light the scene.
  - Setting "Missions in 3D". 2D is used when it is off, without WebGL 2, on touch-only devices, or if the 3D view fails.
- **Files created:** `game/disasters/flood/world3d.ts`; `game/world3d/{Stage,MissionWorld,MissionObjects,FloodWater,Storm,TestStreet}.tsx`, `{spec,missions,reach,capability}.ts`; `components/{WorldGuard,WorldLoading}.tsx`; `game/__tests__/flood3d.test.ts`; two texture sets.
- **Files modified:** `DisasterEngine.ts` (optional `WorldRules`, event unsubscribe), `GameScreen.tsx`, `World3DScreen.tsx`, the Phase 2 `world3d` files (now take level data instead of importing the test street), `audio.ts`, `settingsStore.ts`, `saveService.ts`, `panels.tsx`, `locales`. `World3D.tsx` was split into `Stage.tsx` and `TestStreet.tsx`.
- **Dependencies:** none added.
- **Tests:** 134/134 frontend (10 new), typecheck, production build, no dev hooks in `dist`. The backend was not changed, so its tests were not rerun.
- **Browser:** rooftop route from start to score screen, then on to the 2D earthquake; trail route to the ridge; hall shelter penalty; live wire; drowning and retry; swimming; inventory, map, ORION and pause from the keyboard; changing the preset mid-mission; lost WebGL context to 2D; 2D setting; Hindi; both bodies; Low, Medium and High; test area still works.

| Problem found while testing | Fix |
|---|---|
| Water looked like mist, then was invisible when shallow | Less sky reflection, muddier and more opaque, foam edge, rain rings |
| Wading drained all energy in seconds, and the HUD said "Taking damage" for it | Drain halved in 3D; the warning now means real damage |
| Swimmer was hidden under the surface | Stroke lifted to the surface |
| The loading bar pulled three.js into 2D missions | Loaded separately |
| Page froze after several canvas rebuilds | Not a game bug: the test's frame timer ignored `cancelAnimationFrame` |

- **Method note:** an autopilot steered the survivor through the normal input state; interactions and panels used a mix of key presses and direct calls. The player was placed directly in some spots to test swimming and the safe zone, and the water level was set by hand there.
- **Not tested:** mouse capture (the in-app browser refuses it), sound by ear, the flare's light, other GPUs and browsers, a person playing at normal pace, live LLM. In 3D, these choices were not picked: drive the ambulance, search the hall, signal flare, wait on the roof, rope, wade. They run the same engine code as in 2D.
- **Known limits:** climbing the fire escape is a cut, not an animation; buildings can't be entered; no touch controls; the water reflects the sky only.
- **Next recommended task:** play the flood by hand and report pacing, then Phase 4 after approval.

## Session 6 — 2026-12-15 — 3D upgrade, Phase 4: earthquake and landslide in 3D

- **Implemented:** missions 003 and 004 in third-person 3D on the existing engine, configs, decisions and HUD.
  - Earthquake: furnished station with a roof, swinging and flickering lights, breaking windows, toppling shelves, falling ceiling pieces with red impact markers, camera shake and rumble. Getting under a desk with E, or through the decision. After the quake: blocked doors, courtyard with open fissures the player can fall into, aftershock.
  - Landslide: sloped forest, gully that fills with moving mud, boulders and trees, river with a rope bridge and a stone weir, overhang, boulders flying in from upslope, outpost, OMEGA entrance.
- **Files created:** `disasters/earthquake/world3d.ts`, `disasters/landslide/world3d.ts`; `world3d/{Quake,Slide,FallingDebris,Dust,Hillside,Barriers,Glows}.tsx`, `{terrain,useCover}.ts`; `__tests__/phase4.test.ts`; three models and two texture sets (CC0).
- **Files modified:** `DisasterEngine.ts`, `earthquake/events.ts`, `flood/world3d.ts` (light settings only), `audio.ts`, the shared `world3d` files, asset scripts.
- **Dependencies:** none added.
- **Tests:** 155/155 frontend (21 new), 29/29 backend, typecheck, production build.
- **Browser, start to score screen:** earthquake (interior wall, careful exit; score 895), continuing straight into the landslide (moved aside, rope at the weir; score 924). Also: desk cover by decision and by E, "run" and its damage, falling into a fissure, sprinting the gully, crossing the bridge with a rope, rockfall damage, the overhang, the bunker log, dying in the mud and retrying, Hindi, and changing the preset during the quake.

| Problem found while testing | Fix |
|---|---|
| The foreshock could start after the main quake and cut its shaking short (2D too) | It no longer fires once the quake has begun |
| Holding on beside the windows kept hurting a survivor who couldn't move (2D too) | Danger zones don't hurt while holding on |
| Black frame whenever the resolution adapted | Redrawn at once |
| Survivor stuck out through the desk | Larger desks, bent pose |
| Pine branches covered the view | They thin out near the camera |
| Mud looked like a pond | Rougher, browner, lumpier |

- **Balance:** in 3D the landslide rises at 1% a second instead of 1.5, and timed events wait 1.6 times longer. At full flood or mud level the mission now fails only in deep water or mud, not at ankle depth.
- **Method note:** an autopilot steered the survivor through the normal input state. Some items were given directly to reach a branch, and the mud level was set by hand for the mud death.
- **Not tested:** repairing the navigator and the route it opens, the bridge without a rope in the final build, clearing the weir by hand, the service passage and elevator choices in 3D; sound by ear; the flare's light; other browsers; a person playing at normal pace.
- **Known limits:** slow on integrated graphics (see the migration plan); no touch controls; the ground doesn't deform.
- **Next recommended task:** Phase 5, starting with performance on integrated graphics, after approval.

## Session 7 — 2026-12-15 — Backend on Vercel

- **Why:** the live site had only the frontend, so accounts stayed in each browser and the login page said "Server unreachable".
- **Implemented:** the FastAPI backend runs as a Vercel function next to the game; PostgreSQL when `DATABASE_URL` is set, SQLite otherwise; 503 without a database, on which the game saves in the browser; `/api/health` now checks the database; clearer login texts (EN, HI).
- **Files created:** `vercel.json`, `api/index.py`, `requirements.txt`, `.python-version`. **Modified:** `backend/app/{main,core/config,database/db,api/auth,api/progress}.py`, backend tests, `api.ts`, `localAuth.ts`, locales, docs.
- **Dependencies:** `psycopg[binary]` (backend).
- **Tests:** 33/33 backend on SQLite and on a real PostgreSQL server; 155/155 frontend; `vercel build` on Linux, and the built function answered requests.
- **Bug found on the live site:** without a backend, Vercel answers a POST with an empty 405. The game took that for a refusal, so guest play, sign-up and login all failed. Any answer that isn't from our own backend now counts as "no server" (`api.ts`, 7 new tests in `services/__tests__/offline.test.ts`; 162 frontend tests in total).
- **Not tested yet:** the live site with a Neon database.
