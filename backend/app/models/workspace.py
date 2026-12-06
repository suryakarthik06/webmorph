from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, Integer, JSON, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class IntentRequest(Base):
    """Structured intent extraction audit record for natural-language instructions."""

    __tablename__ = "intent_requests"
    __table_args__ = (Index("ix_intent_requests_user_created", "user_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    raw_prompt: Mapped[str] = mapped_column(Text, nullable=False)
    intent_category: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    extracted_entities: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    time_range: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    constraints: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    priority: Mapped[str] = mapped_column(String(20), default="medium", nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.85, nullable=False)
    ai_mode: Mapped[str] = mapped_column(String(32), default="deterministic_fallback", nullable=False)
    provider_name: Mapped[str] = mapped_column(String(40), default="deterministic", nullable=False)
    processing_latency_ms: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    context_snapshot: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class Workspace(Base):
    """An adaptive workspace instance generated for a user's objective."""

    __tablename__ = "workspaces"
    __table_args__ = (
        Index("ix_workspaces_user_active", "user_id", "is_active"),
        Index("ix_workspaces_user_created", "user_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    intent_request_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("intent_requests.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    objective: Mapped[str] = mapped_column(Text, nullable=False)
    intent_category: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    layout_mode: Mapped[str] = mapped_column(String(40), default="executive_grid", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_restored: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    parent_workspace_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid(as_uuid=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    user = relationship("User", back_populates="workspaces")
    configuration: Mapped["WorkspaceConfiguration"] = relationship(
        "WorkspaceConfiguration", back_populates="workspace", uselist=False, cascade="all, delete-orphan"
    )


class WorkspaceConfiguration(Base):
    """Validated JSON configuration and state of an adaptive workspace."""

    __tablename__ = "workspace_configurations"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    config_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    pinned_component_ids: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    hidden_component_ids: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    custom_order: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    generation_latency_ms: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    workspace: Mapped["Workspace"] = relationship("Workspace", back_populates="configuration")


class TransformationHistory(Base):
    """Audit log of interface transformations from one workspace state to another."""

    __tablename__ = "transformation_history"
    __table_args__ = (Index("ix_transformation_user_created", "user_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    from_workspace_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="SET NULL"), nullable=True
    )
    to_workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    intent_summary: Mapped[str] = mapped_column(String(255), nullable=False)
    from_category: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    to_category: Mapped[str] = mapped_column(String(80), nullable=False)
    changes_summary: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    total_latency_ms: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    ui_transform_ms: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class WorkspaceChatMessage(Base):
    """Persisted AI Co-Pilot conversation turn bound to a workspace."""

    __tablename__ = "workspace_chat_messages"
    __table_args__ = (Index("ix_chat_workspace_created", "workspace_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False)  # "user" | "assistant"
    content: Mapped[str] = mapped_column(Text, nullable=False)
    model_name: Mapped[str] = mapped_column(String(80), default="webmorph-copilot-v1", nullable=False)
    ai_mode: Mapped[str] = mapped_column(String(32), default="deterministic_fallback", nullable=False)
    ui_commands: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    latency_ms: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
