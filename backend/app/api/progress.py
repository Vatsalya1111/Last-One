"""Save/resume, decision log and disaster completion records."""
from __future__ import annotations

import json
import sqlite3

from fastapi import APIRouter, Depends

from app.api.deps import current_user
from app.database.db import db_dependency
from app.schemas.models import CompletionIn, DecisionIn, SaveIn, SaveOut

router = APIRouter(prefix="/api/progress", tags=["progress"])

MAX_DOC_BYTES = 200_000


@router.get("", response_model=SaveOut)
def get_save(user: sqlite3.Row = Depends(current_user), conn: sqlite3.Connection = Depends(db_dependency)) -> SaveOut:
    row = conn.execute("SELECT * FROM player_saves WHERE user_id = ?", (user["id"],)).fetchone()
    if row is None:
        return SaveOut(exists=False)
    return SaveOut(
        character=json.loads(row["character"]),
        settings=json.loads(row["settings"]),
        state=json.loads(row["state"]),
        updated_at=row["updated_at"],
        exists=True,
    )


@router.put("", response_model=SaveOut)
def put_save(
    body: SaveIn, user: sqlite3.Row = Depends(current_user), conn: sqlite3.Connection = Depends(db_dependency)
) -> SaveOut:
    docs = [json.dumps(body.character), json.dumps(body.settings), json.dumps(body.state)]
    if sum(len(d) for d in docs) > MAX_DOC_BYTES:
        from fastapi import HTTPException

        raise HTTPException(413, "Save too large")
    conn.execute(
        """INSERT INTO player_saves (user_id, character, settings, state, updated_at)
           VALUES (?, ?, ?, ?, datetime('now'))
           ON CONFLICT(user_id) DO UPDATE SET character = excluded.character, settings = excluded.settings,
             state = excluded.state, version = version + 1, updated_at = excluded.updated_at""",
        (user["id"], *docs),
    )
    return get_save(user, conn)


@router.delete("", status_code=204)
def reset_save(user: sqlite3.Row = Depends(current_user), conn: sqlite3.Connection = Depends(db_dependency)) -> None:
    for table in ("player_saves", "decisions", "disaster_completions", "ai_messages"):
        conn.execute(f"DELETE FROM {table} WHERE user_id = ?", (user["id"],))


@router.post("/decision", status_code=201)
def log_decision(
    body: DecisionIn, user: sqlite3.Row = Depends(current_user), conn: sqlite3.Connection = Depends(db_dependency)
) -> dict:
    conn.execute(
        "INSERT INTO decisions (user_id, scenario, decision_id, option_id) VALUES (?, ?, ?, ?)",
        (user["id"], body.scenario, body.decision_id, body.option_id),
    )
    return {"ok": True}


@router.post("/complete", status_code=201)
def complete(
    body: CompletionIn, user: sqlite3.Row = Depends(current_user), conn: sqlite3.Connection = Depends(db_dependency)
) -> dict:
    conn.execute(
        """INSERT INTO disaster_completions (user_id, scenario, best_score) VALUES (?, ?, ?)
           ON CONFLICT(user_id, scenario) DO UPDATE SET best_score = MAX(best_score, excluded.best_score),
             completed_at = datetime('now')""",
        (user["id"], body.scenario, body.score),
    )
    rows = conn.execute(
        "SELECT scenario, best_score, completed_at FROM disaster_completions WHERE user_id = ?", (user["id"],)
    ).fetchall()
    return {"completions": [dict(r) for r in rows]}
