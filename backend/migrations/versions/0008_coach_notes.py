"""Coach notes: owner's explanation of the curated benchmark.

Revision ID: 0008_coach_notes
Revises: 0007_auth_tokens
Create Date: 2026-12-31

ADR-060: a curated workout carries a "Coach Notes" box — a personal touch that
also explains what the benchmark measures and how to approach it. Like
`significance` and `commentary` (ADR-034/053), it is attached content: not part
of the immutable standard (ADR-041/046), correctable after the release lock,
and never part of the score or retest delta.

Idempotent via an inspector check so `upgrade head` can run twice safely.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0008_coach_notes"
down_revision: Union[str, None] = "0007_auth_tokens"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    cols = {c["name"] for c in sa.inspect(bind).get_columns("benchmark_workouts")}
    if "coach_notes" not in cols:
        op.add_column("benchmark_workouts", sa.Column("coach_notes", sa.Text(), nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    cols = {c["name"] for c in sa.inspect(bind).get_columns("benchmark_workouts")}
    if "coach_notes" in cols:
        op.drop_column("benchmark_workouts", "coach_notes")
