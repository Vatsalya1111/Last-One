"""LAST ONE backend — FastAPI entry point.

Run locally:  uvicorn app.main:app --reload --port 8000   (from backend/)
"""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.api import ai, auth, progress
from app.core.config import settings
from app.database.db import get_conn, init_db


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        init_db()
    except HTTPException:
        pass  # no database: the API answers 503 and the game saves on the player's device
    yield


app = FastAPI(title="LAST ONE API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)
app.include_router(progress.router)
app.include_router(ai.router)


@app.get("/api/health", tags=["meta"])
def health() -> dict:
    """Says "ok" only when accounts and saves really work, because the game decides on this."""
    with get_conn() as conn:
        conn.execute("SELECT 1")
    return {"status": "ok", "service": "last-one-api", "llm": settings.llm_configured}
