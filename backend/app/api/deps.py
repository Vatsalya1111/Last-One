"""Shared FastAPI dependencies: database connection and the current user."""
from __future__ import annotations

import sqlite3
from datetime import datetime, timezone

from fastapi import Depends, Header, HTTPException, status

from app.core.security import token_digest
from app.database.db import db_dependency


def current_user(
    authorization: str | None = Header(default=None),
    conn: sqlite3.Connection = Depends(db_dependency),
) -> sqlite3.Row:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not signed in")
    token = authorization.split(" ", 1)[1].strip()
    row = conn.execute(
        "SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?",
        (token_digest(token),),
    ).fetchone()
    if row is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired")
    if datetime.fromisoformat(row["expires_at"]) < datetime.now(timezone.utc):
        conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_digest(token),))
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired")
    return row
