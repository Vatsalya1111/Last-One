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
| Interact | E or Space | Tap the glowing object |
| Talk to ORION | Tab | ORION button |
| Inventory | I | Pause → Inventory |
| Pause | Esc | Pause button |
| Choose a decision option | 1–5 | Click the option |

## Documentation

| Document | Contents |
|---|---|
| [docs/PROJECT_BLUEPRINT.md](docs/PROJECT_BLUEPRINT.md) | The living master document: story, features, architecture, setup, status, known bugs |
| [docs/GAME_DESIGN_DOCUMENT.md](docs/GAME_DESIGN_DOCUMENT.md) | Story, missions, decisions, progression, preparedness lessons |
| [docs/TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md) | How the code fits together |
| [docs/DISASTER_ENGINE_GUIDE.md](docs/DISASTER_ENGINE_GUIDE.md) | How to add a new disaster scenario |
| [docs/AI_ASSISTANT_GUIDE.md](docs/AI_ASSISTANT_GUIDE.md) | ORION: scripted brain, LLM path, trust system |
| [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | REST endpoints |
| [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) | Vercel + Render |
| [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) | What was built, tested and fixed, per phase |
| [docs/FUTURE_ROADMAP.md](docs/FUTURE_ROADMAP.md) | What comes next |
| [CLAUDE_CONTEXT.md](CLAUDE_CONTEXT.md) | Short context for future AI-assisted sessions |
