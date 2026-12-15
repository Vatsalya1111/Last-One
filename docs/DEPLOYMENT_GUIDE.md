# Deployment Guide

Recommended: **everything on Vercel**, with a Neon PostgreSQL database. One project serves the game and the API from the same address.

> Status: the Vercel build was run locally with Vercel's own tool, and the backend tests pass on PostgreSQL. Update this line once the live site has been checked with a database.

## A. Everything on Vercel (recommended)

1. Import the repository. Leave **Root Directory** empty (the repository root). An older project that uses `frontend` must be changed: **Settings → Build and Deployment → Root Directory**, clear it and save.
2. In the project, open **Storage**, create a **Neon** (Postgres) database on the free plan and connect it to the project for all environments. This adds `DATABASE_URL`.
3. **Deployments → Redeploy**. Environment variables only reach new deployments.
4. Open `https://<project>.vercel.app/api/health`. It should show `"status":"ok"`. A 503 means that no database is connected or reachable.
5. Optional, for AI replies: add `ANTHROPIC_API_KEY` as a secret environment variable. Anyone who opens the site can then use it, at your cost. Without it ORION is scripted.

How it fits together: `vercel.json` builds `frontend/` and sends `/api/*` to `api/index.py`, which loads `backend/app`. Root `requirements.txt` lists what the function needs; keep it in step with `backend/requirements.txt`. The tables are created on the first request.

Without a database the API answers 503 and the game keeps accounts and saves in the player's browser, so the site is always playable.

# Alternative: backend on Render

Frontend on Vercel (Root Directory `frontend`), backend on Render, SQLite or PostgreSQL (`DATABASE_URL`).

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

**SQLite on Render:** free instances have an ephemeral filesystem, which is also wiped when they wake from sleep. Attach a persistent disk for real use, or move to PostgreSQL (below). A database reset deletes accounts and cloud saves. Copies of saves stay in each player's browser, but players can't log in to an account that no longer exists. Use a disk (or PostgreSQL) in production.

## 2. Frontend on Vercel

1. **New Project** → import the repo → **Root Directory: `frontend`**. Vercel detects Vite.
2. Build command `npm run build`, output `dist` (the defaults).
3. Environment variable: `VITE_API_URL=https://<service>.onrender.com` (no trailing slash).
4. `frontend/vercel.json` rewrites every path to `index.html` (single-page app).
5. Deploy and open the URL. The loading screen shows "Uplink established" when the backend is reachable. If not, the game runs in offline/demo mode.

Render free instances sleep. The first request after idle can take about 30–60 s, and the loading screen's health check (3.5 s timeout) may report offline. The game still works, and cloud sync resumes on the next login.

## 3. PostgreSQL

Set `DATABASE_URL` (a `postgresql://` address) and the backend uses PostgreSQL instead of SQLite; nothing else changes. Existing SQLite data isn't copied.

To run the backend tests on it, use a throwaway database, because its tables are emptied: set `TEST_DATABASE_URL`, then `python -m pytest`.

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
