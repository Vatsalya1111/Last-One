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
