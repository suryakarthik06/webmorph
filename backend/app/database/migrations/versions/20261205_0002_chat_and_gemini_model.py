"""Add workspace_chat_messages and preferred_gemini_model

Revision ID: 20261205_0002
Revises: 20261205_0001
Create Date: 2026-12-05 10:58:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261205_0002"
down_revision: Union[str, None] = "20261205_0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "user_preferences" in existing_tables:
        cols = {col["name"] for col in inspector.get_columns("user_preferences")}
        if "preferred_gemini_model" not in cols:
            with op.batch_alter_table("user_preferences") as batch_op:
                batch_op.add_column(
                    sa.Column(
                        "preferred_gemini_model",
                        sa.String(length=80),
                        nullable=False,
                        server_default="gemini-4-hydrogen",
                    )
                )

    if "workspace_chat_messages" not in existing_tables:
        op.create_table(
            "workspace_chat_messages",
            sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
            sa.Column(
                "workspace_id",
                sa.Uuid(as_uuid=True),
                sa.ForeignKey("workspaces.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "user_id",
                sa.Uuid(as_uuid=True),
                sa.ForeignKey("users.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("role", sa.String(length=20), nullable=False),
            sa.Column("content", sa.Text(), nullable=False),
            sa.Column(
                "model_name",
                sa.String(length=80),
                nullable=False,
                server_default="webmorph-copilot-v1",
            ),
            sa.Column(
                "ai_mode",
                sa.String(length=32),
                nullable=False,
                server_default="deterministic_fallback",
            ),
            sa.Column("ui_commands", sa.JSON(), nullable=False),
            sa.Column("latency_ms", sa.Float(), nullable=False, server_default="0.0"),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )

    existing_indexes = (
        {idx["name"] for idx in sa.inspect(bind).get_indexes("workspace_chat_messages")}
        if "workspace_chat_messages" in existing_tables
        else set()
    )
    if "ix_workspace_chat_messages_workspace_id" not in existing_indexes:
        op.create_index(
            "ix_workspace_chat_messages_workspace_id",
            "workspace_chat_messages",
            ["workspace_id"],
        )
    if "ix_workspace_chat_messages_user_id" not in existing_indexes:
        op.create_index(
            "ix_workspace_chat_messages_user_id",
            "workspace_chat_messages",
            ["user_id"],
        )
    if "ix_chat_workspace_created" not in existing_indexes:
        op.create_index(
            "ix_chat_workspace_created",
            "workspace_chat_messages",
            ["workspace_id", "created_at"],
        )


def downgrade() -> None:
    op.drop_index("ix_chat_workspace_created", table_name="workspace_chat_messages")
    op.drop_index("ix_workspace_chat_messages_user_id", table_name="workspace_chat_messages")
    op.drop_index("ix_workspace_chat_messages_workspace_id", table_name="workspace_chat_messages")
    op.drop_table("workspace_chat_messages")
    with op.batch_alter_table("user_preferences") as batch_op:
        batch_op.drop_column("preferred_gemini_model")
