"""Baseline: bring the existing schema under Alembic control.

Revision ID: 0001_baseline
Revises:
Create Date: 2026-12-24

Askeo predates Alembic; production Postgres already has this schema. This
revision is idempotent there (create_all with checkfirst skips existing tables)
and creates the full schema on fresh databases. Schema changes from here on get
their own revision; the legacy startup column guards in main._run_migrations()
remain for SQLite dev databases until they are retired.
"""
from typing import Sequence, Union

from alembic import op

import models

revision: str = "0001_baseline"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    models.Base.metadata.create_all(bind=op.get_bind(), checkfirst=True)


def downgrade() -> None:
    pass
