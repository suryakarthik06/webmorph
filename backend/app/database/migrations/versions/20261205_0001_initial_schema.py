"""Initial WebMorph PostgreSQL/SQLite schema

Revision ID: 20261205_0001
Revises:
Create Date: 2026-12-05 02:15:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261205_0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("full_name", sa.String(150), nullable=False),
        sa.Column("role", sa.String(60), nullable=False),
        sa.Column("hashed_password", sa.String(255), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "revoked_tokens",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("jti", sa.String(64), nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_revoked_tokens_jti", "revoked_tokens", ["jti"], unique=True)
    op.create_index("ix_revoked_tokens_user_id", "revoked_tokens", ["user_id"])

    op.create_table(
        "user_preferences",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("theme", sa.String(20), nullable=False),
        sa.Column("density", sa.String(20), nullable=False),
        sa.Column("default_layout", sa.String(40), nullable=False),
        sa.Column("high_contrast", sa.Boolean(), nullable=False),
        sa.Column("reduced_motion", sa.Boolean(), nullable=False),
        sa.Column("large_text", sa.Boolean(), nullable=False),
        sa.Column("screen_reader_optimized", sa.Boolean(), nullable=False),
        sa.Column("keyboard_first", sa.Boolean(), nullable=False),
        sa.Column("preferred_components", sa.JSON(), nullable=False),
        sa.Column("hidden_components", sa.JSON(), nullable=False),
        sa.Column("ai_provider_preference", sa.String(32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", name="uq_user_preferences_user_id"),
    )
    op.create_index("ix_user_preferences_user_id", "user_preferences", ["user_id"])

    op.create_table(
        "intent_requests",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("raw_prompt", sa.Text(), nullable=False),
        sa.Column("intent_category", sa.String(80), nullable=False),
        sa.Column("extracted_entities", sa.JSON(), nullable=False),
        sa.Column("time_range", sa.String(120), nullable=True),
        sa.Column("constraints", sa.JSON(), nullable=False),
        sa.Column("priority", sa.String(20), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
        sa.Column("ai_mode", sa.String(32), nullable=False),
        sa.Column("provider_name", sa.String(40), nullable=False),
        sa.Column("processing_latency_ms", sa.Float(), nullable=False),
        sa.Column("context_snapshot", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_intent_requests_user_id", "intent_requests", ["user_id"])
    op.create_index("ix_intent_requests_intent_category", "intent_requests", ["intent_category"])
    op.create_index("ix_intent_requests_user_created", "intent_requests", ["user_id", "created_at"])

    op.create_table(
        "workspaces",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("intent_request_id", sa.Uuid(as_uuid=True), sa.ForeignKey("intent_requests.id", ondelete="SET NULL"), nullable=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("objective", sa.Text(), nullable=False),
        sa.Column("intent_category", sa.String(80), nullable=False),
        sa.Column("layout_mode", sa.String(40), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("is_restored", sa.Boolean(), nullable=False),
        sa.Column("parent_workspace_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_workspaces_user_id", "workspaces", ["user_id"])
    op.create_index("ix_workspaces_intent_category", "workspaces", ["intent_category"])
    op.create_index("ix_workspaces_user_active", "workspaces", ["user_id", "is_active"])
    op.create_index("ix_workspaces_user_created", "workspaces", ["user_id", "created_at"])

    op.create_table(
        "workspace_configurations",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), sa.ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("config_json", sa.JSON(), nullable=False),
        sa.Column("pinned_component_ids", sa.JSON(), nullable=False),
        sa.Column("hidden_component_ids", sa.JSON(), nullable=False),
        sa.Column("custom_order", sa.JSON(), nullable=False),
        sa.Column("generation_latency_ms", sa.Float(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("workspace_id"),
    )

    op.create_table(
        "transformation_history",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("from_workspace_id", sa.Uuid(as_uuid=True), sa.ForeignKey("workspaces.id", ondelete="SET NULL"), nullable=True),
        sa.Column("to_workspace_id", sa.Uuid(as_uuid=True), sa.ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False),
        sa.Column("intent_summary", sa.String(255), nullable=False),
        sa.Column("from_category", sa.String(80), nullable=True),
        sa.Column("to_category", sa.String(80), nullable=False),
        sa.Column("changes_summary", sa.JSON(), nullable=False),
        sa.Column("total_latency_ms", sa.Float(), nullable=False),
        sa.Column("ui_transform_ms", sa.Float(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_transformation_history_user_id", "transformation_history", ["user_id"])
    op.create_index("ix_transformation_user_created", "transformation_history", ["user_id", "created_at"])

    op.create_table(
        "component_feedback",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), sa.ForeignKey("workspaces.id", ondelete="SET NULL"), nullable=True),
        sa.Column("intent_category", sa.String(80), nullable=False),
        sa.Column("component_id", sa.String(120), nullable=False),
        sa.Column("component_type", sa.String(60), nullable=False),
        sa.Column("feedback_type", sa.String(32), nullable=False),
        sa.Column("weight_delta", sa.Float(), nullable=False),
        sa.Column("reason", sa.String(255), nullable=True),
        sa.Column("meta", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_component_feedback_user_id", "component_feedback", ["user_id"])
    op.create_index("ix_component_feedback_intent_category", "component_feedback", ["intent_category"])
    op.create_index("ix_component_feedback_component_type", "component_feedback", ["component_type"])
    op.create_index(
        "ix_feedback_user_category_type",
        "component_feedback",
        ["user_id", "intent_category", "component_type"],
    )

    op.create_table(
        "interaction_history",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), sa.ForeignKey("workspaces.id", ondelete="SET NULL"), nullable=True),
        sa.Column("event_type", sa.String(60), nullable=False),
        sa.Column("target_id", sa.String(120), nullable=True),
        sa.Column("intent_category", sa.String(80), nullable=True),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_interaction_history_user_id", "interaction_history", ["user_id"])
    op.create_index("ix_interaction_history_event_type", "interaction_history", ["event_type"])
    op.create_index("ix_interactions_user_created", "interaction_history", ["user_id", "created_at"])


def downgrade() -> None:
    op.drop_table("interaction_history")
    op.drop_table("component_feedback")
    op.drop_table("transformation_history")
    op.drop_table("workspace_configurations")
    op.drop_table("workspaces")
    op.drop_table("intent_requests")
    op.drop_table("user_preferences")
    op.drop_table("revoked_tokens")
    op.drop_table("users")
