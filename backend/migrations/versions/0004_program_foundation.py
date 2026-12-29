"""Program-side foundation: significance + per-attempt capture.

Revision ID: 0004_program_foundation
Revises: 0003_benchmark_taxonomy
Create Date: 2026-12-28

ADR-034 (significance on every curated workout), ADR-036 (per-attempt
conditions, atmosphere/feel/injury text and quick tags on results),
ADR-040 (volume score needs no column — score_value is reused).

Idempotent via inspector checks so `upgrade head` can run twice safely.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004_program_foundation"
down_revision: Union[str, None] = "0003_benchmark_taxonomy"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    bw_cols = {c["name"] for c in sa.inspect(bind).get_columns("benchmark_workouts")}
    if "significance" not in bw_cols:
        op.add_column("benchmark_workouts", sa.Column("significance", sa.Text(), nullable=True))

    br_cols = {c["name"] for c in sa.inspect(bind).get_columns("benchmark_results")}
    for name in ("conditions", "atmosphere", "tags"):
        if name not in br_cols:
            op.add_column("benchmark_results", sa.Column(name, sa.Text(), nullable=True))
