from __future__ import annotations

import asyncio
from typing import Any, Dict, List
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, WebSocket, WebSocketDisconnect
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, resolve_user_from_token
from app.core.logging import logger
from app.core.rate_limit import enforce_rate_limit
from app.database.session import SessionLocal, get_db
from app.datasets.custom_profiler import build_profiled_dataset, fetch_and_profile_url
from app.engines.orchestrator import WebMorphOrchestrator
from app.models.user import User
from app.schemas.intent import DeviceContextInput
from app.schemas.workspace import (
    FetchDatasetUrlRequest,
    MorphRequest,
    TransformationHistoryRead,
    WorkspaceActionRequest,
    WorkspaceLayoutUpdateRequest,
    WorkspaceRead,
    WorkspaceSummary,
)
from app.services.workspace_service import WorkspaceService

router = APIRouter(prefix="/workspace", tags=["Adaptive Workspace"])

SCENARIO_PROMPTS = [
    {
        "id": "financial_investigation",
        "label": "Financial Analysis",
        "prompt": "Investigate today's failed transactions and identify the most common failure reasons.",
        "description": "Surfaces failure distribution, 3DS root-cause diagnostics, transaction ledger, timeline, and batch retry actions.",
        "urgency": "high",
    },
    {
        "id": "sales_analysis",
        "label": "Sales Analysis",
        "prompt": "Compare this quarter's sales across different regions.",
        "description": "Reconfigures into regional revenue comparisons, product mix, quarterly trends, interactive territory filters, and performance tables.",
        "urgency": "medium",
    },
    {
        "id": "project_management",
        "label": "Project Management",
        "prompt": "Show overdue tasks and prioritize what needs immediate attention.",
        "description": "Transforms into an overdue deliverables summary, P0-P3 priority matrix, squad workload chart, deadline timeline, and rebalance actions.",
        "urgency": "high",
    },
    {
        "id": "incident_monitoring",
        "label": "Urgent Incident Monitoring",
        "prompt": "Show critical system alerts that require immediate attention.",
        "description": "Activates high-urgency SEV-1 command layout with top emergency runbooks, severity breakdown, live alert stream, and service status.",
        "urgency": "critical",
    },
]


@router.get("/scenarios")
def list_demo_scenarios():
    return {"scenarios": SCENARIO_PROMPTS}


