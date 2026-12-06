from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.feedback.tracker import FeedbackAdaptationEngine
from app.models.feedback import ComponentFeedback
from app.models.user import User
from app.schemas.feedback import (
    ComponentFeedbackCreate,
    ComponentFeedbackRead,
    ComponentWeightItem,
    InteractionCreate,
    InteractionRead,
)

router = APIRouter(prefix="/feedback", tags=["Feedback & Adaptation"])


@router.post("", response_model=ComponentFeedbackRead, status_code=status.HTTP_201_CREATED)
def submit_feedback(
    payload: ComponentFeedbackCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = FeedbackAdaptationEngine().record_feedback(db, current_user.id, payload)
    return ComponentFeedbackRead.model_validate(row)


@router.get("", response_model=List[ComponentFeedbackRead])
def list_feedback(
    limit: int = Query(default=40, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(ComponentFeedback)
        .filter(ComponentFeedback.user_id == current_user.id)
        .order_by(ComponentFeedback.created_at.desc())
        .limit(limit)
        .all()
    )
    return [ComponentFeedbackRead.model_validate(r) for r in rows]


@router.get("/weights", response_model=List[ComponentWeightItem])
def get_learned_component_weights(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return FeedbackAdaptationEngine().list_weight_summaries(db, current_user.id)


@router.post("/interactions", response_model=InteractionRead, status_code=status.HTTP_201_CREATED)
def log_interaction(
    payload: InteractionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = FeedbackAdaptationEngine().record_interaction(db, current_user.id, payload)
    return InteractionRead.model_validate(row)


@router.get("/interactions", response_model=List[InteractionRead])
def list_interactions(
    limit: int = Query(default=30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = FeedbackAdaptationEngine().get_recent_interactions(db, current_user.id, limit=limit)
    return [InteractionRead.model_validate(r) for r in rows]
