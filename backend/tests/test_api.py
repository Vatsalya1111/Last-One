"""API tests: health, auth, saves, analytics and the ORION endpoint."""

import pytest

from app.core.config import settings
from app.database.db import connect
from app.core.security import hash_password, verify_password
from app.schemas.models import AIContext, ChatIn
from app.services.ai import orion


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"
    assert r.json()["llm"] is False


# --------------------------------------------------------------------- auth
def test_register_login_me_logout(client, user):
    headers, body = user
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["username"] == body["username"]

    for ident in (body["username"], body["email"]):
        r = client.post("/api/auth/login", json={"identifier": ident, "password": body["password"], "remember": False})
        assert r.status_code == 200, ident

    assert client.post("/api/auth/logout", headers=headers).status_code == 204
    assert client.get("/api/auth/me", headers=headers).status_code == 401


def test_duplicate_username_rejected(client, user):
    _, body = user
    r = client.post("/api/auth/register", json={**body, "email": "other@example.test"})
    assert r.status_code == 409


def test_wrong_password_rejected(client, user):
    _, body = user
    r = client.post("/api/auth/login", json={"identifier": body["username"], "password": "not-the-password"})
    assert r.status_code == 401
    assert r.json()["detail"] == "Invalid username or password"


@pytest.mark.parametrize(
    "patch",
    [{"password": "short7x"}, {"username": "ab"}, {"username": "bad name!"}, {"email": "not-an-email"}],
)
def test_register_validation(client, patch):
    body = {"username": "valid_user", "email": "valid@example.test", "password": "long-enough-1", **patch}
    assert client.post("/api/auth/register", json=body).status_code == 422


def test_passwords_are_hashed_never_plaintext(client, user):
    _, body = user
    conn = connect()
    stored = tuple(dict(conn.execute("SELECT password_hash FROM users WHERE username = ?", (body["username"],)).fetchone()).values())[0]
    conn.close()
    assert body["password"] not in stored
    assert stored.startswith("scrypt$")
    assert verify_password(body["password"], stored)
    assert not verify_password("wrong", stored)
    assert hash_password("x") != hash_password("x")  # salted


def test_session_tokens_are_stored_hashed(client, user):
    headers, _ = user
    token = headers["Authorization"].split()[1]
    conn = connect()
    rows = [r["token_hash"] for r in conn.execute("SELECT token_hash FROM sessions")]
    conn.close()
    assert token not in rows


def test_guest(client):
    r = client.post("/api/auth/guest")
    assert r.status_code == 201
    assert r.json()["user"]["is_guest"] is True


def test_protected_endpoints_need_a_token(client):
    assert client.get("/api/progress").status_code == 401
    assert client.get("/api/progress", headers={"Authorization": "Bearer nope"}).status_code == 401


# --------------------------------------------------------------- progress
def test_save_and_resume(client, user):
    headers, _ = user
    empty = client.get("/api/progress", headers=headers).json()
    assert empty["exists"] is False

    save = {"character": {"name": "Asha"}, "settings": {"language": "hi"}, "state": {"chapter": "flood", "xp": 120}}
    r1 = client.put("/api/progress", json=save, headers=headers)
    assert r1.status_code == 200
    assert r1.json()["exists"] is True
    client.put("/api/progress", json={**save, "state": {"chapter": "earthquake", "xp": 300}}, headers=headers)
    conn = connect()
    assert tuple(dict(conn.execute("SELECT version FROM player_saves").fetchone()).values())[0] == 2  # bumped on every overwrite
    conn.close()

    got = client.get("/api/progress", headers=headers).json()
    assert got["state"] == {"chapter": "earthquake", "xp": 300}
    assert got["character"]["name"] == "Asha"


def test_save_size_cap(client, user):
    headers, _ = user
    huge = {"character": {}, "settings": {}, "state": {"blob": "x" * 250_000}}
    assert client.put("/api/progress", json=huge, headers=headers).status_code == 413


def test_reset_progress(client, user):
    headers, _ = user
    client.put("/api/progress", json={"character": {}, "settings": {}, "state": {"xp": 5}}, headers=headers)
    assert client.delete("/api/progress", headers=headers).status_code == 204
    assert client.get("/api/progress", headers=headers).json()["exists"] is False


def test_completion_keeps_best_score(client, user):
    headers, _ = user
    client.post("/api/progress/complete", json={"scenario": "flood", "score": 500}, headers=headers)
    client.post("/api/progress/complete", json={"scenario": "flood", "score": 300}, headers=headers)
    r = client.post("/api/progress/complete", json={"scenario": "flood", "score": 400}, headers=headers)
    assert r.status_code == 201
    best = {c["scenario"]: c["best_score"] for c in r.json()["completions"]}
    assert best["flood"] == 500


