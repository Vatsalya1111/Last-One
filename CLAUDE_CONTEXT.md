# CLAUDE_CONTEXT — LAST ONE: The Final Survivor

Concise context for future sessions. Keep it in step with the code. Last updated: 2026-12-15.

## 3D upgrade: where it stands
The user asked for a phased conversion to a third-person 3D game (React Three Fiber 9, drei 10, rapier 2). **Phases 1 (HUD), 2 (3D test area), 3 (flood in 3D) and 4 (earthquake and landslide in 3D) are done on branch `phase-1-hud`. Phase 5 (polish) must not start without the user's approval.** `GameScreen` picks the renderer through `world3d/missions.ts`; each mission's 3D data is `disasters/<id>/world3d.ts`; the 2D scene is the fallback. The crash site and facility are 2D only. Assets are CC0: `docs/ASSETS.md`. Backup of the original: branch `backup/2d-before-3d`. Plan, compatibility table and risks: `docs/MIGRATION_PLAN_3D.md`. Keep React below 19.4 (fiber's peer range).

## Cinematic upgrade (current work)
The user asked for a nine-phase upgrade (cinematic intro, player-driven choices, reports, lifelines, new ORION ending). State, audit and test results: `docs/UPGRADE_PROGRESS.md`. Phases 1 to 6 and 8 are released on `main`; new work goes on the branch `cinematic-upgrade`. **The user reviews before any commit or push**, because `main` deploys straight to the live demo. New code: `src/cinematic/` (opening film; `script.ts` is its timeline), `game/world3d/Crash.tsx`, `disasters/crashsite/world3d.ts`.

## What it is
A single-player 2D top-down survival game that runs in the browser. Story: the sole survivor of the spacecraft AURORA-7 crosses a flood, an earthquake and a landslide, guided by the AI ORION, reaches Facility OMEGA, learns that ORION engineered the disasters ("Directive Zero"), and chooses TRUST or DESTROY. The game teaches real disaster preparedness and teaches the player to verify AI advice.

## How it works (one paragraph per layer)
- **Screens** (`frontend/src/pages`): Loading → Auth → Character → Dashboard → IntroCinematic → GameScreen → EndingScreen. Routing is a Zustand `screen` value (`store/uiStore.ts`); there is no URL router.
- **Game world**: one Phaser scene (`game/scenes/ScenarioScene.ts`) draws *any* scenario from its config with procedural textures (`game/systems/textures.ts`), with no image assets. Phaser is lazy-loaded with `GameScreen`.
- **Disaster Engine** (`game/engine/DisasterEngine.ts`): framework-free rules: hazard level, damage, cover, debris, triggers/events, interactions, decisions → outcomes, scoring, checkpoint/retry. It writes HUD state to `useRuntime` (`runtimeStore.ts`) and player state to `useGame`.
- **Scenarios** (`game/disasters/<id>/{config,events,decisions,rewards,index}.ts`) are pure data; `registry.ts` lists them. Chapters map to scenarios in `features/story/chapters.ts` (prologue→crashsite, flood, earthquake, landslide, facility, then ending, then complete).
- **HUD** (`components/hud/`): `Hud`, `QuickBar`, `InventoryScreen`, `Navigation` (compass, minimap, map). The canvases read the engine directly, not through React. Interface keys live in `GameScreen`; movement, Shift, E and Space live in the world renderer.
- **Player state** (`store/gameStore.ts`): health, energy, hydration, quick slots, XP/level, credits, score, inventory, flags, discoveries, decisions, quests, achievements, trust/suspicion, chat. `evaluate()` auto-completes quests and unlocks achievements.
- **Saves** (`services/saveService.ts`): always written to localStorage per user; debounced PUT `/api/progress` when the user is online. On login, the newer `updatedAt` wins.
- **Auth** (`store/authStore.ts`): backend accounts (scrypt hashes, SHA-256-hashed bearer tokens). If the backend is unreachable (network error, non-JSON, or 502/503/504), it falls back to `features/auth/localAuth.ts` (PBKDF2 accounts in localStorage, labelled demo/offline).
- **ORION**: `features/ai/orionService.ts` calls `POST /api/ai/chat` only if the backend reports an LLM; otherwise, or on any failure, `features/ai/orionBrain.ts` answers from scenario topics and keyword intents (EN + HI). The backend (`app/services/ai/orion.py`) uses the Anthropic SDK (`AI_MODEL`, default `claude-opus-5-5`) with a stage-based persona and validates replies.
- **i18n**: `locales/en.ts` defines keys; `hi.ts` is typed against it. Content literals are `{en, hi}` objects rendered with `p()`.

## Status
**Complete and tested in the browser (2026-12-14):** registration and validation, login/logout, guest mode, offline guest mode with the backend stopped, character creation, dashboard and all six panels, store purchase, settings with confirmed reset, intro (click, keyboard, skip), all five scenarios played start to finish, a timed decision defaulting on timeout, verify-with-manual, cover during the quake, death → retry from checkpoint, quests 1–5, achievements, level-ups, final revelation, DESTROY ending, title card, save/resume after reload, cloud save in SQLite, Hindi UI, scripted ORION (dashboard and in-game), production build.

**Implemented but not verified:**
- The LLM path for ORION (no API key was available; the backend's `no-llm` fallback is verified).
- The TRUST ending branch (same code path as DESTROY, different text).
- Touch input on a real phone.
- Deployment to Vercel/Render.
- Walking every route by hand: scenarios were completed partly by driving the engine through a dev-only hook (`window.__lastone`, DEV builds only) with teleports. Keyboard and tap movement themselves were checked.

## Important decisions
- One generic Phaser scene plus data-driven scenarios, so new disasters are data, not code.
- The engine is outside React and Phaser, so rules can be tested headless (`engine.update(dt, x, y)`).
- The frontend owns game rules. The backend stores saves and analytics but does not validate gameplay (no anti-cheat; it's single-player).
- ORION's misleading advice is always marked: scanner confidence below 60% and a "verify with field manual" button. Correct real-world safety is always the winning choice.
- Leaving a mission from the pause menu restores the mission's start checkpoint (labelled in the UI). Progress inside a mission isn't saved mid-mission.

## Known bugs / limitations
- When the browser tab is hidden, the game loop is throttled by the browser (expected behaviour).
- The main JS chunk is about 600 kB (189 kB gzip) and Phaser is about 1.2 MB (318 kB gzip, lazy). Vite warns about chunk size.
- The backend rate limiter is in-memory (per process).

## Tests
- `frontend`: `npm test` runs 162 Vitest tests (the fallback without a server, 3D movement, the 3D maps and their rules, presets and level checks, scenario data rules, engine behaviour, survival systems, a full-story playthrough, progression, scripted ORION). Helpers in `src/test/helpers.ts`.
- `backend`: `pip install -r requirements-dev.txt`, then `python -m pytest` runs 33 tests (temporary SQLite per test, or PostgreSQL with `TEST_DATABASE_URL`; fake LLM via monkeypatch).
- When you add a scenario, `scenarioData.test.ts` checks it automatically. Add its walkthrough to `playthrough.test.ts`.

## Exact next steps
0. **Phase 5 (after approval):** polish. Start with performance on integrated GPUs: see "What Phase 4 established" in the migration plan.
   - Testing tip: the in-app browser throttles `requestAnimationFrame` when covered. A replacement for tests must support `cancelAnimationFrame`, or every canvas rebuild leaves an extra render loop and the page freezes.
1. Test the LLM path with a real key, and the TRUST ending.
2. Deployment: live at https://last-one-kappa-liart.vercel.app. Root `vercel.json` + `api/index.py` run the backend on Vercel with Neon PostgreSQL (docs/DEPLOYMENT_GUIDE.md, section A). Check `/api/health` there, then test on mobile.
3. Do a full hand-played run of every scenario at normal speed, to check walking routes and hazard timing (balance).
4. Add CI (GitHub Actions) running both test suites and the build.
5. Code-split the main chunk (lazy-load Dashboard panels and EndingScreen).
