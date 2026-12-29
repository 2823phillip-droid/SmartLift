"""Focus weights: 4-key weighted composition vector on curated workouts.

Revision ID: 0005_focus_weights
Revises: 0004_program_foundation
Create Date: 2026-12-29

ADR-049/052: each BenchmarkWorkout carries focus_weights, JSON of
{"upper", "lower", "cardio", "core"} percentages summing to 100. The
catalogue's summed weights target a 30/30/30/10 ratio (advisory).

Idempotent via inspector checks so `upgrade head` can run twice safely.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005_focus_weights"
down_revision: Union[str, None] = "0004_program_foundation"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    cols = {c["name"] for c in sa.inspect(bind).get_columns("benchmark_workouts")}
    if "focus_weights" not in cols:
        op.add_column("benchmark_workouts", sa.Column("focus_weights", sa.Text(), nullable=True))
