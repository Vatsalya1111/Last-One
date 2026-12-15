"""Pydantic request/response models."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=24)
    email: str = Field(max_length=120)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("username")
    @classmethod
    def _username(cls, v: str) -> str:
        v = v.strip()
        if not all(c.isalnum() or c in "_-." for c in v):
            raise ValueError("Username may contain letters, digits, _ - . only")
        return v

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        v = v.strip()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Invalid email address")
        return v


class LoginIn(BaseModel):
    identifier: str = Field(min_length=1, max_length=120)  # username or email
    password: str = Field(min_length=1, max_length=128)
    remember: bool = True


class UserOut(BaseModel):
    id: int
    username: str
    email: str | None = None
    is_guest: bool = False


class AuthOut(BaseModel):
    token: str
    user: UserOut


class SaveIn(BaseModel):
    character: dict[str, Any] = {}
    settings: dict[str, Any] = {}
    state: dict[str, Any] = {}


class SaveOut(SaveIn):
    updated_at: str | None = None
    exists: bool = False


class DecisionIn(BaseModel):
    scenario: str = Field(max_length=40)
    decision_id: str = Field(max_length=60)
    option_id: str = Field(max_length=60)


class CompletionIn(BaseModel):
    scenario: str = Field(max_length=40)
    score: int = Field(ge=0, le=100000)


class ChatTurn(BaseModel):
    role: Literal["user", "orion"]
    content: str = Field(max_length=1200)


class AIContext(BaseModel):
    """Snapshot of the game the frontend sends with every message."""
    chapter: str = "prologue"
    scenario: str | None = None
    phase: str | None = None
    mission: str | None = None
    health: int = 100
    energy: int = 100
    hydration: int = 100
    inventory: list[str] = []
    recent_decisions: list[str] = []
    discoveries: list[str] = []
    suspicion: int = 0
    revealed: bool = False
    hazard_level: int = 0


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=500)
    language: Literal["en", "hi"] = "en"
    context: AIContext = AIContext()
    history: list[ChatTurn] = Field(default_factory=list, max_length=20)


class ChatOut(BaseModel):
    reply: str | None
    source: Literal["llm", "unavailable"]
    note: str | None = None


