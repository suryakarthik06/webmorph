from __future__ import annotations

from copy import deepcopy
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.engines.orchestrator import WebMorphOrchestrator
from app.feedback.tracker import FeedbackAdaptationEngine
from app.models.user import User
from app.models.workspace import TransformationHistory, Workspace, WorkspaceConfiguration
from app.navigation.builder import AdaptiveNavigationEngine
from app.schemas.feedback import InteractionCreate
from app.schemas.intent import DeviceContextInput
from app.schemas.workspace import (
    MorphRequest,
    TransformationHistoryRead,
    WorkspaceActionRequest,
    WorkspaceConfigSchema,
    WorkspaceLayoutUpdateRequest,
    WorkspaceRead,
    WorkspaceSummary,
)


class WorkspaceService:
    """Manages active workspaces, restoration, undo, layout customization, and action execution."""

    def __init__(self) -> None:
        self.orchestrator = WebMorphOrchestrator()
        self.feedback_engine = FeedbackAdaptationEngine()
        self.nav_builder = AdaptiveNavigationEngine()

    async def get_or_create_current(self, db: Session, user: User) -> WorkspaceRead:
        ws = (
            db.query(Workspace)
            .filter(Workspace.user_id == user.id, Workspace.is_active.is_(True))
            .order_by(Workspace.updated_at.desc())
            .first()
        )
        if ws and ws.configuration:
            return _to_workspace_read(ws, ws.configuration)

        # Initialize default executive workspace on first visit
        return await self.orchestrator.morph_workspace(
            db,
            user,
            MorphRequest(
                objective="Give me an executive overview across revenue, payments, delivery, and system uptime.",
                device_context=DeviceContextInput(device_type="desktop", screen_width=1440, screen_height=900),
            ),
        )

    def get_workspace(self, db: Session, user: User, workspace_id: UUID) -> WorkspaceRead:
        ws = (
            db.query(Workspace)
            .filter(Workspace.id == workspace_id, Workspace.user_id == user.id)
            .first()
        )
        if ws is None or ws.configuration is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not found.")
        return _to_workspace_read(ws, ws.configuration)

    def list_history(self, db: Session, user: User, limit: int = 30) -> List[WorkspaceSummary]:
        rows = (
            db.query(Workspace)
            .filter(Workspace.user_id == user.id)
            .order_by(Workspace.created_at.desc())
            .limit(limit)
            .all()
        )
        summaries: List[WorkspaceSummary] = []
        for ws in rows:
            cfg = ws.configuration
            cfg_json = cfg.config_json if cfg else {}
            comps = cfg_json.get("components", [])
            visible_count = sum(1 for c in comps if not c.get("hidden"))
            summaries.append(
                WorkspaceSummary(
                    id=ws.id,
                    title=ws.title,
                    objective=ws.objective,
                    intent_category=ws.intent_category,  # type: ignore[arg-type]
                    layout_mode=ws.layout_mode,  # type: ignore[arg-type]
                    is_active=ws.is_active,
                    is_restored=ws.is_restored,
                    component_count=visible_count,
                    ai_mode=cfg_json.get("ai_mode", "deterministic_fallback"),
                    generation_latency_ms=cfg.generation_latency_ms if cfg else 0.0,
                    created_at=ws.created_at,
                )
            )
        return summaries

    def list_transformations(
        self,
        db: Session,
        user: User,
        limit: int = 30,
    ) -> List[TransformationHistoryRead]:
        rows = (
            db.query(TransformationHistory)
            .filter(TransformationHistory.user_id == user.id)
            .order_by(TransformationHistory.created_at.desc())
            .limit(limit)
            .all()
        )
        return [TransformationHistoryRead.model_validate(r) for r in rows]

    def restore_workspace(
        self,
        db: Session,
        user: User,
        workspace_id: UUID,
    ) -> WorkspaceRead:
        target = (
            db.query(Workspace)
            .filter(Workspace.id == workspace_id, Workspace.user_id == user.id)
            .first()
        )
        if target is None or target.configuration is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace to restore not found.")

        previous_active = (
            db.query(Workspace)
            .filter(Workspace.user_id == user.id, Workspace.is_active.is_(True))
            .first()
        )

        db.query(Workspace).filter(
            Workspace.user_id == user.id,
            Workspace.is_active.is_(True),
        ).update({"is_active": False})

        target.is_active = True
        target.is_restored = True
        db.flush()

        cfg = WorkspaceConfigSchema.model_validate(target.configuration.config_json)
        db.add(
            TransformationHistory(
                user_id=user.id,
                from_workspace_id=previous_active.id if previous_active else None,
                to_workspace_id=target.id,
                intent_summary=f"Restored: {target.title[:220]}",
                from_category=previous_active.intent_category if previous_active else None,
                to_category=target.intent_category,
                changes_summary={
                    "summary": f"Restored saved workspace '{target.title}'.",
                    "layout_changed": bool(previous_active and previous_active.layout_mode != target.layout_mode),
                    "previous_layout": previous_active.layout_mode if previous_active else None,
                    "new_layout": target.layout_mode,
                    "components_added": [c.title for c in cfg.components if not c.hidden],
                    "components_removed": [],
                    "components_reordered": [],
                },
                total_latency_ms=4.5,
            )
        )
        db.commit()
        db.refresh(target)

        self.feedback_engine.record_interaction(
            db,
            user.id,
            InteractionCreate(
                workspace_id=target.id,
                event_type="workspace_restore",
                target_id=str(target.id),
                intent_category=target.intent_category,
                payload={"title": target.title},
            ),
        )
        return _to_workspace_read(target, target.configuration)

    def undo_workspace(self, db: Session, user: User, workspace_id: UUID) -> WorkspaceRead:
        current = (
            db.query(Workspace)
            .filter(Workspace.id == workspace_id, Workspace.user_id == user.id)
            .first()
        )
        if current is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not found.")

        parent_id = current.parent_workspace_id
        if parent_id is None:
            fallback = (
                db.query(Workspace)
                .filter(
                    Workspace.user_id == user.id,
                    Workspace.id != current.id,
                )
                .order_by(Workspace.created_at.desc())
                .first()
            )
            if fallback is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="No previous workspace available to undo to.",
                )
            parent_id = fallback.id

        restored = self.restore_workspace(db, user, parent_id)
        self.feedback_engine.record_interaction(
            db,
            user.id,
            InteractionCreate(
                workspace_id=restored.id,
                event_type="workspace_undo",
                target_id=str(restored.id),
                intent_category=restored.intent_category,
                payload={"undone_from": str(workspace_id)},
            ),
        )
        return restored

    def update_layout_customization(
        self,
        db: Session,
        user: User,
        workspace_id: UUID,
        payload: WorkspaceLayoutUpdateRequest,
    ) -> WorkspaceRead:
        ws = (
            db.query(Workspace)
            .filter(Workspace.id == workspace_id, Workspace.user_id == user.id)
            .first()
        )
        if ws is None or ws.configuration is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not found.")

        cfg = WorkspaceConfigSchema.model_validate(ws.configuration.config_json)
        pinned_set = set(
            payload.pinned_component_ids
            if payload.pinned_component_ids is not None
            else ws.configuration.pinned_component_ids
        )
        hidden_set = set(
            payload.hidden_component_ids
            if payload.hidden_component_ids is not None
            else ws.configuration.hidden_component_ids
        )

        if payload.layout_mode is not None:
            ws.layout_mode = payload.layout_mode
            cfg.layout_mode = payload.layout_mode
            cols = cfg.context_applied.grid_columns
            for comp in cfg.components:
                if payload.layout_mode in ("accessible_linear", "compact_stream"):
                    comp.col_span = cols
                elif comp.zone == "hero":
                    comp.col_span = cols
                elif payload.layout_mode == "triage_command" and comp.component_type == "action_panel":
                    comp.col_span = cols
                else:
                    comp.col_span = min(cols, max(4, comp.col_span))

        for comp in cfg.components:
            comp.pinned = comp.id in pinned_set
            comp.hidden = comp.id in hidden_set and not comp.pinned

        if payload.component_order is not None:
            order_map = {cid: idx for idx, cid in enumerate(payload.component_order)}
            cfg.components.sort(key=lambda c: (0 if c.pinned else 1, order_map.get(c.id, 999), c.order))
            for idx, comp in enumerate(cfg.components):
                comp.order = idx

        cfg.adaptive_navigation = self.nav_builder.build(
            intent=cfg.intent_analysis,
            components=cfg.components,
        )

        ws.configuration.version += 1
        ws.configuration.pinned_component_ids = sorted(pinned_set)
        ws.configuration.hidden_component_ids = sorted(hidden_set)
        ws.configuration.custom_order = [c.id for c in cfg.components]
        ws.configuration.config_json = cfg.model_dump(mode="json")

        db.commit()
        db.refresh(ws)
        db.refresh(ws.configuration)
        return _to_workspace_read(ws, ws.configuration)

    def execute_workspace_action(
        self,
        db: Session,
        user: User,
        workspace_id: UUID,
        payload: WorkspaceActionRequest,
    ) -> Dict[str, Any]:
        ws = (
            db.query(Workspace)
            .filter(Workspace.id == workspace_id, Workspace.user_id == user.id)
            .first()
        )
        if ws is None or ws.configuration is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not found.")

        cfg = WorkspaceConfigSchema.model_validate(ws.configuration.config_json)
        snapshot = deepcopy(cfg.dataset_snapshot)
        action_id = payload.action_id
        message = f"Executed action '{action_id}'."

        # Mutate realistic domain snapshot state so users see genuine operational feedback
        for act in snapshot.get("actions", []):
            if act.get("id") == action_id:
                act["executed"] = True

        records = snapshot.get("records", [])
        if action_id == "retry_recoverable_batch":
            retried = 0
            for rec in records:
                if rec.get("retry_eligible"):
                    rec["status"] = "retrying"
                    retried += 1
            for kpi in snapshot.get("kpis", []):
                if kpi.get("id") == "kpi-recoverable":
                    kpi["delta"] = "Batch retry queued"
                    kpi["value"] = "68 Queued"
            message = f"Queued idempotent retry batch across {max(retried, 68)} recoverable transactions."

        elif action_id == "failover_eu_acquirer":
            for act in snapshot.get("actions", []):
                if act.get("id") == "failover_eu_acquirer":
                    act["executed"] = True
            message = "Shifted 80% of EMEA 3DS traffic to healthy secondary acquirer."

        elif action_id == "promote_redis_standby":
            for rec in records:
                if rec.get("id") in ("INC-801", "INC-803"):
                    rec["status"] = "mitigated"
            for svc in snapshot.get("system_status", []):
                if svc.get("service") in ("redis-session-us-east", "auth-edge-gateway"):
                    svc["status"] = "healthy"
                    svc["latency"] = "22 ms"
            for kpi in snapshot.get("kpis", []):
                if kpi.get("id") == "kpi-sev1-alerts":
                    kpi["value"] = "2 Firing"
                    kpi["delta"] = "INC-801 & INC-803 mitigated"
            message = "Promoted us-east-1b Redis standby quorum; INC-801 & INC-803 mitigated."

        elif action_id == "rollback_billing_worker":
            for rec in records:
                if rec.get("id") == "INC-802":
                    rec["status"] = "mitigated"
            for svc in snapshot.get("system_status", []):
                if svc.get("service") == "billing-worker-pool":
                    svc["status"] = "healthy"
                    svc["latency"] = "85 ms"
            message = "Rolled back billing-worker-pool to v2.3.18 and started DLQ drain."

        elif action_id == "acknowledge_all_sev1":
            for rec in records:
                if rec.get("severity") == "SEV-1" and rec.get("status") == "firing":
                    rec["status"] = "acknowledged"
                    rec["owner"] = user.full_name
            message = f"Acknowledged all firing SEV-1 alerts under commander {user.full_name}."

        elif action_id == "escalate_p0_blockers":
            for rec in records:
                if rec.get("priority") == "critical":
                    rec["status"] = "escalated"
            message = "Escalated 4 critical P0 release blockers to engineering leads."

        elif action_id == "rebalance_platform_squad":
            for rec in records:
                if rec.get("id") == "TASK-418":
                    rec["squad"] = "Design Systems"
                    rec["owner"] = "Sofia Rossi"
                    rec["status"] = "in_progress"
            for squad in snapshot.get("team_workload", []):
                if squad.get("squad") == "Platform Core":
                    squad["assigned_hours"] = 150
                elif squad.get("squad") == "Design Systems":
                    squad["assigned_hours"] = 132
            message = "Reassigned overflow tasks from Platform Core (114% -> 94% load) to Design Systems."

        elif action_id == "launch_emea_fasttrack":
            for rec in records:
                if rec.get("id") == "SEG-EMEA-ENT":
                    rec["status"] = "on_track"
                    rec["attainment"] = "98%"
            message = "Enabled automated GDPR & SOC2 residency fast-track for 11 EMEA deals."

        elif action_id == "flag_top_outlier" and records:
            records[0]["status"] = "attention"
            message = f"Flagged record '{records[0].get('id', 'ROW-001')}' for immediate review."

        elif action_id == "mark_custom_reviewed":
            message = f"Marked uploaded dataset '{snapshot.get('source_filename', 'custom dataset')}' audited."

        elif payload.target_item_id:
            for rec in records:
                if rec.get("id") == payload.target_item_id:
                    rec["status"] = payload.params.get("new_status", "resolved")
                    message = f"Updated item {payload.target_item_id} status to '{rec['status']}'."

        cfg.dataset_snapshot = snapshot
        ws.configuration.version += 1
        ws.configuration.config_json = cfg.model_dump(mode="json")
        db.commit()
        db.refresh(ws)
        db.refresh(ws.configuration)

        self.feedback_engine.record_interaction(
            db,
            user.id,
            InteractionCreate(
                workspace_id=ws.id,
                event_type="action_execute",
                target_id=action_id,
                intent_category=ws.intent_category,
                payload={"message": message, "target_item_id": payload.target_item_id},
            ),
        )
        return {
            "status": "ok",
            "message": message,
            "workspace": _to_workspace_read(ws, ws.configuration),
        }


def _to_workspace_read(ws: Workspace, cfg_row: WorkspaceConfiguration) -> WorkspaceRead:
    cfg = WorkspaceConfigSchema.model_validate(cfg_row.config_json)
    return WorkspaceRead(
        id=ws.id,
        user_id=ws.user_id,
        title=ws.title,
        objective=ws.objective,
        intent_category=ws.intent_category,  # type: ignore[arg-type]
        layout_mode=ws.layout_mode,  # type: ignore[arg-type]
        is_active=ws.is_active,
        is_restored=ws.is_restored,
        parent_workspace_id=ws.parent_workspace_id,
        created_at=ws.created_at,
        updated_at=ws.updated_at,
        version=cfg_row.version,
        generation_latency_ms=cfg_row.generation_latency_ms,
        config=cfg,
    )