@router.get("/current", response_model=WorkspaceRead)
async def get_current_workspace(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await WorkspaceService().get_or_create_current(db, current_user)


@router.post(
    "/morph",
    response_model=WorkspaceRead,
    dependencies=[Depends(enforce_rate_limit)],
)
async def morph_workspace(
    payload: MorphRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await WebMorphOrchestrator().morph_workspace(db, current_user, payload)


@router.post(
    "/upload-dataset",
    response_model=WorkspaceRead,
    dependencies=[Depends(enforce_rate_limit)],
)
async def upload_custom_dataset(
    file: UploadFile = File(...),
    objective: str = Form(default="Analyze uploaded dataset KPIs, top segments, and records."),
    device_type: str = Form(default="desktop"),
    screen_width: int = Form(default=1440),
    screen_height: int = Form(default=900),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    raw_bytes = await file.read()
    profiled = build_profiled_dataset(file.filename or "dataset.csv", raw_bytes)
    safe_device = device_type if device_type in ("desktop", "tablet", "mobile") else "desktop"
    morph_req = MorphRequest(
        objective=objective.strip() or f"Analyze uploaded dataset {file.filename}",
        device_context=DeviceContextInput(
            device_type=safe_device,  # type: ignore[arg-type]
            screen_width=max(320, min(screen_width, 4096)),
            screen_height=max(320, min(screen_height, 4096)),
        ),
    )
    return await WebMorphOrchestrator().morph_workspace(
        db,
        current_user,
        morph_req,
        dataset_override=profiled,
    )


@router.post(
    "/fetch-url",
    response_model=WorkspaceRead,
    dependencies=[Depends(enforce_rate_limit)],
)
async def fetch_external_dataset_url(
    payload: FetchDatasetUrlRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profiled = await fetch_and_profile_url(payload.url)
    morph_req = MorphRequest(
        objective=payload.objective.strip() or f"Analyze live telemetry from {payload.url}",
        device_context=payload.device_context,
    )
    return await WebMorphOrchestrator().morph_workspace(
        db,
        current_user,
        morph_req,
        dataset_override=profiled,
    )


@router.get("/history", response_model=List[WorkspaceSummary])
def get_workspace_history(
    limit: int = Query(default=30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return WorkspaceService().list_history(db, current_user, limit=limit)


@router.get("/transformations", response_model=List[TransformationHistoryRead])
def get_transformation_history(
    limit: int = Query(default=30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return WorkspaceService().list_transformations(db, current_user, limit=limit)


@router.get("/{workspace_id}", response_model=WorkspaceRead)
def get_workspace_by_id(
    workspace_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return WorkspaceService().get_workspace(db, current_user, workspace_id)


@router.post("/{workspace_id}/restore", response_model=WorkspaceRead)
def restore_workspace(
    workspace_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return WorkspaceService().restore_workspace(db, current_user, workspace_id)


@router.post("/{workspace_id}/undo", response_model=WorkspaceRead)
def undo_workspace(
    workspace_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return WorkspaceService().undo_workspace(db, current_user, workspace_id)


@router.patch("/{workspace_id}/layout", response_model=WorkspaceRead)
def customize_workspace_layout(
    workspace_id: UUID,
    payload: WorkspaceLayoutUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return WorkspaceService().update_layout_customization(db, current_user, workspace_id, payload)


@router.post("/{workspace_id}/action")
def execute_workspace_action(
    workspace_id: UUID,
    payload: WorkspaceActionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return WorkspaceService().execute_workspace_action(db, current_user, workspace_id, payload)


@router.websocket("/ws")
async def workspace_morph_websocket(websocket: WebSocket, token: str = Query(default="")):
    """Real-time WebSocket streaming the 6 adaptive morphing stages and compiled workspace."""
    db = SessionLocal()
    try:
        user = resolve_user_from_token(token, db)
        if user is None:
            await websocket.close(code=4001, reason="Unauthorized WebSocket session")
            return

        await websocket.accept()
        await websocket.send_json({"type": "connected", "message": "WebMorph real-time adaptive stream ready"})

        orchestrator = WebMorphOrchestrator()
        while True:
            raw_msg: Dict[str, Any] = await websocket.receive_json()
            msg_type = raw_msg.get("type", "morph")
            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})
                continue

            if msg_type != "morph":
                await websocket.send_json({"type": "error", "detail": f"Unsupported message type '{msg_type}'"})
                continue

            try:
                morph_req = MorphRequest.model_validate(raw_msg.get("payload", raw_msg))
            except ValidationError as exc:
                await websocket.send_json({"type": "error", "detail": exc.errors()})
                continue

            async def on_stage(step: int, stage: str, detail: str) -> None:
                await websocket.send_json(
                    {
                        "type": "morph_progress",
                        "step": step,
                        "total_steps": 6,
                        "stage": stage,
                        "detail": detail,
                    }
                )
                # Brief yield so UI smoothly renders progressive stage steps
                await asyncio.sleep(0.06)

            workspace = await orchestrator.morph_workspace(
                db=db,
                user=user,
                request=morph_req,
                on_stage=on_stage,
            )
            await websocket.send_json(
                {
                    "type": "workspace_ready",
                    "workspace": workspace.model_dump(mode="json"),
                }
            )
    except WebSocketDisconnect:
        logger.debug("WebSocket client disconnected cleanly")
    except Exception as exc:
        logger.exception("WebSocket error: %s", exc)
        try:
            await websocket.send_json({"type": "error", "detail": "Internal morphing error"})
        except Exception:
            pass
    finally:
        db.close()
