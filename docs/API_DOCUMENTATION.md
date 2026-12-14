# API Documentation

Base URL: same origin in development (Vite proxies `/api` → `http://127.0.0.1:8000`), or `VITE_API_URL` in production.
All bodies are JSON. Authenticated endpoints need `Authorization: Bearer <token>`.
Errors use FastAPI's shape: `{"detail": "message"}` (or a validation list for 422).

## Health

### `GET /api/health`
```json
{ "status": "ok", "service": "last-one-api", "llm": false }
```
Used by the loading screen and by Render's health check.

## Auth

### `POST /api/auth/register` → 201
```json
{ "username": "pilot_qa", "email": "pilot@example.test", "password": "at-least-8-chars", "remember": true }
```
Username: 3–24 characters, letters, digits and `_ - .`. Password: 8–128 characters. Response:
```json
{ "token": "…", "user": { "id": 1, "username": "pilot_qa", "email": "…", "is_guest": false } }
```
409 if the username or email is taken.

### `POST /api/auth/login`
`{ "identifier": "username or email", "password": "…", "remember": true }` → same as register. `remember` gives a 30-day session (`SESSION_DAYS`); otherwise 1 day. 401 "Invalid username or password".

### `POST /api/auth/guest` → 201
Creates a guest account (`is_guest: true`) and returns a token.

### `POST /api/auth/logout` → 204
Deletes the current session.

### `GET /api/auth/me`
Returns the `user` object. 401 "Session expired" if the token is invalid or expired.

**Security:** passwords are hashed with scrypt (n=2^14, r=8, p=1, 16-byte salt). Session tokens are random 32-byte values. Only their SHA-256 digest is stored.

## Progress

### `GET /api/progress`
```json
{ "character": {…}, "settings": {…}, "state": {…}, "updated_at": "2026-12-14 10:00:00", "exists": true }
```
With no save yet: `{ "character": {}, "settings": {}, "state": {}, "updated_at": null, "exists": false }`.

### `PUT /api/progress`
`{ "character": {…}, "settings": {…}, "state": {…} }`: the whole save (`state` is the frontend `ProgressState`). Maximum 200 KB (413 "Save too large" otherwise). Returns the stored save in the same shape as GET. The database bumps `player_saves.version` on every overwrite.

### `DELETE /api/progress` → 204
Resets the save (Settings → Reset progress).

### `POST /api/progress/decision` → 201
`{ "scenario": "flood", "decision_id": "vehicle", "option_id": "search" }` → `{ "ok": true }`. Analytics log of choices.

### `POST /api/progress/complete` → 201
`{ "scenario": "flood", "score": 894 }`. Keeps the best score per scenario. Returns `{ "completions": [{ "scenario", "best_score", "completed_at" }, …] }`.

## ORION

### `GET /api/ai/status`
`{ "llm": false, "provider": "anthropic", "model": "claude-opus-5-5" }`

### `POST /api/ai/chat`
Auth optional (signed-in users get their messages stored).
```json
{
  "message": "Is the passage safe?",
  "language": "en",
  "history": [{ "role": "user", "content": "…" }, { "role": "orion", "content": "…" }],
  "context": { "chapter": "earthquake", "scenario": "earthquake", "phase": "quake", "mission": "…",
               "health": 70, "energy": 55, "inventory": ["scanner"], "recent_decisions": ["quake:freeze"],
               "discoveries": ["log_seismic"], "suspicion": 30, "revealed": false, "hazard_level": 40 }
}
```
Response:
```json
{ "reply": "…" | null, "source": "llm" | "unavailable", "note": null | "no-llm" | "rate-limited" | "llm-failed" }
```
When `source` is `unavailable`, the client uses its scripted ORION.

## Database (SQLite)

| Table | Purpose |
|---|---|
| `users` | id, username, email, password_hash, is_guest, created_at |
| `sessions` | token_hash, user_id, expires_at |
| `player_saves` | user_id, character JSON, settings JSON, state JSON (inventory, quests, achievements, flags, discoveries, chapter, XP…), version, updated_at |
| `decisions` | user_id, scenario, decision_id, option_id, created_at |
| `disaster_completions` | user_id, scenario, best_score, completed_at |
| `ai_messages` | user_id, role, content, chapter, created_at |

The schema is created on startup (`init_db()`, `CREATE TABLE IF NOT EXISTS`).
