from __future__ import annotations

from typing import Dict, List, Optional
from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.feedback import ComponentFeedback, InteractionHistory
from app.schemas.feedback import ComponentFeedbackCreate, ComponentWeightItem, InteractionCreate


FEEDBACK_WEIGHT_DELTAS: Dict[str, float] = {
    "pin": 8.0,
    "upvote": 5.0,
    "reorder": 3.0,
    "unhide": 10.0,
    "unpin": -4.0,
    "hide": -14.0,
    "reject": -18.0,
    "layout_change": 2.0,
}


class FeedbackAdaptationEngine:
    """Engine 6: Persists explicit feedback & computes deterministic priority weight multipliers."""

    def record_feedback(
        self,
        db: Session,
        user_id: UUID,
        payload: ComponentFeedbackCreate,
    ) -> ComponentFeedback:
        delta = FEEDBACK_WEIGHT_DELTAS.get(payload.feedback_type, 0.0)
        entry = ComponentFeedback(
            user_id=user_id,
            workspace_id=payload.workspace_id,
            intent_category=payload.intent_category,
            component_id=payload.component_id,
            component_type=payload.component_type,
            feedback_type=payload.feedback_type,
            weight_delta=delta,
            reason=payload.reason,
            meta=payload.meta,
        )
        db.add(entry)
        db.commit()
        db.refresh(entry)
        return entry

    def record_interaction(
        self,
        db: Session,
        user_id: UUID,
        payload: InteractionCreate,
    ) -> InteractionHistory:
        entry = InteractionHistory(
            user_id=user_id,
            workspace_id=payload.workspace_id,
            event_type=payload.event_type,
            target_id=payload.target_id,
            intent_category=payload.intent_category,
            payload=payload.payload,
        )
        db.add(entry)
        db.commit()
        db.refresh(entry)
        return entry

    def get_user_component_weights(
        self,
        db: Session,
        user_id: UUID,
        intent_category: str,
    ) -> Dict[str, float]:
        """Compute bounded net weight deltas per component_type for the given user & intent."""
        rows = (
            db.query(
                ComponentFeedback.component_type,
                func.sum(ComponentFeedback.weight_delta).label("net_delta"),
            )
            .filter(
                ComponentFeedback.user_id == user_id,
                ComponentFeedback.intent_category == intent_category,
            )
            .group_by(ComponentFeedback.component_type)
            .all()
        )
        weights: Dict[str, float] = {}
        for comp_type, net_delta in rows:
            clamped = max(-25.0, min(30.0, float(net_delta or 0.0)))
            weights[str(comp_type)] = round(clamped, 2)
        return weights

    def list_weight_summaries(self, db: Session, user_id: UUID) -> List[ComponentWeightItem]:
        rows = (
            db.query(
                ComponentFeedback.intent_category,
                ComponentFeedback.component_type,
                func.sum(ComponentFeedback.weight_delta).label("net_delta"),
                func.count(ComponentFeedback.id).label("cnt"),
            )
            .filter(ComponentFeedback.user_id == user_id)
            .group_by(ComponentFeedback.intent_category, ComponentFeedback.component_type)
            .order_by(func.count(ComponentFeedback.id).desc())
            .all()
        )
        return [
            ComponentWeightItem(
                intent_category=row.intent_category,
                component_type=row.component_type,
                net_weight_delta=round(max(-25.0, min(30.0, float(row.net_delta or 0.0))), 2),
                feedback_count=int(row.cnt),
            )
            for row in rows
        ]

    def get_recent_interactions(
        self,
        db: Session,
        user_id: UUID,
        limit: int = 20,
    ) -> List[InteractionHistory]:
        return (
            db.query(InteractionHistory)
            .filter(InteractionHistory.user_id == user_id)
            .order_by(InteractionHistory.created_at.desc())
            .limit(limit)
            .all()
        )
