from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.feedback.tracker import FeedbackAdaptationEngine
from app.models.user import User, UserPreference
from app.schemas.feedback import InteractionCreate
from app.schemas.preferences import UserPreferenceRead, UserPreferenceUpdate

router = APIRouter(prefix="/preferences", tags=["Preferences"])


@router.get("", response_model=UserPreferenceRead)
def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = db.query(UserPreference).filter(UserPreference.user_id == current_user.id).first()
    if prefs is None:
        prefs = UserPreference(user_id=current_user.id)
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return UserPreferenceRead.model_validate(prefs)


@router.put("", response_model=UserPreferenceRead)
def update_preferences(
    payload: UserPreferenceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = db.query(UserPreference).filter(UserPreference.user_id == current_user.id).first()
    if prefs is None:
        prefs = UserPreference(user_id=current_user.id)
        db.add(prefs)
        db.flush()

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(prefs, field, value)

    db.commit()
    db.refresh(prefs)

    FeedbackAdaptationEngine().record_interaction(
        db,
        current_user.id,
        InteractionCreate(
            event_type="settings_update",
            payload=update_data,
        ),
    )
    return UserPreferenceRead.model_validate(prefs)
