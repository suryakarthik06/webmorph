from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.api.deps import bearer_scheme, get_current_user
from app.core.rate_limit import enforce_rate_limit
from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import (
    AuthTokenResponse,
    LogoutResponse,
    UserLoginRequest,
    UserProfileResponse,
    UserRegisterRequest,
)
from app.services.auth_service import authenticate_user, register_user, revoke_session_token

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(enforce_rate_limit)],
)
def register(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    return register_user(db, payload)


@router.post(
    "/login",
    response_model=AuthTokenResponse,
    dependencies=[Depends(enforce_rate_limit)],
)
def login(payload: UserLoginRequest, db: Session = Depends(get_db)):
    return authenticate_user(db, payload)


@router.post("/logout", response_model=LogoutResponse)
def logout(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    revoked_at = None
    if credentials and credentials.credentials:
        revoked_at = revoke_session_token(db, credentials.credentials, current_user)
    return LogoutResponse(revoked_at=revoked_at)


@router.get("/me", response_model=UserProfileResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return UserProfileResponse.model_validate(current_user)
