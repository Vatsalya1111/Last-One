"""Database access: SQLite for local work, PostgreSQL when DATABASE_URL is set.

Queries are written once, with `?` placeholders and SQL that both understand.
One connection per request. The schema is created on the first connection of a
process, because serverless hosts don't reliably run startup hooks.
"""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from fastapi import HTTPException

from app.core.config import settings

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email         TEXT UNIQUE COLLATE NOCASE,
    password_hash TEXT,
    is_guest      INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
);
-- One save slot per user. character/settings/state are JSON documents that
-- mirror the frontend's persisted store (player stats, inventory, quests,
-- achievements, story flags, chapter, discoveries).
CREATE TABLE IF NOT EXISTS player_saves (
    user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    character  TEXT NOT NULL DEFAULT '{}',
    settings   TEXT NOT NULL DEFAULT '{}',
    state      TEXT NOT NULL DEFAULT '{}',
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS decisions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scenario    TEXT NOT NULL,
    decision_id TEXT NOT NULL,
    option_id   TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS disaster_completions (
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scenario     TEXT NOT NULL,
    best_score   INTEGER NOT NULL,
    completed_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, scenario)
);
CREATE TABLE IF NOT EXISTS ai_messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role       TEXT NOT NULL CHECK (role IN ('user', 'orion')),
    content    TEXT NOT NULL,
    chapter    TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ai_user ON ai_messages(user_id, id);
CREATE INDEX IF NOT EXISTS idx_decisions_user ON decisions(user_id);
"""

# The same tables in PostgreSQL. Names are unique regardless of case, as NOCASE does in SQLite.
PG_SCHEMA = (
    SCHEMA.replace("INTEGER PRIMARY KEY AUTOINCREMENT", "INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY")
    .replace(" UNIQUE COLLATE NOCASE", "")
    .replace("(datetime('now'))", "(to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS'))")
    + """
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users (lower(username));
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users (lower(email));
"""
)

_ready: set[str] = set()


class PgConnection:
    """psycopg behind the few sqlite3.Connection methods the routers use."""

    def __init__(self, url: str) -> None:
        import psycopg
        from psycopg.rows import dict_row

        # Hosted databases sit behind a connection pooler, which doesn't support prepared statements.
        self._conn = psycopg.connect(url, row_factory=dict_row, connect_timeout=5, prepare_threshold=None)

    def execute(self, sql: str, params: tuple = ()) -> Any:
        return self._conn.execute(sql.replace("?", "%s"), params)

    def executemany(self, sql: str, rows: list[tuple]) -> None:
        with self._conn.cursor() as cur:
            cur.executemany(sql.replace("?", "%s"), rows)

    def create_schema(self) -> None:
        # Two instances may start at the same moment; the lock lets one finish first.
        self._conn.execute("SELECT pg_advisory_xact_lock(7304)")
        self._conn.execute(PG_SCHEMA)
        self._conn.commit()

    def commit(self) -> None:
        self._conn.commit()

    def close(self) -> None:
        self._conn.close()


def _connect_sqlite() -> sqlite3.Connection:
    path = settings.database_path
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    # FastAPI may open, use and close a connection on different threadpool threads
    # (never concurrently), so the same-thread check is disabled.
    conn = sqlite3.connect(path, check_same_thread=False, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    if path not in _ready:
        conn.executescript(SCHEMA)
        _ready.add(path)
    return conn


def connect() -> Any:
    """Open a connection, or answer 503, on which the game switches to saving on the player's device."""
    url = settings.database_url
    if not url:
        if not settings.has_storage:
            raise HTTPException(503, "No database configured")
        return _connect_sqlite()
    import psycopg

    try:
        conn = PgConnection(url)
        if url not in _ready:
            conn.create_schema()
            _ready.add(url)
        return conn
    except psycopg.OperationalError as exc:
        # Never include the error itself: it can name the database host and user.
        raise HTTPException(503, "Database unavailable") from exc


def init_db() -> None:
    connect().close()


@contextmanager
def get_conn() -> Iterator[Any]:
    conn = connect()
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def db_dependency() -> Iterator[Any]:
    with get_conn() as conn:
        yield conn
