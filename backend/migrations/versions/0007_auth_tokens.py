"""Auth token sessions: one row per issued token instead of one per user.

Revision ID: 0007_auth_tokens
Revises: 0006_commentary
Create Date: 2026-12-29

Fixes the intermittent "401 Invalid token" after Google sign-in: the old
`users.token_hash` held a single token per user, so every login, Google login
and /auth/refresh invalidated all other in-flight requests and devices.

Backfills existing `users.token_hash` values so sessions live across deploy.
Idempotent (inspector + NOT EXISTS) so `upgrade head` can run twice safely.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0007_auth_tokens"
down_revision: Union[str, None] = "0006_commentary"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    if "auth_tokens" not in insp.get_table_names():
        op.create_table(
            "auth_tokens",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("token_hash", sa.String(), nullable=False, unique=True),
            sa.Column("expires_at", sa.DateTime(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=True),
        )
        op.create_index("ix_auth_tokens_user_id", "auth_tokens", ["user_id"])
    # Keep already-issued tokens valid across the deploy (no forced re-login).
    op.execute(sa.text("""
        INSERT INTO auth_tokens (user_id, token_hash, expires_at, created_at)
        SELECT u.id, u.token_hash, u.token_expires_at, CURRENT_TIMESTAMP
        FROM users u
        WHERE u.token_hash IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM auth_tokens a WHERE a.token_hash = u.token_hash)
    """))
