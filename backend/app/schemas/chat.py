from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.intent import AIMode
from app.schemas.workspace import LayoutMode, WorkspaceRead


class ChatUICommand(BaseModel):
    action: Literal["morph", "layout", "filter", "execute_action"]
    label: str
    objective: Optional[str] = None
    layout_mode: Optional[LayoutMode] = None
    filter_query: Optional[str] = None
    filter_key: Optional[str] = None
    filter_value: Optional[str] = None
    action_id: Optional[str] = None


class ChatMessageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    workspace_id: UUID
    role: Literal["user", "assistant"]
    content: str
    model_name: str
    ai_mode: AIMode
    ui_commands: List[ChatUICommand] = Field(default_factory=list)
    latency_ms: float = 0.0
    created_at: datetime


class ChatSendRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    model: Optional[str] = Field(default=None, max_length=80)
    focused_context: Optional[Dict[str, Any]] = None


class ChatSendResponse(BaseModel):
    user_message: ChatMessageRead
    assistant_message: ChatMessageRead
    ui_commands: List[ChatUICommand] = Field(default_factory=list)
    workspace: Optional[WorkspaceRead] = None


class ChatTTSRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1200)


class ChatTTSResponse(BaseModel):
    mode: Literal["gemini_tts", "browser_fallback"]
    mime_type: Optional[str] = None
    audio_base64: Optional[str] = None
    text: str
