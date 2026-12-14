# Deployment Guide

Target: **frontend on Vercel**, **backend on Render**, **SQLite** (with a path to PostgreSQL).

> Status: the deployment configuration is written but has not been deployed yet. The production build (`npm run build`) has been verified locally.

## 1. Backend on Render

The repo includes `backend/render.yaml`.

1. Push the repository to GitHub.
2. In Render: **New → Blueprint**, pick the repo. Or create a **Web Service** manually:
   - Root directory: `backend`
   - Runtime: Python, version `3.12.7` (env var `PYTHON_VERSION`)
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Health check path: `/api/health`
3. Environment variables:

| Variable | Value |
|---|---|
| `CORS_ORIGINS` | Your Vercel URL, e.g. `https://last-one.vercel.app` (comma-separated list). `*.vercel.app` preview URLs are allowed automatically. |
| `DATABASE_PATH` | `/var/data/last_one.db` if you attach a Render Disk mounted at `/var/data`. Otherwise the default (ephemeral, reset on each deploy). |
| `SESSION_DAYS` | `30` |
| `AI_PROVIDER` | `anthropic`, or `none` to force scripted ORION |
| `AI_MODEL` | `claude-opus-5-5` |
| `ANTHROPIC_API_KEY` | Optional. Set it as a **secret** in the Render dashboard, never in the repo. |
| `AI_RATE_LIMIT_PER_MIN` | `12` |

4. Check: `https://<service>.onrender.com/api/health` → `{"status":"ok",…}`.

**SQLite on Render:** free instances have an ephemeral filesystem. Attach a persistent disk for real use, or move to PostgreSQL (below). A database reset deletes accounts and cloud saves. Copies of saves stay in each player's browser, but players can't log in to an account that no longer exists. Use a disk (or PostgreSQL) in production.

## 2. Frontend on Vercel

1. **New Project** → import the repo → **Root Directory: `frontend`**. Vercel detects Vite.
2. Build command `npm run build`, output `dist` (the defaults).
3. Environment variable: `VITE_API_URL=https://<service>.onrender.com` (no trailing slash).
4. `frontend/vercel.json` rewrites every path to `index.html` (single-page app).
5. Deploy and open the URL. The loading screen shows "Uplink established" when the backend is reachable. If not, the game runs in offline/demo mode.

Render free instances sleep. The first request after idle can take about 30–60 s, and the loading screen's health check (3.5 s timeout) may report offline. The game still works, and cloud sync resumes on the next login.

## 3. Moving to PostgreSQL later

All SQL is in `backend/app/database/db.py` and the three routers and is standard SQL. To migrate:
1. Add `psycopg[binary]` to `requirements.txt`.
2. Replace `connect()` with a Postgres connection driven by `DATABASE_URL`. Change `?` placeholders to `%s` and `INTEGER PRIMARY KEY AUTOINCREMENT` to `SERIAL`/`IDENTITY`.
3. Copy the data with a one-off script (tables are listed in API_DOCUMENTATION.md).

## 4. Local production check

```powershell
cd frontend
npm run build
npm run preview
```

Vite's preview server serves `dist/`. For `/api` to work, set `VITE_API_URL=http://127.0.0.1:8000` before building, and add `http://localhost:4173` to the backend's `CORS_ORIGINS`.

## 5. Secrets checklist

- `backend/.env` and `frontend/.env` are git-ignored. Only the `.env.example` files are committed.
- The Anthropic key exists only in the backend's environment.
- `backend/data/*.db` is git-ignored.
