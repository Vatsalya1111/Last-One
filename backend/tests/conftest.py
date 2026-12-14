"""Test setup: a throwaway SQLite file and no real LLM calls.

Environment variables must be set before `app` is imported, because
app.core.config reads them at import time (load_dotenv never overrides them).
"""
import os
import tempfile
from pathlib import Path

_TMP = Path(tempfile.mkdtemp(prefix="lastone-tests-"))
os.environ["DATABASE_PATH"] = str(_TMP / "test.db")
os.environ["AI_PROVIDER"] = "none"  # never reach a real model from tests
os.environ["AI_RATE_LIMIT_PER_MIN"] = "3"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.api import ai as ai_api  # noqa: E402
from app.core.config import settings  # noqa: E402


_db_counter = {"n": 0}


@pytest.fixture()
def client(monkeypatch):
    # A fresh database file per test (Windows can't delete a file SQLite still has open).
    _db_counter["n"] += 1
    monkeypatch.setattr(settings, "database_path", str(_TMP / f"test{_db_counter['n']}.db"))
    ai_api._buckets.clear()
    with TestClient(app) as c:  # runs the lifespan → init_db()
        yield c


_counter = {"n": 0}


@pytest.fixture()
def user(client):
    """Register a fresh user; returns (headers, payload)."""
    _counter["n"] += 1
    n = _counter["n"]
    body = {"username": f"tester{n}", "email": f"tester{n}@example.test", "password": "correct-horse-1", "remember": True}
    r = client.post("/api/auth/register", json=body)
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}, body
