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

## Data flow: one frame of gameplay

1. Phaser `update()` reads input and sets the player velocity (frozen during a modal or while holding cover).
2. `engine.update(dt, x, y, moving)` applies the hazard, damage, triggers and goals.
3. Damage and energy are flushed to `useGame` every 0.5 s. HUD values go to `useRuntime` at 10 Hz.
4. React HUD components subscribe to `useRuntime` and `useGame` and re-render.
5. Interacting (E/Space/tap) calls `engine.interact(obj)`, which can open a modal. The world pauses until the modal is resolved via `engine.choose` / `resolveOutcome` / `closeModal`.
6. `useGame` changes trigger `saveService` (subscribed) → localStorage now, backend PUT after the debounce.

## Mission lifecycle

```
GameScreen mounts (scenarioId pinned from the chapter)
  → new DisasterEngine(cfg)  (tops up health/energy to 30, snapshots the checkpoint)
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

- Production bundle: main JS 644 kB (203 kB gzip), CSS 51 kB (10 kB gzip), GameScreen 31 kB, ScenarioScene 18 kB, Phaser 1.19 MB (318 kB gzip, lazy).
- Graphics quality "low" disables rain and particles. The fog uses one RenderTexture with an erased light circle.
- Ground is baked to a single texture per mission. Wall bodies are static. Danger-zone particles are created once.

## Testing approach used

- `tsc -b` (strict, `noUnusedLocals`) and `vite build` on every change.
- Backend smoke tests with HTTP calls (register/login/me/progress/complete/chat/guest/logout).
- In-browser play in the built-in browser: UI flows by clicking and typing. Missions were driven through the dev-only `window.__lastone` hook (`import.meta.env.DEV` only, confirmed absent from `dist`).
- Automated: Vitest suites in `frontend/src/**/__tests__` drive the engine headless through `src/test/helpers.ts` (`start`, `use`, `decide`, `answer`, `tick`). Pytest in `backend/tests` uses a temporary SQLite file per test and a fake LLM.
