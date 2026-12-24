"""Regression test: /api/coach/session-targets must respect the model picker.

CODE-REVIEW.md item 4.1: the endpoint used to overwrite suggested_weight and
next_reps with FOUNDATION_PARAMS (10 reps, +5 lb) for EVERY block, discarding
the Hypertrophy/Strength/Maintenance prescription.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main as main_module
import progression
from main import SessionTargetRequest
from models import (
    Base, BlockState, Context, ExerciseEntry, ExerciseLibrary, SetLog, User,
    WorkoutSession, WorkoutTemplate,
)

engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSession = sessionmaker(bind=engine, autocommit=False, autoflush=False)


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


def build_workout(block_mode="hypertrophy", phase="hypertrophy"):
    db = TestSession()
    now = datetime.now(timezone.utc)
    user = User(email="targets@example.com", hashed_password="", role="user")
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
        name="Bench Press", sets_target=3, reps_target=10,
        start_weight=100, rest_seconds=90, order=0,
    )
    db.add(entry)
    db.commit()
    session = WorkoutSession(user_id=user.id, template_id=tpl.id, started_at=now)
    db.add(session)
    db.commit()
    db.add(BlockState(
        user_id=user.id, block_mode=block_mode, week_number=1,
        phase=phase, start_date=now,
    ))
    completed = now - timedelta(days=1)
    for i in range(3):
        db.add(SetLog(
            user_id=user.id, session_id=session.id, exercise_entry_id=entry.id,
            set_index=i + 1, actual_weight=100, actual_reps=12, effort=6,
            completed_at=completed,
        ))
    db.commit()
    return db, user, session, lib, entry, completed


def expected_prescription(db, lib, entry, completed, block_mode):
    logs = (
        db.query(SetLog)
        .filter(SetLog.exercise_entry_id == entry.id, SetLog.completed_at.isnot(None))
        .order_by(SetLog.completed_at.desc())
        .limit(20)
        .all()
    )
    history = [{
        "actual_weight": log.actual_weight or 0.0,
        "actual_reps": log.actual_reps or 0,
        "effort": log.effort,
        "form_quality": log.form_quality,
        "completed_at": log.completed_at.isoformat() if log.completed_at else None,
    } for log in logs if log.completed_at]
    preset = progression.BLOCK_REP_TARGETS[block_mode]
    reps_target = preset["rep_cap"] if lib.is_compound else preset["rep_floor"]
    return progression.model_picker(
        exercise=lib, history=history, block_mode=block_mode, week_number=1,
        reps_target=reps_target, increment=preset["increment"],
    )


def test_session_targets_uses_model_prescription_for_hypertrophy():
    db, user, session, lib, entry, completed = build_workout()
    try:
        targets = main_module._do_session_targets(
            SessionTargetRequest(session_id=session.id), db, user
        )
        assert len(targets) == 1
        target = targets[0]
        expected = expected_prescription(db, lib, entry, completed, "hypertrophy")
        # The endpoint applies a documented cross-phase adjustment after the
        # picker; foundation_1 -> hypertrophy is +5%. The picker is still
        # authoritative — no FOUNDATION_PARAMS override of weight/reps.
        expected = progression.resolve_model_transition(
            "foundation_1", "hypertrophy", expected
        )
        assert target.rep_cap == 12
        assert target.next_reps == expected["next_reps"]
        assert target.suggested_weight == expected["suggested_weight"]
        assert target.session_target  # recap message still built
    finally:
        db.close()


def test_session_targets_uses_model_prescription_for_strength_b():
    db, user, session, lib, entry, completed = build_workout("strength_b", "strength_b")
    try:
        targets = main_module._do_session_targets(
            SessionTargetRequest(session_id=session.id), db, user
        )
        expected = expected_prescription(db, lib, entry, completed, "strength_b")
        assert targets[0].rep_cap == 8
        assert targets[0].suggested_weight == expected["suggested_weight"]
        assert targets[0].next_reps == expected["next_reps"]
    finally:
        db.close()
