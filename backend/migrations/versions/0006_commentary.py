"""Commentary: owner's explanation of the curated verse/passage.

Revision ID: 0006_commentary
Revises: 0005_focus_weights
Create Date: 2026-12-29

ADR-053: significance splits into two attached-content sections on the
curation form — the verse/passage text stays in `significance` (ADR-034),
and `commentary` holds the owner's explanation of why it fits the workout.
Neither is part of the immutable standard (ADR-041/046): both are correctable
content and neither enters scoring or retest deltas.

Idempotent via inspector checks so `upgrade head` can run twice safely.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0006_commentary"
down_revision: Union[str, None] = "0005_focus_weights"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    cols = {c["name"] for c in sa.inspect(bind).get_columns("benchmark_workouts")}
    if "commentary" not in cols:
        op.add_column("benchmark_workouts", sa.Column("commentary", sa.Text(), nullable=True))