def test_decision_log(client, user):
    headers, _ = user
    r = client.post(
        "/api/progress/decision", json={"scenario": "flood", "decision_id": "vehicle", "option_id": "leave"}, headers=headers
    )
    assert r.status_code == 201


def test_many_sequential_requests_do_not_error(client, user):
    """Regression: SQLite connections used across threadpool threads caused 500s."""
    headers, _ = user
    for _ in range(20):
        assert client.get("/api/progress", headers=headers).status_code == 200


# ------------------------------------------------------------------ ORION
def _chat(**ctx):
    return {"message": "Where should I go?", "language": "en", "history": [], "context": {"chapter": "flood", **ctx}}


def test_chat_without_llm_falls_back(client):
    r = client.post("/api/ai/chat", json=_chat())
    assert r.status_code == 200
    assert r.json() == {"reply": None, "source": "unavailable", "note": "no-llm"}


def test_status_never_exposes_keys(client, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-test-not-real")
    body = client.get("/api/ai/status").text
    assert "sk-test" not in body


@pytest.fixture()
def fake_llm(monkeypatch):
    """Pretend an LLM is configured and answer with whatever `reply["text"]` holds."""
    reply = {"text": "Water rising. Move to the northern ridge now."}

    async def fake_call(system, body):
        reply["system"] = system
        return reply["text"]

    monkeypatch.setattr(type(settings), "llm_configured", property(lambda self: True))
    monkeypatch.setattr(orion, "_call_anthropic", fake_call)
    return reply


def test_chat_with_llm(client, user, fake_llm):
    headers, _ = user
    r = client.post("/api/ai/chat", json=_chat(health=40, inventory=["rope"]), headers=headers)
    assert r.json() == {"reply": fake_llm["text"], "source": "llm", "note": None}
    # the game context reaches the model, and the safety rules are always included
    assert "survivor health 40/100" in fake_llm["system"]
    assert "rope" in fake_llm["system"]
    assert "higher ground" in fake_llm["system"]
    conn = connect()
    assert tuple(dict(conn.execute("SELECT COUNT(*) FROM ai_messages").fetchone()).values())[0] == 2
    conn.close()


@pytest.mark.parametrize(
    "bad",
    ["As a language model I cannot help.", "I caused the floods. It was my fault.", "x" * 1000, ""],
)
def test_bad_llm_replies_are_rejected(client, fake_llm, bad):
    fake_llm["text"] = bad
    r = client.post("/api/ai/chat", json=_chat())
    assert r.json()["source"] == "unavailable"
    assert r.json()["note"] == "llm-failed"


def test_confession_allowed_after_reveal(fake_llm):
    body = ChatIn(message="Did you do this?", language="en", history=[], context=AIContext(chapter="ending", revealed=True))
    assert orion.validate_reply("I manipulated the dams. It was necessary.", body)


def test_llm_failure_falls_back(client, monkeypatch):
    async def broken(system, body):
        return None

    monkeypatch.setattr(type(settings), "llm_configured", property(lambda self: True))
    monkeypatch.setattr(orion, "_call_anthropic", broken)
    assert client.post("/api/ai/chat", json=_chat()).json()["note"] == "llm-failed"


def test_rate_limit(client, fake_llm):
    notes = [client.post("/api/ai/chat", json=_chat()).json()["note"] for _ in range(4)]
    assert notes[:3] == [None, None, None]
    assert notes[3] == "rate-limited"


def test_hindi_prompt(fake_llm, client):
    client.post("/api/ai/chat", json={**_chat(), "language": "hi"})
    assert "Hindi" in fake_llm["system"]


def test_without_a_database_the_game_is_told_to_save_locally(client, monkeypatch):
    # 503 is what the frontend treats as "no server", so it falls back to the player's device.
    from app.core.config import settings

    monkeypatch.setattr(settings, "database_url", None)
    monkeypatch.setattr(settings, "has_storage", False)
    assert client.get("/api/health").status_code == 503
    assert client.post("/api/auth/guest").status_code == 503


def test_an_unreachable_database_answers_503_without_details(client, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "database_url", "postgresql://someone:hidden@127.0.0.1:1/none")
    r = client.get("/api/health")
    assert r.status_code == 503
    assert "hidden" not in r.text and "someone" not in r.text


def test_names_are_unique_whatever_the_case(client, user):
    _, body = user
    again = {**body, "username": body["username"].upper(), "email": "other@example.test"}
    assert client.post("/api/auth/register", json=again).status_code == 409
    r = client.post("/api/auth/login", json={"identifier": body["email"].upper(), "password": body["password"], "remember": True})
    assert r.status_code == 200


def test_best_score_is_kept(client, user):
    headers, _ = user
    for score in (500, 900, 700):
        r = client.post("/api/progress/complete", json={"scenario": "flood", "score": score}, headers=headers)
    assert [c["best_score"] for c in r.json()["completions"]] == [900]
