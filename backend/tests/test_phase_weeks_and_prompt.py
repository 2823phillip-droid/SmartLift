"""ADR-021 elapsed calendar weeks + ADR-022 user-controlled phase prompt."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main as main_module
import rules
from main import app, get_db
from models import (
    AppSetting, Base, BlockState, Context, ExerciseEntry, ExerciseLibrary,
    SetLog, User, WorkoutSession, WorkoutTemplate,
)
from progression import weeks_in_phase

engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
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


def signup(client, email="weeks@example.com"):
    resp = client.post("/api/auth/signup", json={"email": email, "password": "pass12345"})
    assert resp.status_code == 200, resp.text
    data = resp.json()
    return data["user"]["id"], {"Authorization": f"Bearer {data['token']}"}


def seed_state(user_id, *, days_ago=0, week_number=1, phase="foundation_1",
               block_mode="foundation"):
    db = TestSession()
    db.add(BlockState(
        user_id=user_id, block_mode=block_mode, phase=phase,
        week_number=week_number,
        start_date=datetime.now(timezone.utc) - timedelta(days=days_ago),
    ))
    db.commit()
    db.close()


def seed_logs(user_id, *, sessions=1, sets_per_session=3, days_ago=0,
              weight=100, reps=10, effort=6):
    """Create minimal ORM scaffolding and non-warmup set logs."""
    db = TestSession()
    ctx = Context(user_id=user_id, name="C", equipment_tags="[]")
    db.add(ctx)
    db.commit()
    tpl = WorkoutTemplate(user_id=user_id, context_id=ctx.id, name="T")
    db.add(tpl)
    db.commit()
    lib = ExerciseLibrary(name="Bench Press", is_compound=True, measurement_type="weight")
    db.add(lib)
    db.commit()
    entry = ExerciseEntry(
        user_id=user_id, template_id=tpl.id, exercise_library_id=lib.id,
        name="Bench Press", sets_target=5, reps_target=10,
        start_weight=weight, rest_seconds=90, order=0,
    )
    db.add(entry)
    db.commit()
    for s in range(sessions):
        at = datetime.now(timezone.utc) - timedelta(days=days_ago + s)
        session = WorkoutSession(user_id=user_id, template_id=tpl.id, started_at=at)
        db.add(session)
        db.commit()
        for i in range(sets_per_session):
            db.add(SetLog(
                user_id=user_id, session_id=session.id,
                exercise_entry_id=entry.id, set_index=i + 1,
                actual_weight=weight, actual_reps=reps, effort=effort,
                completed_at=at, is_seeded=False, is_warmup=False,
            ))
        db.commit()
    db.close()


def test_weeks_in_phase_counts_elapsed_calendar_weeks():
    now = datetime(2026, 12, 26, tzinfo=timezone.utc)
    assert weeks_in_phase(now, now) == 1
    assert weeks_in_phase(now - timedelta(days=6), now) == 1
    assert weeks_in_phase(now - timedelta(days=7), now) == 2
    assert weeks_in_phase(now - timedelta(days=42), now) == 7
    # Naive datetimes (SQLite dev DBs) are treated as UTC.
    assert weeks_in_phase(now.replace(tzinfo=None) - timedelta(days=42), now) == 7
    assert weeks_in_phase(None, now) == 1


def test_get_block_state_returns_derived_week(client):
    uid, headers = signup(client)
    seed_state(uid, days_ago=42, week_number=1)
    data = client.get("/api/progression/block-state", headers=headers).json()
    assert data["week_number"] >= 7, data
    db = TestSession()
    assert db.query(BlockState).filter_by(user_id=uid).one().week_number >= 7
    db.close()


def test_prompt_triggers_on_weeks_even_when_load_not_met(client):
    uid, headers = signup(client)
    seed_state(uid, days_ago=42, week_number=1)  # stale counter, derived week 7
    seed_logs(uid, sessions=1, sets_per_session=3)
    resp = client.get("/api/progression/advancement/check", headers=headers)
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["ready_to_advance"] is True
    assert data["current_week"] >= 7
    assert data["load_met"] is False
    assert data["next_block"] == "hypertrophy"
    assert "haven't been very active" in data["message"]
    assert "lower intensity" in data["message"]
    assert data["weekly_volume"] == 3000.0  # 3 sets x 100 x 10


def test_prompt_congrats_message_when_load_met(client, monkeypatch):
    uid, headers = signup(client)
    seed_state(uid, days_ago=56, week_number=1)
    seed_logs(uid, sessions=2, sets_per_session=4)
    monkeypatch.setattr(rules, "compute_load", lambda *a, **k: 75)
    data = client.get("/api/progression/advancement/check", headers=headers).json()
    assert data["ready_to_advance"] is True
    assert data["load_met"] is True
    assert "Congrats" in data["message"]
    assert "Load Meter of 75%" in data["message"]
    assert f"volume of {round(data['weekly_volume']):,} lbs" in data["message"]
    assert "Hypertrophy" in data["message"]


def test_prompt_congrats_message_uses_kg_for_metric(client, monkeypatch):
    uid, headers = signup(client, email="metric@example.com")
    seed_state(uid, days_ago=56, week_number=1)
    seed_logs(uid, sessions=2, sets_per_session=4)
    db = TestSession()
    db.add(AppSetting(key="units_preference", user_id=uid, value="metric"))
    db.commit()
    db.close()
    monkeypatch.setattr(rules, "compute_load", lambda *a, **k: 75)
    data = client.get("/api/progression/advancement/check", headers=headers).json()
    assert f"volume of {round(data['weekly_volume'] * 0.45359237):,} kg" in data["message"]
    assert " lbs" not in data["message"]


def test_before_threshold_no_prompt(client):
    uid, headers = signup(client)
    seed_state(uid, days_ago=7, week_number=1)
    data = client.get("/api/progression/advancement/check", headers=headers).json()
    assert data["ready_to_advance"] is False
    assert data["current_week"] == 2
    assert "Week 2 of 6 minimum" in data["message"]


def test_coach_progression_off_suppresses_prompt(client):
    uid, headers = signup(client)
    seed_state(uid, days_ago=56, week_number=1)
    db = TestSession()
    db.add(AppSetting(key="coach_progression", user_id=uid, value="false"))
    db.commit()
    db.close()
    data = client.get("/api/progression/advancement/check", headers=headers).json()
    assert data["ready_to_advance"] is False
    assert data["next_block"] is None


def test_confirm_schedules_advance_then_restart(client):
    uid, headers = signup(client)
    seed_state(uid, days_ago=42, week_number=1)
    resp = client.post("/api/progression/advancement/confirm",
                       json={"action": "advance"}, headers=headers)
    assert resp.status_code == 200, resp.text
    data = resp.json()
    # ADR-024: the phase does not change midweek; it is scheduled for the
    # configured week-start day.
    assert data["new_block"] == "foundation"
    assert "will start on Monday" in data["message"]
    db = TestSession()
    bs = db.query(BlockState).filter_by(user_id=uid).one()
    assert bs.block_mode == "foundation"
    pending = db.query(AppSetting).filter_by(user_id=uid, key="pending_phase_change").one()
    assert "to_block" in pending.value and "hypertrophy" in pending.value
    # Simulate the boundary arriving: effective date is today.
    import json as _json
    payload = _json.loads(pending.value)
    payload["effective"] = datetime.now(timezone.utc).date().isoformat()
    pending.value = _json.dumps(payload)
    db.commit()
    db.close()
    client.get("/api/progression/block-state", headers=headers)
    db = TestSession()
    bs = db.query(BlockState).filter_by(user_id=uid).one()
    assert bs.block_mode == "hypertrophy"
    assert bs.phase == "hypertrophy"
    assert bs.week_number == 1
    assert db.query(AppSetting).filter_by(user_id=uid, key="pending_phase_change").first() is None
    db.close()

    resp = client.post("/api/progression/advancement/confirm",
                       json={"action": "restart"}, headers=headers)
    assert resp.json()["new_block"] == "foundation"
    db = TestSession()
    bs = db.query(BlockState).filter_by(user_id=uid).one()
    assert bs.block_mode == "foundation"
    assert bs.phase == "foundation_1"
    assert bs.week_number == 1
    db.close()


def test_extend_postpones_the_prompt(client):
    uid, headers = signup(client)
    seed_state(uid, days_ago=42, week_number=1)
    before = client.get("/api/progression/advancement/check", headers=headers).json()
    assert before["current_week"] >= 7
    for action, drop in (("extend_1", 1), ("extend_2", 2)):
        resp = client.post("/api/progression/advancement/confirm",
                           json={"action": action}, headers=headers)
        assert resp.status_code == 200, resp.text
        assert resp.json()["new_block"] == "foundation"
    after = client.get("/api/progression/advancement/check", headers=headers).json()
    assert after["current_week"] == before["current_week"] - 3


def test_volume_stats_endpoint(client):
    uid, headers = signup(client)
    seed_logs(uid, sessions=2, sets_per_session=3, days_ago=0)
    # A separate seeding for last week (same user, new scaffolding).
    seed_logs(uid, sessions=1, sets_per_session=2, days_ago=9)
    resp = client.get("/api/stats/volume", headers=headers)
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["total"] == 2 * 3 * 1000 + 1 * 2 * 1000
    assert data["this_week"] > 0
    assert data["average_weekly"] > 0
    assert data["previous_week"] >= 0
