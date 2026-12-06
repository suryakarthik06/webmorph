from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import create_access_token, decode_access_token, hash_password, verify_password
from app.models.user import RevokedToken, User, UserPreference
from app.schemas.auth import AuthTokenResponse, UserLoginRequest, UserProfileResponse, UserRegisterRequest


def register_user(db: Session, payload: UserRegisterRequest) -> AuthTokenResponse:
    """Register a new user account, create default preferences, and issue a session token."""
    normalized_email = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=normalized_email,
        full_name=payload.full_name.strip(),
        role=payload.role.strip() or "Operations Lead",
        hashed_password=hash_password(payload.password),
        is_active=True,
    )
    db.add(user)
    db.flush()

    prefs = UserPreference(user_id=user.id)
    db.add(prefs)
    db.commit()
    db.refresh(user)

    token, _jti, expires_at = create_access_token(str(user.id))
    return AuthTokenResponse(
        access_token=token,
        expires_at=expires_at,
        user=UserProfileResponse.model_validate(user),
    )


def authenticate_user(db: Session, payload: UserLoginRequest) -> AuthTokenResponse:
    """Validate credentials and issue a signed JWT access token."""
    normalized_email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )

    if user.preferences is None:
        db.add(UserPreference(user_id=user.id))
        db.commit()
        db.refresh(user)

    token, _jti, expires_at = create_access_token(str(user.id))
    return AuthTokenResponse(
        access_token=token,
        expires_at=expires_at,
        user=UserProfileResponse.model_validate(user),
    )


def revoke_session_token(db: Session, raw_token: str, user: User) -> datetime:
    """Revoke the current JWT token on logout."""
    payload = decode_access_token(raw_token)
    now = datetime.now(timezone.utc)
    if payload and "jti" in payload:
        jti = str(payload["jti"])
        existing = db.query(RevokedToken).filter(RevokedToken.jti == jti).first()
        if existing is None:
            exp_ts: Optional[int] = payload.get("exp")
            expires_at = (
                datetime.fromtimestamp(exp_ts, tz=timezone.utc) if exp_ts else now
            )
            db.add(RevokedToken(jti=jti, user_id=user.id, expires_at=expires_at))
            db.commit()
    return now
