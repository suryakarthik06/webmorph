from __future__ import annotations

import time
from typing import Any, Dict, Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.feedback.tracker import FeedbackAdaptationEngine
from app.intent.langgraph_pipeline import MorphGraphState, StageCallback, WebMorphLangGraphPipeline
from app.models.user import User, UserPreference
from app.models.workspace import (
    IntentRequest,
    TransformationHistory,
    Workspace,
    WorkspaceConfiguration,
)
from app.schemas.feedback import InteractionCreate
from app.schemas.workspace import MorphRequest, WorkspaceConfigSchema, WorkspaceRead


class WebMorphOrchestrator:
    """Coordinates Engines 1–6 via LangGraph and persists full workspace & history state."""

    def __init__(self) -> None:
        self.pipeline = WebMorphLangGraphPipeline()
        self.feedback_engine = FeedbackAdaptationEngine()

    async def morph_workspace(
        self,
        db: Session,
        user: User,
        request: MorphRequest,
        on_stage: Optional[StageCallback] = None,
        dataset_override: Optional[Dict[str, Any]] = None,
    ) -> WorkspaceRead:
        overall_start = time.perf_counter()

        prefs: Optional[UserPreference] = (
            db.query(UserPreference).filter(UserPreference.user_id == user.id).first()
        )
        recent_interactions = self.feedback_engine.get_recent_interactions(db, user.id, limit=20)

        # Find previous active workspace for diffing and undo lineage
        previous_ws: Optional[Workspace] = None
        if request.from_workspace_id:
            previous_ws = (
                db.query(Workspace)
                .filter(Workspace.id == request.from_workspace_id, Workspace.user_id == user.id)
                .first()
            )
        if previous_ws is None:
            previous_ws = (
                db.query(Workspace)
                .filter(Workspace.user_id == user.id, Workspace.is_active.is_(True))
                .order_by(Workspace.updated_at.desc())
                .first()
            )

        previous_config: Optional[WorkspaceConfigSchema] = None
        if previous_ws and previous_ws.configuration:
            previous_config = WorkspaceConfigSchema.model_validate(previous_ws.configuration.config_json)

        # Peek intent category weights after intent extraction? Even better: pass all category weights
        # Wait: inside pipeline node 4 we want exact category weights; let's load all category weights or fetch per category!
        # Let's pre-load a combined map per category via helper or query before pipeline?
        # Since pipeline is deterministic/async and fast, let's pass a lazy lookup or pre-query all categories for user!
        all_weights = _load_all_category_weights(self.feedback_engine, db, user.id)

        # Pre-run lightweight category match? Better: run pipeline stage 1 -> load weights for exact category!
        # Wait: we can pass all_weights? No, `prioritize` expects `Dict[str, float]` for the resolved category.
        # Let's run intent first OR let's pass a category-indexed lookup via `feedback_weights` inside a small wrapper:
        # Actually, let's check: if we pass `all_weights`? Let's keep `MorphGraphState` clean by resolving category weights right in pipeline or pre-loading.
        # Wait: `WebMorphLangGraphPipeline` takes `feedback_weights: Dict[str, float]`. Let's pass `feedback_weights_by_category` or query after stage 1?
        # Even simpler: let's look up intent first? No, LangGraph node 1 runs intent! So let's attach a tiny `feedback_weights_by_category` or merge all weights into `feedback_weights`? Wait — different categories shouldn't bleed feedback across categories unless intended!
        # Let's make `feedback_weights` support category lookup or update `MorphGraphState`! Let's check: we can pass `feedback_weights` as the current active category weights if we know it, OR pass `feedback_weights_by_category` into `MorphGraphState`! Let's add `feedback_weights_by_category` support cleanly right now or update `langgraph_pipeline.py` in a moment.
        # Actually, let's pass `all_weights` merged? No, let's keep per-category isolation exact! Let's update `langgraph_pipeline.py` to accept `feedback_weights_by_category: Dict[str, Dict[str, float]]` and select `feedback_weights_by_category.get(intent_category, {})` in `node_prioritize_information`! That's super clean and keeps the LangGraph 6-node flow 100% pure!

        state: MorphGraphState = {
            "objective": request.objective,
            "device_context": request.device_context,
            "preferences": prefs,
            "recent_interactions": recent_interactions,
            "feedback_weights": {},
            "feedback_weights_by_category": all_weights,
            "override_layout": request.override_layout,
            "pinned_ids": [],
            "hidden_ids": [],
            "custom_order": [],
            "previous_config": previous_config,
            "dataset_override": dataset_override,
        }
        result_state = await self.pipeline.execute(state, on_stage=on_stage)
        final_config: WorkspaceConfigSchema = result_state["final_config"]
        intent_res = result_state["intent_result"]

        total_ms = round((time.perf_counter() - overall_start) * 1000.0, 2)
        final_config.stage_timings_ms["total_backend_ms"] = total_ms

        # Persist IntentRequest
        intent_row = IntentRequest(
            user_id=user.id,
            raw_prompt=intent_res.raw_prompt,
            intent_category=intent_res.intent_category,
            extracted_entities=intent_res.entities.model_dump(),
            time_range=intent_res.time_range,
            constraints=intent_res.constraints,
            priority=intent_res.priority,
            confidence=intent_res.confidence,
            ai_mode=intent_res.ai_mode,
            provider_name=intent_res.provider_name,
            processing_latency_ms=intent_res.latency_ms,
            context_snapshot=result_state["context_result"].model_dump(),
        )
        db.add(intent_row)
        db.flush()

        # Deactivate prior active workspaces for this user
        db.query(Workspace).filter(
            Workspace.user_id == user.id,
            Workspace.is_active.is_(True),
        ).update({"is_active": False})

        new_ws = Workspace(
            user_id=user.id,
            intent_request_id=intent_row.id,
            title=final_config.workspace_title,
            objective=final_config.objective,
            intent_category=final_config.intent_category,
            layout_mode=final_config.layout_mode,
            is_active=True,
            is_restored=False,
            parent_workspace_id=previous_ws.id if previous_ws else None,
        )
        db.add(new_ws)
        db.flush()

        ws_config_row = WorkspaceConfiguration(
            workspace_id=new_ws.id,
            version=1,
            config_json=final_config.model_dump(mode="json"),
            pinned_component_ids=[c.id for c in final_config.components if c.pinned],
            hidden_component_ids=[c.id for c in final_config.components if c.hidden],
            custom_order=[c.id for c in final_config.components],
            generation_latency_ms=total_ms,
        )
        db.add(ws_config_row)

        transformation = TransformationHistory(
            user_id=user.id,
            from_workspace_id=previous_ws.id if previous_ws else None,
            to_workspace_id=new_ws.id,
            intent_summary=final_config.workspace_title[:255],
            from_category=previous_ws.intent_category if previous_ws else None,
            to_category=final_config.intent_category,
            changes_summary=final_config.explanation.model_dump(mode="json"),
            total_latency_ms=total_ms,
        )
        db.add(transformation)
        db.commit()
        db.refresh(new_ws)
        db.refresh(ws_config_row)

        self.feedback_engine.record_interaction(
            db,
            user.id,
            InteractionCreate(
                workspace_id=new_ws.id,
                event_type="intent_submit",
                target_id=str(new_ws.id),
                intent_category=final_config.intent_category,
                payload={"objective": request.objective, "ai_mode": final_config.ai_mode},
            ),
        )

        return WorkspaceRead(
            id=new_ws.id,
            user_id=new_ws.user_id,
            title=new_ws.title,
            objective=new_ws.objective,
            intent_category=new_ws.intent_category,  # type: ignore[arg-type]
            layout_mode=new_ws.layout_mode,  # type: ignore[arg-type]
            is_active=new_ws.is_active,
            is_restored=new_ws.is_restored,
            parent_workspace_id=new_ws.parent_workspace_id,
            created_at=new_ws.created_at,
            updated_at=new_ws.updated_at,
            version=ws_config_row.version,
            generation_latency_ms=ws_config_row.generation_latency_ms,
            config=final_config,
        )


def _load_all_category_weights(
    fb_engine: FeedbackAdaptationEngine,
    db: Session,
    user_id: UUID,
) -> dict[str, dict[str, float]]:
    categories = (
        "financial_investigation",
        "sales_analysis",
        "project_management",
        "incident_monitoring",
        "executive_overview",
    )
    return {cat: fb_engine.get_user_component_weights(db, user_id, cat) for cat in categories}
