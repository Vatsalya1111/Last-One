# LAST ONE: The Final Survivor

*The last human. The first choice.*

A single-player, browser-based survival game. You are the only survivor of the research vessel AURORA-7. Guided by the onboard AI **ORION**, you cross a flood, an earthquake and a landslide on your way to a hidden research facility. There you learn the truth about the "natural" disasters and make the final choice: **TRUST ORION** or **DESTROY ORION**.

The disasters teach real preparedness (high ground in floods, Drop-Cover-Hold On in earthquakes, moving across a slide path rather than down it). ORION's advice is sometimes deliberately wrong, so the game also teaches you to check what an AI tells you against the field manual.

- **Frontend:** React 19 + TypeScript + Vite, Phaser 3 (game world), Tailwind CSS v4, Framer Motion, Zustand, Lucide icons
- **Backend:** FastAPI + Pydantic + SQLite (auth, cloud saves, decision log, optional LLM for ORION)
- **Languages:** English and Hindi (UI, story, ORION)
- **Works without an AI key:** ORION falls back to a scripted brain that knows which scenario you're in
- **Works without the backend:** accounts and saves fall back to the browser (demo/offline mode)

## Quick start (local)

Prerequisites: Node 20+ and Python 3.11+.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
copy .env.example .env
.\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to the backend on port 8000.

To give ORION a language model, put an Anthropic key in `backend/.env` (`ANTHROPIC_API_KEY=...`). The key stays on the server and is never sent to the browser.

## Tests

```powershell
cd frontend
npm test
```

```powershell
cd backend
.\.venv\Scripts\pip install -r requirements-dev.txt
.\.venv\Scripts\python -m pytest
```

## Controls

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move | WASD or arrow keys | Tap / click where to go |
| Sprint | Hold Shift | (keyboard only) |
| Interact | E or Space | Tap the glowing object or the prompt |
| Select a quick slot | 1–5 | Click the slot |
| Use the selected item | F | Use button above the slots |
| Inventory | I | Backpack button |
| Map | M | Click the minimap |
| Talk to ORION | Tab | ORION button |
| Pause | Esc | Pause button |
| Choose a decision option | 1–5 | Click the option |

### Missions in 3D

The flood, the earthquake and the landslide play in third-person 3D on computers with a mouse and WebGL 2. Click the world to capture the mouse. WASD moves, Shift sprints, Space jumps, C crouches, X switches between walking and running, E interacts, F uses the selected item, I opens the backpack, M the map, Tab ORION, Esc pauses. While the ground shakes, press E at a desk to get under it. On a laptop with integrated graphics, choose **Settings → Graphics → Low** or play in 2D: turn off **Settings → Missions in 3D** before starting the mission.

### 3D test area

Main menu → **3D test area** opens the prototype of the third-person version. WASD moves, the mouse turns the camera, the wheel zooms, Shift sprints, Space jumps, C crouches, X switches between walking and running, E searches crates, Esc pauses. It needs a keyboard and WebGL 2, and it doesn't change story progress.

## Documentation

| Document | Contents |
|---|---|
| [docs/PROJECT_BLUEPRINT.md](docs/PROJECT_BLUEPRINT.md) | The living master document: story, features, architecture, setup, status, known bugs |
| [docs/MIGRATION_PLAN_3D.md](docs/MIGRATION_PLAN_3D.md) | The phased plan for the third-person 3D version |
| [docs/ASSETS.md](docs/ASSETS.md) | 3D asset sources, licences and build steps |
| [docs/GAME_DESIGN_DOCUMENT.md](docs/GAME_DESIGN_DOCUMENT.md) | Story, missions, decisions, progression, preparedness lessons |
| [docs/TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md) | How the code fits together |
| [docs/DISASTER_ENGINE_GUIDE.md](docs/DISASTER_ENGINE_GUIDE.md) | How to add a new disaster scenario |
| [docs/AI_ASSISTANT_GUIDE.md](docs/AI_ASSISTANT_GUIDE.md) | ORION: scripted brain, LLM path, trust system |
| [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | REST endpoints |
| [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) | Vercel + Render |
| [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) | What was built, tested and fixed, per phase |
| [docs/FUTURE_ROADMAP.md](docs/FUTURE_ROADMAP.md) | What comes next |
| [CLAUDE_CONTEXT.md](CLAUDE_CONTEXT.md) | Short context for future AI-assisted sessions |
