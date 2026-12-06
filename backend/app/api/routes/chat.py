from __future__ import annotations

import json
from typing import List, Optional, Tuple
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.rate_limit import enforce_rate_limit
from app.database.session import get_db
from app.engines.orchestrator import WebMorphOrchestrator
from app.intent.llm_provider import ChatGenerationResult, ProviderIndependentLLM
from app.models.user import User, UserPreference
from app.models.workspace import Workspace, WorkspaceChatMessage
from app.schemas.chat import (
    ChatMessageRead,
    ChatSendRequest,
    ChatSendResponse,
    ChatTTSRequest,
    ChatTTSResponse,
    ChatUICommand,
)
from app.schemas.intent import DeviceContextInput
from app.schemas.workspace import (
    MorphRequest,
    WorkspaceActionRequest,
    WorkspaceConfigSchema,
    WorkspaceLayoutUpdateRequest,
    WorkspaceRead,
)
from app.services.workspace_service import WorkspaceService

router = APIRouter(prefix="/chat", tags=["Gemini AI Co-Pilot"])


@router.get("/{workspace_id}", response_model=List[ChatMessageRead])
def list_workspace_chat(
    workspace_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ws = (
        db.query(Workspace)
        .filter(Workspace.id == workspace_id, Workspace.user_id == current_user.id)
        .first()
    )
    if ws is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not found.")

    rows = (
        db.query(WorkspaceChatMessage)
        .filter(
            WorkspaceChatMessage.workspace_id == workspace_id,
            WorkspaceChatMessage.user_id == current_user.id,
        )
        .order_by(WorkspaceChatMessage.created_at.asc())
        .all()
    )
    return [_to_chat_read(r) for r in rows]


async def _apply_commands_and_save_turn(
    *,
    db: Session,
    current_user: User,
    ws: Workspace,
    cfg: WorkspaceConfigSchema,
    user_text: str,
    result: ChatGenerationResult,
) -> ChatSendResponse:
    user_row = WorkspaceChatMessage(
        workspace_id=ws.id,
        user_id=current_user.id,
        role="user",
        content=user_text,
        model_name="user",
        ai_mode="deterministic_fallback",
        ui_commands=[],
        latency_ms=0.0,
    )
    db.add(user_row)
    db.flush()

    updated_ws: Optional[WorkspaceRead] = None
    ws_service = WorkspaceService()

    for cmd in result.ui_commands:
        if cmd.action == "layout" and cmd.layout_mode:
            updated_ws = ws_service.update_layout_customization(
                db,
                current_user,
                ws.id,
                WorkspaceLayoutUpdateRequest(layout_mode=cmd.layout_mode),
            )
        elif cmd.action == "execute_action" and cmd.action_id:
            action_res = ws_service.execute_workspace_action(
                db,
                current_user,
                ws.id,
                payload=WorkspaceActionRequest(action_id=cmd.action_id),
            )
            updated_ws = action_res.get("workspace")
        elif cmd.action == "morph" and cmd.objective:
            updated_ws = await WebMorphOrchestrator().morph_workspace(
                db,
                current_user,
                MorphRequest(
                    objective=cmd.objective,
                    device_context=DeviceContextInput(
                        device_type=cfg.context_applied.device_type,
                        screen_width=cfg.context_applied.screen_width,
                        screen_height=cfg.context_applied.screen_height,
                    ),
                    override_layout=cmd.layout_mode,
                    from_workspace_id=ws.id,
                ),
            )

    target_chat_ws_id = updated_ws.id if (updated_ws and updated_ws.id != ws.id) else ws.id
    if target_chat_ws_id != ws.id:
        db.add(
            WorkspaceChatMessage(
                workspace_id=target_chat_ws_id,
                user_id=current_user.id,
                role="user",
                content=user_text,
                model_name="user",
                ai_mode="deterministic_fallback",
                ui_commands=[],
                latency_ms=0.0,
            )
        )

    serialized_cmds = [c.model_dump(mode="json") for c in result.ui_commands]
    assistant_row = WorkspaceChatMessage(
        workspace_id=target_chat_ws_id,
        user_id=current_user.id,
        role="assistant",
        content=result.reply,
        model_name=result.model_name,
        ai_mode=result.ai_mode,  # type: ignore[arg-type]
        ui_commands=serialized_cmds,
        latency_ms=result.latency_ms,
    )
    db.add(assistant_row)
    db.commit()
    db.refresh(user_row)
    db.refresh(assistant_row)

    return ChatSendResponse(
        user_message=_to_chat_read(user_row),
        assistant_message=_to_chat_read(assistant_row),
        ui_commands=result.ui_commands,
        workspace=updated_ws,
    )


def _load_workspace_chat_inputs(
    db: Session,
    current_user: User,
    workspace_id: UUID,
    requested_model: Optional[str],
) -> Tuple[Workspace, WorkspaceConfigSchema, Optional[str], Optional[str], List[dict]]:
    ws = (
        db.query(Workspace)
        .filter(Workspace.id == workspace_id, Workspace.user_id == current_user.id)
        .first()
    )
    if ws is None or ws.configuration is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not found.")

    cfg = WorkspaceConfigSchema.model_validate(ws.configuration.config_json)
    prefs: Optional[UserPreference] = (
        db.query(UserPreference).filter(UserPreference.user_id == current_user.id).first()
    )
    override_provider = (
        prefs.ai_provider_preference
        if prefs and prefs.ai_provider_preference and prefs.ai_provider_preference != "auto"
        else None
    )
    override_model = requested_model or (
        prefs.preferred_gemini_model if prefs and prefs.preferred_gemini_model else None
    )

    prior_rows = (
        db.query(WorkspaceChatMessage)
        .filter(
            WorkspaceChatMessage.workspace_id == workspace_id,
            WorkspaceChatMessage.user_id == current_user.id,
        )
        .order_by(WorkspaceChatMessage.created_at.asc())
        .limit(12)
        .all()
    )
    history = [{"role": r.role, "content": r.content} for r in prior_rows]
    return ws, cfg, override_provider, override_model, history


@router.post(
    "/{workspace_id}",
    response_model=ChatSendResponse,
    dependencies=[Depends(enforce_rate_limit)],
)
async def send_workspace_chat(
    workspace_id: UUID,
    payload: ChatSendRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ws, cfg, override_provider, override_model, history = _load_workspace_chat_inputs(
        db, current_user, workspace_id, payload.model
    )
    user_text = payload.message.strip()

    result = await ProviderIndependentLLM().chat_with_workspace(
        user_message=user_text,
        workspace_title=ws.title,
        objective=ws.objective,
        intent_category=ws.intent_category,
        layout_mode=ws.layout_mode,
        explanation_summary=cfg.explanation.summary,
        dataset_snapshot=cfg.dataset_snapshot,
        history_messages=history,
        override_provider=override_provider,
        override_model=override_model,
        focused_context=payload.focused_context,
    )
    return await _apply_commands_and_save_turn(
        db=db,
        current_user=current_user,
        ws=ws,
        cfg=cfg,
        user_text=user_text,
        result=result,
    )


@router.post(
    "/{workspace_id}/stream",
    dependencies=[Depends(enforce_rate_limit)],
)
async def stream_workspace_chat(
    workspace_id: UUID,
    payload: ChatSendRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ws, cfg, override_provider, override_model, history = _load_workspace_chat_inputs(
        db, current_user, workspace_id, payload.model
    )
    user_text = payload.message.strip()
    ws_title = ws.title
    ws_objective = ws.objective
    ws_category = ws.intent_category
    ws_layout = ws.layout_mode
    user_id = current_user.id

    async def event_stream():
        llm = ProviderIndependentLLM()
        final_result: Optional[ChatGenerationResult] = None
        async for evt in llm.stream_chat_with_workspace(
            user_message=user_text,
            workspace_title=ws_title,
            objective=ws_objective,
            intent_category=ws_category,
            layout_mode=ws_layout,
            explanation_summary=cfg.explanation.summary,
            dataset_snapshot=cfg.dataset_snapshot,
            history_messages=history,
            override_provider=override_provider,
            override_model=override_model,
            focused_context=payload.focused_context,
        ):
            if evt["type"] == "delta":
                yield f"data: {json.dumps({'type': 'delta', 'text': evt['text']})}\n\n"
            elif evt["type"] == "final":
                final_result = evt["result"]

        if final_result is not None:
            saved_response = await _apply_commands_and_save_turn(
                db=db,
                current_user=current_user,
                ws=ws,
                cfg=cfg,
                user_text=user_text,
                result=final_result,
            )
            yield f"data: {json.dumps({'type': 'done', 'payload': saved_response.model_dump(mode='json')})}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@router.delete("/{workspace_id}")
def clear_workspace_chat(
    workspace_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ws = (
        db.query(Workspace)
        .filter(Workspace.id == workspace_id, Workspace.user_id == current_user.id)
        .first()
    )
    if ws is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not found.")

    deleted = (
        db.query(WorkspaceChatMessage)
        .filter(
            WorkspaceChatMessage.workspace_id == workspace_id,
            WorkspaceChatMessage.user_id == current_user.id,
        )
        .delete()
    )
    db.commit()
    return {"status": "cleared", "deleted_count": deleted}


@router.post("/{workspace_id}/tts", response_model=ChatTTSResponse)
async def speak_chat_message(
    workspace_id: UUID,
    payload: ChatTTSRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ws = (
        db.query(Workspace)
        .filter(Workspace.id == workspace_id, Workspace.user_id == current_user.id)
        .first()
    )
    if ws is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not found.")

    mode, mime, audio_b64 = await ProviderIndependentLLM().synthesize_speech(payload.text)
    return ChatTTSResponse(
        mode=mode,  # type: ignore[arg-type]
        mime_type=mime,
        audio_base64=audio_b64,
        text=payload.text,
    )


def _to_chat_read(row: WorkspaceChatMessage) -> ChatMessageRead:
    cmds = [ChatUICommand.model_validate(c) for c in (row.ui_commands or [])]
    return ChatMessageRead(
        id=row.id,
        workspace_id=row.workspace_id,
        role=row.role,  # type: ignore[arg-type]
        content=row.content,
        model_name=row.model_name,
        ai_mode=row.ai_mode,  # type: ignore[arg-type]
        ui_commands=cmds,
        latency_ms=row.latency_ms,
        created_at=row.created_at,
    )
