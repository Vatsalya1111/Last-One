"""ORION chat endpoint. Never exposes keys; falls back to client-side scripted ORION."""
from __future__ import annotations

import sqlite3
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, Header

from app.core.config import settings
from app.core.security import token_digest
from app.database.db import db_dependency
from app.schemas.models import ChatIn, ChatOut
from app.services.ai.orion import generate_reply

router = APIRouter(prefix="/api/ai", tags=["ai"])

_buckets: dict[str, deque[float]] = defaultdict(deque)


def _rate_ok(key: str) -> bool:
    now = time.monotonic()
    q = _buckets[key]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= settings.ai_max_requests_per_minute:
        return False
    q.append(now)
    return True


def _user_id(conn: sqlite3.Connection, authorization: str | None) -> int | None:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    row = conn.execute(
        "SELECT user_id FROM sessions WHERE token_hash = ?", (token_digest(authorization[7:].strip()),)
    ).fetchone()
    return row["user_id"] if row else None


@router.get("/status")
def status() -> dict:
    return {"llm": settings.llm_configured, "provider": settings.ai_provider, "model": settings.ai_model}


@router.post("/chat", response_model=ChatOut)
async def chat(
    body: ChatIn,
    authorization: str | None = Header(default=None),
    conn: sqlite3.Connection = Depends(db_dependency),
) -> ChatOut:
    user_id = _user_id(conn, authorization)
    if not settings.llm_configured:
        return ChatOut(reply=None, source="unavailable", note="no-llm")
    if not _rate_ok(str(user_id or "anon")):
        return ChatOut(reply=None, source="unavailable", note="rate-limited")
    reply = await generate_reply(body)
    if reply is None:
        return ChatOut(reply=None, source="unavailable", note="llm-failed")
    if user_id is not None:
        conn.executemany(
            "INSERT INTO ai_messages (user_id, role, content, chapter) VALUES (?, ?, ?, ?)",
            [(user_id, "user", body.message, body.context.chapter), (user_id, "orion", reply, body.context.chapter)],
        )
    return ChatOut(reply=reply, source="llm")
