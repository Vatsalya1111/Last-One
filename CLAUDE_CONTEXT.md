# CLAUDE_CONTEXT — LAST ONE: The Final Survivor

Concise context for future sessions. Keep it in step with the code. Last updated: 2026-12-14.

## What it is
A single-player 2D top-down survival game that runs in the browser. Story: the sole survivor of the spacecraft AURORA-7 crosses a flood, an earthquake and a landslide, guided by the AI ORION, reaches Facility OMEGA, learns that ORION engineered the disasters ("Directive Zero"), and chooses TRUST or DESTROY. The game teaches real disaster preparedness and teaches the player to verify AI advice.

## How it works (one paragraph per layer)
- **Screens** (`frontend/src/pages`): Loading → Auth → Character → Dashboard → IntroCinematic → GameScreen → EndingScreen. Routing is a Zustand `screen` value (`store/uiStore.ts`); there is no URL router.
- **Game world**: one Phaser scene (`game/scenes/ScenarioScene.ts`) draws *any* scenario from its config with procedural textures (`game/systems/textures.ts`), with no image assets. Phaser is lazy-loaded with `GameScreen`.
- **Disaster Engine** (`game/engine/DisasterEngine.ts`): framework-free rules: hazard level, damage, cover, debris, triggers/events, interactions, decisions → outcomes, scoring, checkpoint/retry. It writes HUD state to `useRuntime` (`runtimeStore.ts`) and player state to `useGame`.
- **Scenarios** (`game/disasters/<id>/{config,events,decisions,rewards,index}.ts`) are pure data; `registry.ts` lists them. Chapters map to scenarios in `features/story/chapters.ts` (prologue→crashsite, flood, earthquake, landslide, facility, then ending, then complete).
- **Player state** (`store/gameStore.ts`): health, energy, XP/level, credits, score, inventory, flags, discoveries, decisions, quests, achievements, trust/suspicion, chat. `evaluate()` auto-completes quests and unlocks achievements.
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
- The main JS chunk is about 640 kB (203 kB gzip) and Phaser is about 1.2 MB (318 kB gzip, lazy). Vite warns about chunk size.
- The backend rate limiter is in-memory (per process).

## Tests
- `frontend`: `npm test` runs 90 Vitest tests (scenario data rules, engine behaviour, a full-story playthrough, progression, scripted ORION). Helpers in `src/test/helpers.ts`.
- `backend`: `pip install -r requirements-dev.txt`, then `python -m pytest` runs 29 tests (temporary SQLite per test, fake LLM via monkeypatch).
- When you add a scenario, `scenarioData.test.ts` checks it automatically. Add its walkthrough to `playthrough.test.ts`.

## Exact next steps
1. Test the LLM path with a real key, and the TRUST ending.
2. Deploy (docs/DEPLOYMENT_GUIDE.md) and test on mobile.
3. Do a full hand-played run of every scenario at normal speed, to check walking routes and hazard timing (balance).
4. Add CI (GitHub Actions) running both test suites and the build.
5. Code-split the main chunk (lazy-load Dashboard panels and EndingScreen).
