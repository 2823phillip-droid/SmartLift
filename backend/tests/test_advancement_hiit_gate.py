"""ADR-026/041: no strength-phase prompt when finishing a HIIT benchmark.

`GET /api/progression/advancement/check` used to gate on the user-level
training_style only, with no template in view. A mixed/strength-style user
therefore got the "last week in the Foundation phase" popup after completing
a program-side HIIT workout (reported on a second device).
"""
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main as main_module
from main import app, get_db
from models import (
    Base, BlockState, Context, ExerciseEntry, ExerciseLibrary,
    SetLog, User, WorkoutSession, WorkoutTemplate, BenchmarkWorkout,
    RoutineType,
)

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


def signup(client):
    r = client.post("/api/auth/signup", json={"email": "hiitgate@example.com", "password": "pass12345"})
    assert r.status_code == 200, r.text
    return r.json()["user"]["id"], {"Authorization": "Bearer " + r.json()["token"]}


def seed_ready_phase(user_id):
    """Strength-style user whose phase clock is in its last week."""
    db = TestSession()
    db.add(BlockState(
        user_id=user_id, block_mode="foundation", phase="foundation_1",
        week_number=1, start_date=datetime.now(timezone.utc) - timedelta(days=42),
    ))
    ctx = Context(user_id=user_id, name="C", equipment_tags="[]")
    db.add(ctx)
    db.commit()
    tpl = WorkoutTemplate(user_id=user_id, context_id=ctx.id, name="Strength T")
    db.add(tpl)
    db.commit()
    lib = ExerciseLibrary(name="Bench Press", is_compound=True, measurement_type="weight")
    db.add(lib)
    db.commit()
    entry = ExerciseEntry(
        user_id=user_id, template_id=tpl.id, exercise_library_id=lib.id,
        name="Bench Press", sets_target=5, reps_target=10,
        start_weight=100, rest_seconds=90, order=0,
    )
    db.add(entry)
    db.commit()
    at = datetime.now(timezone.utc)
    s = WorkoutSession(user_id=user_id, template_id=tpl.id, started_at=at, ended_at=at)
    db.add(s)
    db.commit()
    for i in range(3):
        db.add(SetLog(
            user_id=user_id, session_id=s.id, exercise_entry_id=entry.id,
            set_index=i + 1, actual_weight=100, actual_reps=10, effort=6,
            completed_at=at, is_seeded=False, is_warmup=False,
        ))
    db.commit()
    db.close()


def seed_hiit_benchmark_session(user_id):
    db = TestSession()
    w = BenchmarkWorkout(name="John", group_type="name", definition="{}")
    db.add(w)
    db.commit()
    ctx = Context(user_id=user_id, name="Benchmarks", equipment_tags="[]")
    db.add(ctx)
    db.commit()
    tpl = WorkoutTemplate(
        user_id=user_id, context_id=ctx.id, name="John",
        type=RoutineType.hiit, hiit_format="amrap",
        time_limit_seconds=1200, benchmark_workout_id=w.id,
    )
    db.add(tpl)
    db.commit()
    at = datetime.now(timezone.utc)
    s = WorkoutSession(user_id=user_id, template_id=tpl.id, started_at=at)
    db.add(s)
    db.commit()
    sid = s.id
    db.close()
    return sid


def test_strength_prompt_still_works_without_a_session(client):
    uid, headers = signup(client)
    seed_ready_phase(uid)
    data = client.get("/api/progression/advancement/check", headers=headers).json()
    assert data["ready_to_advance"] is True
    assert "Foundation" in data["message"]


def test_hiit_benchmark_session_suppresses_the_phase_prompt(client):
    uid, headers = signup(client)
    seed_ready_phase(uid)
    sid = seed_hiit_benchmark_session(uid)
    data = client.get(f"/api/progression/advancement/check?session_id={sid}", headers=headers).json()
    assert data["ready_to_advance"] is False
    assert "Foundation" not in data["message"]
    assert "Strength-track progression is off" in data["message"]
