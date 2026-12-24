"""Regression tests for CODE-REVIEW.md item 5 (backend half of the contract).

- `is_warmup` must be a real persisted field, echoed by the API schemas, and
  excluded from every progression/load/history query.
- `/api/coach/session-targets` must return `sets_target` and `rest_seconds`
  instead of forcing the frontend to fall back to 3 sets / 90s.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from itertools import count

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main as main_module
from main import (
    SessionTargetRequest,
    SessionTargetResponse,
    SetLogCreate,
    SetLogOut,
    SetLogUpdate,
)
from models import (
    AppSetting, Base, BlockState, Context, ExerciseEntry, ExerciseLibrary,
    SetLog, User, WorkoutSession, WorkoutTemplate,
)

engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSession = sessionmaker(bind=engine, autocommit=False, autoflush=False)
_USER_IDS = count(1)


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


def build_workout(is_overridden=True, entry_rest=120, global_rest="75", warmup=False):
    db = TestSession()
    now = datetime.now(timezone.utc)
    user = User(email=f"item5-{next(_USER_IDS)}@example.com", hashed_password="", role="user")
    db.add(user)
    db.commit()
    ctx = Context(user_id=user.id, name="C", equipment_tags="[]")
    db.add(ctx)
    db.commit()
    tpl = WorkoutTemplate(user_id=user.id, context_id=ctx.id, name="T")
    db.add(tpl)
    db.commit()
    lib = ExerciseLibrary(name="Bench Press", is_compound=True, measurement_type="weight")
    db.add(lib)
    db.commit()
    entry = ExerciseEntry(
        user_id=user.id, template_id=tpl.id, exercise_library_id=lib.id,
        name="Bench Press", sets_target=5, reps_target=10,
        start_weight=100, rest_seconds=entry_rest, order=0,
        is_overridden=is_overridden,
    )
    db.add(entry)
    db.commit()
    session = WorkoutSession(user_id=user.id, template_id=tpl.id, started_at=now)
    db.add(session)
    db.commit()
    db.add(BlockState(
        user_id=user.id, block_mode="hypertrophy", week_number=1,
        phase="hypertrophy", start_date=now,
    ))
    db.add(AppSetting(key="global_rest_seconds", user_id=user.id, value=global_rest))
    completed = now - timedelta(days=1)
    for i in range(3):
        db.add(SetLog(
            user_id=user.id, session_id=session.id, exercise_entry_id=entry.id,
            set_index=i + 1, actual_weight=100, actual_reps=12, effort=6,
            completed_at=completed,
        ))
    if warmup:
        db.add(SetLog(
            user_id=user.id, session_id=session.id, exercise_entry_id=entry.id,
            set_index=4, actual_weight=9999, actual_reps=1, effort=10,
            completed_at=completed, is_warmup=True,
        ))
    db.commit()
    return db, user, session, entry, completed


def targets_for(db, user, session):
    return main_module._do_session_targets(
        SessionTargetRequest(session_id=session.id), db, user
    )


def test_session_target_response_declares_plan_fields():
    assert "sets_target" in SessionTargetResponse.model_fields
    assert "rest_seconds" in SessionTargetResponse.model_fields


def test_session_targets_returns_real_sets_target_and_rest_override():
    db, user, session, entry, _ = build_workout()
    try:
        targets = targets_for(db, user, session)
        assert len(targets) == 1
        assert targets[0].sets_target == 5
        assert targets[0].rest_seconds == 120
    finally:
        db.close()


def test_session_targets_rest_falls_back_to_global_setting():
    db, user, session, entry, _ = build_workout(is_overridden=False)
    try:
        targets = targets_for(db, user, session)
        assert targets[0].sets_target == 5
        assert targets[0].rest_seconds == 75
    finally:
        db.close()


def test_set_log_schemas_and_model_carry_warmup():
    assert SetLogCreate(
        session_id=1, exercise_entry_id=1, set_index=1, is_warmup=True
    ).is_warmup is True
    assert "is_warmup" in SetLogOut.model_fields
    assert "is_warmup" in SetLogUpdate.model_fields
    assert hasattr(SetLog, "is_warmup")


def test_warmup_logs_do_not_pollute_session_target_history():
    """The 9999 lb warmup must never reach the picker or the recap message."""
    clean_db, clean_user, clean_session, _, _ = build_workout(warmup=False)
    warm_db, warm_user, warm_session, _, _ = build_workout(warmup=True)
    try:
        clean = targets_for(clean_db, clean_user, clean_session)[0]
        warm = targets_for(warm_db, warm_user, warm_session)[0]
        assert warm.suggested_weight == clean.suggested_weight
        assert warm.session_target == clean.session_target
        assert "9999" not in warm.session_target
        assert warm.suggested_weight < 1000
    finally:
        clean_db.close()
        warm_db.close()
