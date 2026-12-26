"""Benchmark taxonomy: canonical workouts, results, template link.

Revision ID: 0003_benchmark_taxonomy
Revises: 0002_is_warmup
Create Date: 2026-12-26

ADR-027/028/029. New tables come from create_all; this revision adds the
`benchmark_workout_id` FK to an existing `workout_templates` table. Idempotent
via an inspector check so `upgrade head` can run twice safely.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_benchmark_taxonomy"
down_revision: Union[str, None] = "0002_is_warmup"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    tables = set(sa.inspect(bind).get_table_names())
    # create_all in the baseline covers fresh databases, but an existing
    # production database needs the new tables here too.
    if "benchmark_workouts" not in tables:
        op.create_table(
            "benchmark_workouts",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(), nullable=False, unique=True),
            sa.Column("group_type", sa.String(), nullable=False, server_default="name"),
            sa.Column("season_label", sa.String(), nullable=True),
            sa.Column("event_label", sa.String(), nullable=True),
            sa.Column("quarter", sa.String(), nullable=True),
            sa.Column("rx_standards", sa.Text(), nullable=True),
            sa.Column("scaling_options", sa.Text(), nullable=True),
            sa.Column("definition", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=True),
            sa.Column("updated_at", sa.DateTime(), nullable=True),
        )
    if "benchmark_results" not in tables:
        op.create_table(
            "benchmark_results",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("benchmark_workout_id", sa.Integer(), sa.ForeignKey("benchmark_workouts.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("session_id", sa.Integer(), sa.ForeignKey("workout_sessions.id", ondelete="SET NULL"), nullable=True),
            sa.Column("scaling", sa.String(), nullable=False, server_default="rx"),
            sa.Column("score", sa.String(), nullable=True),
            sa.Column("score_value", sa.Float(), nullable=True),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column("completed_at", sa.DateTime(), nullable=False),
        )
    columns = {c["name"] for c in sa.inspect(bind).get_columns("workout_templates")}
    if "benchmark_workout_id" not in columns:
        op.add_column(
            "workout_templates",
            sa.Column("benchmark_workout_id", sa.Integer(), sa.ForeignKey("benchmark_workouts.id", ondelete="SET NULL"), nullable=True),
        )


def downgrade() -> None:
    op.drop_column("workout_templates", "benchmark_workout_id")
    op.drop_table("benchmark_results")
    op.drop_table("benchmark_workouts")
