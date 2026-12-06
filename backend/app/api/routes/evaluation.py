from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.models.workspace import TransformationHistory
from app.schemas.feedback import (
    BenchmarkRunResponse,
    EvaluationMetricsResponse,
    TransformTimingReport,
)
from app.services.evaluation_service import EvaluationService

router = APIRouter(prefix="/evaluation", tags=["Performance & Evaluation"])


@router.get("/metrics", response_model=EvaluationMetricsResponse)
def get_evaluation_metrics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return EvaluationService().get_metrics(db, current_user.id)


@router.post("/benchmark", response_model=BenchmarkRunResponse)
async def run_intent_benchmark(current_user: User = Depends(get_current_user)):
    return await EvaluationService().run_benchmark()


@router.post("/transform-timing")
def record_ui_transform_timing(
    payload: TransformTimingReport,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(TransformationHistory)
        .filter(
            TransformationHistory.id == payload.transformation_id,
            TransformationHistory.user_id == current_user.id,
        )
        .first()
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transformation record not found.")
    row.ui_transform_ms = payload.ui_transform_ms
    db.commit()
    return {"status": "recorded", "ui_transform_ms": payload.ui_transform_ms}
