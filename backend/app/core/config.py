"""Runtime configuration, read from environment variables (see backend/.env.example)."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")


def _postgres_url() -> str | None:
    """DATABASE_URL, or the name a hosting integration gave it (POSTGRES_URL, or either with a prefix)."""
    names = ["DATABASE_URL", "POSTGRES_URL", *sorted(k for k in os.environ if k.endswith(("_DATABASE_URL", "_POSTGRES_URL")))]
    return next((v for v in (os.getenv(n, "").strip() for n in names) if v.startswith(("postgres://", "postgresql://"))), None)


class Settings:
    database_url: str | None = _postgres_url()
    # Serverless hosts have no lasting disk, so a SQLite file there would lose every account.
    has_storage: bool = bool(database_url) or not os.getenv("VERCEL")
    database_path: str = os.getenv("DATABASE_PATH", str(BASE_DIR / "data" / "last_one.db"))
    cors_origins: list[str] = [
        o.strip()
        for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
        if o.strip()
    ]
    session_days: int = int(os.getenv("SESSION_DAYS", "30"))
    # AI provider: "anthropic" (default) or "none" to force scripted mode.
    ai_provider: str = os.getenv("AI_PROVIDER", "anthropic").lower()
    ai_model: str = os.getenv("AI_MODEL", "claude-opus-5-5")
    ai_max_requests_per_minute: int = int(os.getenv("AI_RATE_LIMIT_PER_MIN", "12"))

    @property
    def llm_configured(self) -> bool:
        if self.ai_provider == "none":
            return False
        return bool(os.getenv("ANTHROPIC_API_KEY") or os.getenv("ANTHROPIC_AUTH_TOKEN"))


settings = Settings()
