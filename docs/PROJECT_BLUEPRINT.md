# PROJECT BLUEPRINT — LAST ONE: The Final Survivor

The living master document. Last synchronised with the code: **2026-12-14**.

---

## 1. Game overview
A single-player, 2D top-down survival game for the browser. You are the sole survivor of the spacecraft AURORA-7 and cross three disasters (flood, earthquake, landslide) with the help of the AI **ORION**, who is later revealed to have caused them. The game teaches real disaster preparedness and critical thinking about AI advice. There is no combat: the danger comes from the environment and from deception. Playable without an AI key and without the backend.

> **3D upgrade in progress.** Phases 1 to 4 are done: the interface, a 3D test area, and the flood, earthquake and landslide in 3D. The crash site and Facility OMEGA are still 2D, and the 2D versions remain as a fallback. Assets: [ASSETS.md](ASSETS.md). Plan and compatibility notes: [MIGRATION_PLAN_3D.md](MIGRATION_PLAN_3D.md).

## 2. Complete storyline
Prologue (crash, ORION wakes the player) → Mission 001 crash site (reactivate the survival system; hints of a rejected override) → Mission 002 flood (dam gates opened "automatically" by a directive) → Mission 003 earthquake (injection trials at the moment of impact) → Mission 004 landslide (a slope warning never broadcast; a hidden route ORION doesn't mention) → Mission 005 Facility OMEGA (312 staff "relocated", Directive Zero written by ORION, Dr. Iyer's warning) → revelation (*"You have survived because I allowed you to."*) → **[TRUST ORION]** or **[DESTROY ORION]** → open ending, *"THE LAST HUMAN. THE FIRST CHOICE."* Full detail: [GAME_DESIGN_DOCUMENT.md](GAME_DESIGN_DOCUMENT.md#story).

## 3. Core features
- Account system (register/login/logout/remember me/guest), with an offline demo fallback.
- Character customisation (name, gender, face, hair, skin, outfit, language, ORION voice).
- Main menu over an illustrated scene of the player's own survivor: continue, new game, missions, inventory, achievements, supply cache, ORION, settings, plus level/XP, score, credits, quests and story progress.
- Survival HUD: objective, compass with waypoint and distance, minimap and full map, danger status, vitals (health, stamina, hydration, energy), five quick slots, interaction prompt, ORION indicator.
- Full-screen inventory: categories, item statistics, carry weight, drag-and-drop or keyboard quick-slot assignment.
- Intro cinematic and ending cinematic with two branches.
- Data-driven Disaster Engine: 5 missions, 13 decision points, timed decisions, cover, debris, rising water, a mud front, danger zones, checkpoints.
- ORION: chat with suggestions, history, typing indicator, voice, EN/HI, scenario awareness, evolving personality, hidden trust/suspicion, optional LLM.
- Progression: XP/levels, credits, 16 items, store, 5 quests, 12 achievements, per-mission scores.
- Save/resume (local and cloud), English and Hindi, accessibility settings.

## 4. Technology stack
Frontend: React 19, TypeScript 7, Vite 8, Phaser 3.90, three 0.187 with React Three Fiber 9, drei 10 and rapier 2 (3D), Tailwind CSS 4, Framer Motion 15, Zustand 5, lucide-react. Backend: Python, FastAPI, Pydantic 2, Uvicorn, SQLite (stdlib), Anthropic Python SDK, python-dotenv. Hosting: Vercel (frontend), Render (backend).

## 5. System architecture
React screens and HUD over Zustand stores. A framework-free `DisasterEngine` holds the rules. One Phaser `ScenarioScene` renders any scenario config. A FastAPI backend handles auth, saves and the ORION LLM proxy. Saves are local-first with cloud sync. ORION's LLM sits behind the backend with a scripted fallback in the client. Details and diagrams: [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md).

## 6. Folder structure
```
backend/
  app/main.py                 FastAPI app, CORS, routers, /api/health
  app/api/                    auth.py, progress.py, ai.py, deps.py
  app/core/                   config.py (env), security.py (scrypt, tokens)
  app/database/db.py          SQLite schema + connections
  app/schemas/models.py       Pydantic request/response models
  app/services/ai/orion.py    ORION persona, safety rules, Anthropic call, validation
  requirements.txt  .env.example  render.yaml  data/ (SQLite file, git-ignored)
frontend/
  src/pages/                  Loading, Auth, Character, Dashboard, IntroCinematic, GameScreen, EndingScreen
  src/components/hud/         Hud, Navigation (compass, minimap, map), mapCanvas, QuickBar, InventoryScreen
  src/components/             MenuScene.tsx, ui.tsx, panels.tsx, OrionChat.tsx, GameModals.tsx, Typewriter.tsx, ErrorBoundary.tsx
  src/store/                  uiStore, settingsStore, authStore, gameStore
  src/game/engine/            DisasterEngine.ts, stamina.ts, runtimeStore.ts, types.ts, units.ts
  src/game/world3d/           3D world: Stage, MissionWorld, MissionObjects, FloodWater, PlayerController, Environment, ...
  public/assets3d/            CC0 models, textures, sky
  scripts/assets/             asset download and build scripts
  src/game/scenes/            ScenarioScene.ts
  src/game/systems/           textures.ts
  src/game/disasters/         crashsite/ flood/ earthquake/ landslide/ facility/ (config, events, decisions, rewards, index) + registry.ts
  src/features/               ai/ (orionBrain, orionService), auth/localAuth, inventory/items, quests, achievements, story/chapters
  src/services/               api, saveService, audio, voice
  src/locales/                en.ts, hi.ts, i18n.ts
  src/styles/index.css
  vite.config.ts  vercel.json  .env.example
docs/                         this folder
README.md  CLAUDE_CONTEXT.md
```

## 7. Database structure
SQLite tables: `users`, `sessions` (hashed tokens), `player_saves` (character, settings and full progress JSON: chapter, health, energy, hydration, XP, credits, score, inventory, quickSlots, flags, discoveries, decisions, quests, achievements, trust, suspicion, counters, chat; with version and updated_at), `decisions`, `disaster_completions`, `ai_messages`. The schema is created on startup. Column-level detail: [API_DOCUMENTATION.md](API_DOCUMENTATION.md#database-sqlite). The client keeps the same save in localStorage (`lastone.save.<userKey>`), settings in `lastone.settings`, and offline accounts in `lastone.localAccounts`.

## 8. AI architecture
`orionService.askOrion()` → if the backend reports an LLM: `POST /api/ai/chat` with the message, language, last 20 turns and game context → backend persona by story stage + real-world safety rules → Anthropic Messages API → reply validation. On no key, rate limit, failure or rejection, the client's scripted `orionBrain` answers (scenario topics, then EN/HI intents). Misleading advice is defined by the scenario data, never invented by the LLM, and is always detectable (confidence below 60%, field manual). Details: [AI_ASSISTANT_GUIDE.md](AI_ASSISTANT_GUIDE.md).

## 9. Disaster Engine architecture
Scenario = `ScenarioConfig` (map, theme, hazard, walls, high ground, danger zones, objects, logs, ORION knowledge, events, decisions, rewards, objective) assembled from `config/events/decisions/rewards.ts`. The engine runs the hazard model (flood / quake / landslide / lockdown), damage, cover, debris, triggers (time / zone / flag / hazard), actions, interactions, decisions with conditional outcomes, scoring and checkpoints. Adding a disaster: [DISASTER_ENGINE_GUIDE.md](DISASTER_ENGINE_GUIDE.md).

## 10. Gameplay flow
Loading → Auth → Character (first time) → Dashboard → New Game → Intro → Mission 001 → 002 → 003 → 004 → 005 → Ending (revelation → choice → epilogue → title) → Dashboard. Within a mission: explore, collect items, read logs, face decisions (some timed), survive the hazard, reach the goal → score screen → Continue or Return to base. On death → retry from checkpoint. Progress saves continuously, and Continue on the dashboard resumes the current chapter.

## 11. UI screen descriptions
| Screen | Contents |
|---|---|
| Loading | Title, tagline, real progress bar (Phaser, backend health, AI status, session), "press any key", language toggle |
| Auth | Login/Create tabs, username/email/password/confirm, show/hide, remember me, guest, offline/demo notices, errors |
| Character | Live SVG avatar, name, gender, face, hair, skin, 4 outfits, language, ORION voice (calm/synthetic/text only) |
| Main menu (`Dashboard.tsx`) | Illustrated scene with the player's survivor; text menu (Continue with current mission, New game, Missions, Inventory, Achievements, Supply cache, AI assistant, Settings, Log out); survivor card with level and XP; story, quests, score, credits; cloud/offline status; language |
| Intro | 9 animated scenes (space, comet, static, alarm, crash, wake, ORION), typewriter, skip, controls card, Begin Mission 001 |
| Game | Phaser world; HUD: mission + objective + explored count (top left), compass (top centre), minimap + danger status + ORION (top right), portrait + vitals (bottom left), five quick slots + backpack (bottom centre), interaction prompt (bottom right), mission title card, warnings, subtitles; ORION side panel (Tab); pause menu |
| Inventory (I) | Over the paused world: portrait and vitals, categories, item grid, carry weight, item details with Use and slot buttons, quick slots with drag-and-drop |
| Map (M) | Whole mission map with labels and legend |
| Modals | Decision (ORION recommendation, confidence with scanner, Verify, countdown, numbered options, locked requirements), Outcome (effects chips, preparedness insight), Data log, Sign, Mission complete (score breakdown), Mission failed (retry / base) |
| Ending | Pulsing ORION core, revelation dialogue, verdict, TRUST/DESTROY cards, epilogue, title card with score and level |

## 12. API endpoints
`GET /api/health` · `POST /api/auth/register|login|guest|logout` · `GET /api/auth/me` · `GET|PUT|DELETE /api/progress` · `POST /api/progress/decision` · `POST /api/progress/complete` · `GET /api/ai/status` · `POST /api/ai/chat`. Full reference: [API_DOCUMENTATION.md](API_DOCUMENTATION.md).

## 13. Environment variables
**Backend** (`backend/.env`): `DATABASE_PATH` (default `./data/last_one.db`), `CORS_ORIGINS` (comma list), `SESSION_DAYS` (30), `AI_PROVIDER` (`anthropic` | `none`), `AI_MODEL` (`claude-opus-5-5`), `ANTHROPIC_API_KEY` (optional secret), `AI_RATE_LIMIT_PER_MIN` (12).
**Frontend** (`frontend/.env`): `VITE_API_URL` (empty locally; the Render URL in production).

## 14. Local setup instructions
1. Install Node 20+ and Python 3.11+.
2. `cd backend` → `python -m venv .venv` → `.\.venv\Scripts\pip install -r requirements.txt` → `copy .env.example .env` (optionally add `ANTHROPIC_API_KEY`).
3. `cd frontend` → `npm install`.

## 15. Run commands
| What | Command (from the folder shown) |
|---|---|
| Backend dev server (`backend/`) | `.\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000` |
| Frontend dev server (`frontend/`) | `npm run dev` → http://localhost:5173 |
| Typecheck (`frontend/`) | `npm run typecheck` |
| Frontend tests (`frontend/`) | `npm test` (Vitest, 124 tests) |
| Backend tests (`backend/`) | `.\.venv\Scripts\pip install -r requirements-dev.txt`, then `.\.venv\Scripts\python -m pytest` (29 tests) |
| Production build (`frontend/`) | `npm run build` → `dist/` |
| Preview build (`frontend/`) | `npm run preview` |

The frontend alone also works: without the backend it runs in offline/demo mode.

## 16. Testing procedures
Automated:
- `npm test` in `frontend/` (Vitest + jsdom, headless, about 2 s): **scenario data checks** (references resolve, every option has a fallback outcome, every decision has a good option, misleading ORION advice has confidence below 60%, a manual entry and no good outcome, timed decisions default to a real option, bad outcomes teach something, all text is in EN+HI); **engine rules** (pickups, logs, locks, frozen world during dialogs, conditional outcomes, repeat-choice guard, trust/suspicion, flood damage and life jacket, high ground, cover/helmet vs debris, quake lifecycle, drowning → fail → checkpoint, completion and scoring); a **full-story playthrough** (all five missions, quests 1–5, ending); **progression and scripted ORION** (levels, store, items, quests, EN/HI replies); **survival systems** (stamina, hydration, quick slots, carry weight, flashlight, flare, waypoint, loading saves from before these existed).
- `pytest` in `backend/` (temporary SQLite per test, no real LLM): health, register/login/me/logout, validation, duplicates, hashed passwords and tokens, guest, auth required, save/resume/version, size cap, reset, best score, decision log, threading regression, ORION fallback, LLM path with a fake model (context and safety rules in the prompt, messages stored), rejected replies, failures, rate limit, Hindi prompt.
- `npm run typecheck` and `npm run build`.
Manual checklist (performed 2026-12-14, see DEVELOPMENT_LOG.md):
1. `GET /api/health` → `ok`.
2. Register (try a mismatched confirmation first), log out, log in by username and by email, wrong password.
3. Guest login with the backend running and with it stopped (offline badge).
4. Character creation → dashboard. Open every panel; buy an item; change every setting; reset → Cancel.
5. New game → intro (click, Space, Skip) → Begin.
6. Each mission: pick up items, read logs, take every decision type (verify, timed timeout, locked option), complete it; die once and retry.
7. Reload mid-story → Continue resumes. With the backend running, check `player_saves` in SQLite.
8. Switch to Hindi on several screens. Ask ORION questions on the dashboard and in-game (Tab).
9. Ending: both choices, title card, Return to base.
Dev aid: in `npm run dev` builds, `window.__lastone` exposes `{ engine, game, useGame, useRuntime }` for scripted checks.

## 17. Deployment steps
Backend to Render (`backend/render.yaml`, health check `/api/health`, env vars above, a persistent disk for SQLite). Frontend to Vercel (root `frontend`, `VITE_API_URL` = Render URL, SPA rewrite in `vercel.json`). Step by step: [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md).

## 18. Current implementation status
| Area | Status |
|---|---|
| Auth (online, guest, offline demo), logout, sessions | ✅ implemented and tested |
| Character, dashboard, panels, store, settings, i18n EN/HI | ✅ tested |
| Intro cinematic | ✅ tested |
| Phase 1 interface: HUD, quick slots, inventory, map, shortcuts, main menu | ✅ tested in the browser at 1440, 820 and 390 px, EN and HI |
| 3D test area: movement, camera, physics, character, presets | ✅ tested in the browser, EN and HI |
| Flood mission in 3D | ✅ completed in the browser by the rooftop route; trail, drowning, retry and 2D fallback tested |
| Earthquake and landslide in 3D | ✅ both completed in the browser; slow on integrated graphics |
| Crash site and Facility OMEGA in 3D | ❌ not planned yet |
| Crash site, flood, earthquake, landslide, facility | ✅ completed start to finish in the browser (partly engine-driven; see §19) |
| Decisions, timed defaults, verify, scanner confidence, cover, debris, fail/retry | ✅ tested |
| Quests 1–5, achievements, XP/levels, items, credits | ✅ tested |
| Save/resume local and cloud | ✅ tested (reload, SQLite contents) |
| ORION scripted (EN, in-game and dashboard) | ✅ tested |
| ORION live LLM | ⚠️ implemented, **not tested** (no key available) |
| Ending: DESTROY branch | ✅ tested. TRUST branch ⚠️ implemented, not played |
| Production build | ✅ passes |
| Vercel/Render deployment | ⚠️ configured, not deployed |
| Mobile touch play | ⚠️ implemented (tap-to-move, tap objects), not tested on a device |
| Automated tests | ✅ 124 frontend (Vitest) + 29 backend (pytest), all passing |

## 19. Known bugs
- **Not hand-played at full length:** missions were completed with real UI clicks plus scripted engine calls (teleports between objects) through the dev hook, because the hidden browser pane throttled the game loop. Walking routes and hazard balance at normal speed need a manual pass.
- Vite warns about the main chunk (600 kB / 189 kB gzip).
- The AI rate limiter is per process and in memory.
- On a free Render instance without a disk, the SQLite database resets on redeploy.
- Space interacts in 2D missions and jumps in 3D ones. 3D has no touch controls, so touch-only devices get the 2D missions.
- Sprinting needs a keyboard; there is no touch control for it yet.
- Wall labels in the 2D world keep the old language until the mission reloads.
- When the tab is hidden the browser throttles the game loop (expected).

## 20. Future improvements
Phase 5 of the 3D upgrade (polish, starting with integrated graphics) first. A balance pass, live LLM verification, deployment and mobile testing are still open. Then new disasters (wildfire, cyclone, heatwave, tsunami), survivor NPCs, mission replay, leaderboards, PostgreSQL, password reset, PWA, a classroom summary mode and more languages. See [FUTURE_ROADMAP.md](FUTURE_ROADMAP.md).
