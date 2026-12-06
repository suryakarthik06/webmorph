from __future__ import annotations

from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from app.core.logging import logger
from app.core.security import hash_password
from app.database.base import Base
from app.database.session import engine
from app.models.user import User, UserPreference
import app.models  # noqa: F401


def _ensure_sqlite_columns() -> None:
    """Safely add newly introduced columns on existing local dev SQLite databases."""
    try:
        inspector = inspect(engine)
        if "user_preferences" in inspector.get_table_names():
            cols = {col["name"] for col in inspector.get_columns("user_preferences")}
            if "preferred_gemini_model" not in cols:
                with engine.begin() as conn:
                    conn.execute(
                        text(
                            "ALTER TABLE user_preferences ADD COLUMN "
                            "preferred_gemini_model VARCHAR(80) NOT NULL DEFAULT 'gemini-4-hydrogen'"
                        )
                    )
    except Exception as exc:
        logger.warning("Skipped non-critical column check: %s", exc)


def ensure_tables_and_seed(db: Session) -> None:
    """Create tables if needed (safe in dev/tests) and seed demo user if absent."""
    Base.metadata.create_all(bind=engine)
    _ensure_sqlite_columns()

    demo_email = "demo@webmorph.ai"
    existing = db.query(User).filter(User.email == demo_email).first()
    if existing is None:
        demo_user = User(
            email=demo_email,
            full_name="Aarav Sharma",
            role="Principal Operations Architect",
            hashed_password=hash_password("WebMorph2026!"),
            is_active=True,
        )
        db.add(demo_user)
        db.flush()
        db.add(UserPreference(user_id=demo_user.id, theme="dark"))
        db.commit()
        logger.info("Seeded default demo account: %s", demo_email)
