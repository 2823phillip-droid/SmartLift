"""Persist the warmup flag on set logs.

Revision ID: 0002_is_warmup
Revises: 0001_baseline
Create Date: 2026-12-24

The frontend has always sent `is_warmup` with set-log writes, but the column
did not exist, so warmup guards could never work. 0001_baseline only calls
create_all (a no-op for existing tables), so the column needs its own revision.
Idempotent: skips the ALTER if the column is already present (e.g. a fresh
database created by 0001 from the current models).
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_is_warmup"
down_revision: Union[str, None] = "0001_baseline"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    columns = {c["name"] for c in sa.inspect(bind).get_columns("set_logs")}
    if "is_warmup" not in columns:
        op.add_column(
            "set_logs",
            sa.Column("is_warmup", sa.Boolean(), nullable=False, server_default=sa.false()),
        )


def downgrade() -> None:
    op.drop_column("set_logs", "is_warmup")
