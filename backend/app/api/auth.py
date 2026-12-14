"""Authentication: register, login, guest, logout, me."""
from __future__ import annotations

import secrets
import sqlite3
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.api.deps import current_user
from app.core.config import settings
from app.core.security import hash_password, new_token, token_digest, verify_password
from app.database.db import db_dependency
from app.schemas.models import AuthOut, LoginIn, RegisterIn, UserOut

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _issue(conn: sqlite3.Connection, user: sqlite3.Row, days: int) -> AuthOut:
    token = new_token()
    expires = datetime.now(timezone.utc) + timedelta(days=days)
    conn.execute(
        "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
        (token_digest(token), user["id"], expires.isoformat()),
    )
    return AuthOut(token=token, user=_user_out(user))


def _user_out(row: sqlite3.Row) -> UserOut:
    return UserOut(id=row["id"], username=row["username"], email=row["email"], is_guest=bool(row["is_guest"]))


@router.post("/register", response_model=AuthOut, status_code=201)
def register(body: RegisterIn, conn: sqlite3.Connection = Depends(db_dependency)) -> AuthOut:
    exists = conn.execute(
        "SELECT 1 FROM users WHERE username = ? OR email = ?", (body.username, body.email)
    ).fetchone()
    if exists:
        raise HTTPException(status.HTTP_409_CONFLICT, "Username or email already registered")
    cur = conn.execute(
        "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)",
        (body.username, body.email, hash_password(body.password)),
    )
    user = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
    return _issue(conn, user, settings.session_days)


@router.post("/login", response_model=AuthOut)
def login(body: LoginIn, conn: sqlite3.Connection = Depends(db_dependency)) -> AuthOut:
    user = conn.execute(
        "SELECT * FROM users WHERE (username = ? OR email = ?) AND is_guest = 0",
        (body.identifier.strip(), body.identifier.strip()),
    ).fetchone()
    if user is None or not verify_password(body.password, user["password_hash"] or ""):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid username or password")
    return _issue(conn, user, settings.session_days if body.remember else 1)


@router.post("/guest", response_model=AuthOut, status_code=201)
def guest(conn: sqlite3.Connection = Depends(db_dependency)) -> AuthOut:
    name = f"guest-{secrets.token_hex(3)}"
    cur = conn.execute("INSERT INTO users (username, is_guest) VALUES (?, 1)", (name,))
    user = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
    return _issue(conn, user, 7)


@router.post("/logout", status_code=204)
def logout(
    authorization: str | None = Header(default=None),
    conn: sqlite3.Connection = Depends(db_dependency),
) -> None:
    if authorization and authorization.lower().startswith("bearer "):
        conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_digest(authorization[7:].strip()),))


@router.get("/me", response_model=UserOut)
def me(user: sqlite3.Row = Depends(current_user)) -> UserOut:
    return _user_out(user)
