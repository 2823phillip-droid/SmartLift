"""ADR-023 (configurable week start) + ADR-024 (first-workout anchor, week-boundary popup)."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main as main_module
from main import (
    app, get_db, week_start_day, week_start_for, next_week_start,
    volume_stats, apply_pending_phase_change,
)
from models import AppSetting, Base, BlockState, Context, ExerciseEntry, ExerciseLibrary, SetLog, WorkoutSession, WorkoutTemplate

engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestSession = sessionmaker(bind=engine, autocommit=False, autoflush=False)

main_module.init_db = lambda: None
main_module._run_migrations = lambda: None
main_module._fix_measurement_types = lambda: None


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    main_module._auth_rate_limiter._hits.clear()


@pytest.fixture
def client():
    def _test_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()
    app.dependency_overrides[get_db] = _test_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.pop(get_db, None)


def signup(client, email="week@example.com"):
    resp = client.post("/api/auth/signup", json={"email": email, "password": "pass12345"})
    assert resp.status_code == 200, resp.text
    data = resp.json()
    return data["user"]["id"], {"Authorization": f"Bearer {data['token']}"}


def setting(db, uid, key, value):
    db.add(AppSetting(key=key, user_id=uid, value=value))


def seed_logs(db, uid, when, sets=2, weight=100, reps=10):
    ctx = Context(user_id=uid, name="C", equipment_tags="[]")
    db.add(ctx); db.commit()
    tpl = WorkoutTemplate(user_id=uid, context_id=ctx.id, name="T")
    db.add(tpl); db.commit()
    lib = ExerciseLibrary(name="Bench Press", is_compound=True, measurement_type="weight")
    db.add(lib); db.commit()
    entry = ExerciseEntry(user_id=uid, template_id=tpl.id, exercise_library_id=lib.id,
                          name="Bench Press", sets_target=5, reps_target=10,
                          start_weight=weight, rest_seconds=90, order=0)
    db.add(entry); db.commit()
    session = WorkoutSession(user_id=uid, template_id=tpl.id, started_at=when, ended_at=when)
    db.add(session); db.commit()
    for i in range(sets):
        db.add(SetLog(user_id=uid, session_id=session.id, exercise_entry_id=entry.id,
                      set_index=i + 1, actual_weight=weight, actual_reps=reps,
                      effort=6, completed_at=when, is_seeded=False, is_warmup=False))
    db.commit()
    return session


def test_week_start_day_defaults_to_monday_and_reads_setting(client):
    uid, _ = signup(client)
    db = TestSession()
    assert week_start_day(db, uid) == 0
    setting(db, uid, "workout_week_start", "friday")
    db.commit()
    assert week_start_day(db, uid) == 4
    db.close()
    # A Friday-start week containing Saturday 2026-12-26 starts Friday 12-25.
    assert week_start_for(datetime(2026, 12, 26, tzinfo=timezone.utc), 4).isoformat() == "2026-12-25"
    assert week_start_for(datetime(2026, 12, 26, tzinfo=timezone.utc), 0).isoformat() == "2026-12-21"


def test_volume_stats_groups_by_configured_week(client):
    uid, _ = signup(client)
    db = TestSession()
    setting(db, uid, "workout_week_start", "friday")
    db.commit()
    # Friday 12-25 and Saturday 12-26 fall in the same Friday-start week.
    seed_logs(db, uid, datetime(2026, 12, 25, 12, tzinfo=timezone.utc))
    seed_logs(db, uid, datetime(2026, 12, 26, 12, tzinfo=timezone.utc))
    stats = volume_stats(db, uid)
    assert stats["total"] == 4000.0
    db.close()


def test_quick_setup_marks_anchor_pending_and_no_clock_runs(client):
    uid, headers = signup(client)
    resp = client.post("/api/progression/block-state", json={
        "block_mode": "foundation", "week_number": 1, "phase": "foundation_1",
    }, headers=headers)
    assert resp.status_code == 200, resp.text
    db = TestSession()
    assert db.query(AppSetting).filter_by(user_id=uid, key="phase_anchor_pending").one().value == "true"
    db.close()
    check = client.get("/api/progression/advancement/check", headers=headers).json()
    assert check["ready_to_advance"] is False
    assert check["current_week"] == 1
    assert "first workout" in check["message"]


def test_first_completed_workout_anchors_phase_to_week_start(client):
    uid, headers = signup(client)
    client.post("/api/progression/block-state", json={
        "block_mode": "foundation", "week_number": 1, "phase": "foundation_1",
    }, headers=headers)
    db = TestSession()
    setting(db, uid, "workout_week_start", "friday")
    db.commit()
    # First workout Saturday 2026-12-26 -> anchor Friday 2026-12-25.
    when = datetime(2026, 12, 26, 12, tzinfo=timezone.utc)
    session = seed_logs(db, uid, when)
    session_id = session.id
    db.close()
    resp = client.post(f"/api/sessions/{session_id}/end", headers=headers)
    assert resp.status_code == 200, resp.text
    db = TestSession()
    bs = db.query(BlockState).filter_by(user_id=uid).one()
    assert bs.start_date.date().isoformat() == "2026-12-25"
    assert bs.week_number == 1
    assert db.query(AppSetting).filter_by(user_id=uid, key="phase_anchor_pending").one().value == "false"
    db.close()


def test_last_week_prompt_reports_effective_date_and_choices(client):
    uid, headers = signup(client)
    db = TestSession()
    setting(db, uid, "workout_week_start", "monday")
    db.commit()
    when = datetime.now(timezone.utc)
    seed_logs(db, uid, when)
    bs = BlockState(user_id=uid, block_mode="foundation", phase="foundation_1",
                    week_number=6, start_date=when - timedelta(days=42))
    db.add(bs); db.commit()
    db.close()
    data = client.get("/api/progression/advancement/check", headers=headers).json()
    assert data["ready_to_advance"] is True
    assert data["is_last_week"] is True
    assert data["phase_change_effective"] is not None
    assert data["next_block"] == "hypertrophy"
    assert "last week in the Foundation phase" in data["message"]
    assert "Monday" in data["message"]
    assert data["phase_change_effective"] in data["message"]


def test_advance_schedules_change_and_boundary_applies_it(client):
    uid, headers = signup(client)
    db = TestSession()
    when = datetime.now(timezone.utc)
    seed_logs(db, uid, when)
    db.add(BlockState(user_id=uid, block_mode="foundation", phase="foundation_1",
                      week_number=6, start_date=when - timedelta(days=42)))
    db.commit()
    db.close()
    resp = client.post("/api/progression/advancement/confirm", json={"action": "advance"}, headers=headers)
    assert "will start on Monday" in resp.json()["message"]
    check = client.get("/api/progression/advancement/check", headers=headers).json()
    assert check["pending_phase_change"] is True
    assert check["ready_to_advance"] is False
    assert "starts Monday" in check["message"]

    db = TestSession()
    row = db.query(AppSetting).filter_by(user_id=uid, key="pending_phase_change").one()
    import json
    payload = json.loads(row.value)
    payload["effective"] = datetime.now(timezone.utc).date().isoformat()
    row.value = json.dumps(payload)
    db.commit()
    assert apply_pending_phase_change(db, uid) is True
    bs = db.query(BlockState).filter_by(user_id=uid).one()
    assert bs.block_mode == "hypertrophy"
    assert bs.phase == "hypertrophy"
    db.close()


def test_extend_clears_pending_change(client):
    uid, headers = signup(client)
    db = TestSession()
    when = datetime.now(timezone.utc)
    seed_logs(db, uid, when)
    db.add(BlockState(user_id=uid, block_mode="foundation", phase="foundation_1",
                      week_number=6, start_date=when - timedelta(days=42)))
    db.commit()
    db.close()
    client.post("/api/progression/advancement/confirm", json={"action": "advance"}, headers=headers)
    client.post("/api/progression/advancement/confirm", json={"action": "extend_1"}, headers=headers)
    db = TestSession()
    assert db.query(AppSetting).filter_by(user_id=uid, key="pending_phase_change").first() is None
    db.close()
    assert client.get("/api/progression/advancement/check", headers=headers).json()["ready_to_advance"] is True


def test_phase_status_is_read_only_and_reports_week_and_date(client):
    uid, headers = signup(client)
    db = TestSession()
    setting(db, uid, "workout_week_start", "friday")
    when = datetime.now(timezone.utc)
    seed_logs(db, uid, when)
    db.add(BlockState(user_id=uid, block_mode="foundation", phase="foundation_1",
                      week_number=1, start_date=when - timedelta(days=14)))
    db.commit()
    db.close()
    data = client.get("/api/progression/phase-status", headers=headers).json()
    assert data["block_mode"] == "foundation"
    assert data["week_number"] == 3
    assert data["min_weeks"] == 6
    assert data["next_block"] == "hypertrophy"
    assert data["workout_week_start"] == "friday"
    assert data["anchored"] is True
    assert data["is_last_week"] is False
    assert data["pending_phase_change"] is False
    assert data["earliest_transition"] is not None
    # Read-only: no phase_anchor_pending / pending_phase_change rows created.
    db = TestSession()
    assert db.query(AppSetting).filter_by(user_id=uid, key="phase_anchor_pending").first() is None
    assert db.query(AppSetting).filter_by(user_id=uid, key="pending_phase_change").first() is None
    db.close()


def test_phase_status_reports_pending_effective_date(client):
    uid, headers = signup(client)
    db = TestSession()
    when = datetime.now(timezone.utc)
    seed_logs(db, uid, when)
    db.add(BlockState(user_id=uid, block_mode="foundation", phase="foundation_1",
                      week_number=6, start_date=when - timedelta(days=42)))
    db.commit()
    db.close()
    client.post("/api/progression/advancement/confirm", json={"action": "advance"}, headers=headers)
    data = client.get("/api/progression/phase-status", headers=headers).json()
    assert data["pending_phase_change"] is True
    assert data["is_last_week"] is False
    assert data["phase_change_effective"] is not None


def test_phase_status_before_first_workout(client):
    uid, headers = signup(client)
    client.post("/api/progression/block-state", json={
        "block_mode": "foundation", "week_number": 1, "phase": "foundation_1",
    }, headers=headers)
    data = client.get("/api/progression/phase-status", headers=headers).json()
    assert data["anchored"] is False
    assert data["week_number"] == 1
    assert data["earliest_transition"] is None
