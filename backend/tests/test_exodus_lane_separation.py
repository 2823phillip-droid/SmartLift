"""ADR-065: The Exodus and user-built templates/workouts are separate lanes.

Covers the YMCA Nashville bleed-over fix: program instances go into a
system-managed "The Exodus" context, are invisible to the personal template
lists, and cannot be renamed, deleted or edited through personal endpoints.
"""
import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main as main_module
from main import app, get_db
from models import Base, Context, ExerciseEntry, ExerciseLibrary, User, UserRole, WorkoutTemplate

engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSession = sessionmaker(bind=engine, autocommit=False, autoflush=False)

main_module.init_db = lambda: None
main_module._run_migrations = lambda: None
main_module._fix_measurement_types = lambda: None
main_module._backfill_exodus_contexts = lambda: 0  # startup guard uses the real DB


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


def signup(client, email="user@example.com", password="pass12345"):
    resp = client.post("/api/auth/signup", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    data = resp.json()
    return data["user"]["id"], {"Authorization": f"Bearer {data['token']}"}


def make_admin(user_id):
    db = TestSession()
    db.query(User).filter(User.id == user_id).first().role = UserRole.admin
    db.commit()
    db.close()


def personal_context(client, headers, name="YMCA Nashville"):
    r = client.post("/api/contexts", json={"name": name}, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()["id"]


def curated_workout(client, headers):
    db = TestSession()
    db.add(ExerciseLibrary(name="Thruster", equipment="barbell", measurement_type="weight_reps"))
    db.commit()
    lib_id = db.query(ExerciseLibrary).filter(ExerciseLibrary.name == "Thruster").first().id
    db.close()
    definition = json.dumps({
        "hiit_format": "for_rounds", "round_count": 3, "time_limit_seconds": None,
        "movements": [{"exercise_library_id": lib_id, "name": "Thruster", "reps": 21, "weight": 95}],
    })
    r = client.post("/api/benchmark-workouts", json={
        "name": "John", "group_type": "name", "rx_standards": "21 thrusters",
        "definition": definition,
    }, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()["id"]


def test_instantiate_uses_the_exodus_context_not_the_oldest_personal_context(client):
    uid, headers = signup(client)
    make_admin(uid)
    ctx_id = personal_context(client, headers)
    wid = curated_workout(client, headers)

    inst = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers)
    assert inst.status_code == 200, inst.text
    tpl = inst.json()
    assert tpl["benchmark_workout_id"] == wid
    assert tpl["context_id"] != ctx_id  # the YMCA Nashville bleed-over is gone

    db = TestSession()
    exodus = db.query(Context).filter(Context.id == tpl["context_id"]).first()
    assert main_module._is_exodus_context(exodus)
    db.close()

    # The Exodus context never appears in the personal context list.
    assert [c["name"] for c in client.get("/api/contexts", headers=headers).json()] == ["YMCA Nashville"]
    # Program instances never appear in the personal template list.
    assert client.get("/api/templates", headers=headers).json() == []
    assert client.get(f"/api/contexts/{ctx_id}/templates", headers=headers).json() == []
    # ...but the start-workout flow can still fetch its template by id.
    assert client.get(f"/api/templates/{tpl['id']}", headers=headers).status_code == 200


def test_personal_lane_cannot_mutate_program_instances_or_context(client):
    uid, headers = signup(client)
    make_admin(uid)
    personal_context(client, headers)
    wid = curated_workout(client, headers)
    tpl = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers).json()
    exodus_id = tpl["context_id"]

    assert client.put(f"/api/templates/{tpl['id']}", json={"name": "Mine"}, headers=headers).status_code == 403
    assert client.delete(f"/api/templates/{tpl['id']}", headers=headers).status_code == 403
    assert client.put(f"/api/contexts/{exodus_id}", json={"name": "Mine"}, headers=headers).status_code == 403
    assert client.delete(f"/api/contexts/{exodus_id}", headers=headers).status_code == 403
    assert client.post("/api/templates", json={
        "context_id": exodus_id, "name": "Extra lifting",
    }, headers=headers).status_code == 403

    # A personal template cannot be flagged as program-side via the create API.
    ctx = client.get("/api/contexts", headers=headers).json()[0]["id"]
    created = client.post("/api/templates", json={
        "context_id": ctx, "name": "My HIIT", "benchmark_workout_id": wid,
    }, headers=headers)
    assert created.status_code == 200, created.text
    assert created.json()["benchmark_workout_id"] is None

    # Personal templates remain fully usable.
    listed = client.get("/api/templates", headers=headers).json()
    assert [t["name"] for t in listed] == ["My HIIT"]
    assert client.put(f"/api/templates/{created.json()['id']}", json={"name": "My HIIT 2"}, headers=headers).status_code == 200


def test_personal_exercise_writes_cannot_touch_program_instances(client):
    uid, headers = signup(client)
    make_admin(uid)
    personal_context(client, headers)
    wid = curated_workout(client, headers)
    tpl = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers).json()

    ex = client.get(f"/api/templates/{tpl['id']}/exercises", headers=headers).json()[0]
    assert client.post("/api/exercises", json={
        "template_id": tpl["id"], "name": "Extra", "sets_target": 3, "reps_target": 10,
    }, headers=headers).status_code == 403
    assert client.put(f"/api/exercises/{ex['id']}", json={
        "template_id": tpl["id"], "name": "Changed", "sets_target": 3, "reps_target": 10,
    }, headers=headers).status_code == 403
    assert client.delete(f"/api/exercises/{ex['id']}", headers=headers).status_code == 403


def test_relocate_program_instances_moves_legacy_rows(client):
    uid, headers = signup(client)
    make_admin(uid)
    ctx_id = personal_context(client, headers)
    wid = curated_workout(client, headers)
    db = TestSession()
    legacy = WorkoutTemplate(
        user_id=uid, context_id=ctx_id, name="John", type="hiit", benchmark_workout_id=wid,
    )
    db.add(legacy)
    db.commit()
    legacy_id = legacy.id
    db.close()

    db = TestSession()
    moved = main_module._relocate_program_instances(db)
    db.close()
    assert moved == 1
    db = TestSession()
    row = db.query(WorkoutTemplate).filter(WorkoutTemplate.id == legacy_id).first()
    exodus = db.query(Context).filter(Context.id == row.context_id).first()
    assert main_module._is_exodus_context(exodus)
    assert main_module._relocate_program_instances(db) == 0  # idempotent
    db.close()

    # Deleting the personal context no longer cascades to the program instance.
    assert client.delete(f"/api/contexts/{ctx_id}", headers=headers).status_code == 200
    db = TestSession()
    assert db.query(WorkoutTemplate).filter(WorkoutTemplate.id == legacy_id).count() == 1
    db.close()


def test_prune_duplicate_exodus_contexts_removes_only_empty_extras():
    db = TestSession()
    for i in range(3):
        db.add(Context(
            user_id=1, name=main_module.EXODUS_CONTEXT_NAME,
            description=main_module.EXODUS_CONTEXT_DESCRIPTION, order=999,
        ))
    db.commit()
    ids = [c.id for c in db.query(Context).order_by(Context.id).all()]
    # Give the second duplicate a program instance so it cannot be pruned.
    db.add(WorkoutTemplate(
        user_id=1, context_id=ids[1], name="John", type="hiit", benchmark_workout_id=7,
    ))
    db.commit()
    removed = main_module._prune_duplicate_exodus_contexts(db)
    assert removed == 1
    remaining = [c.id for c in db.query(Context).order_by(Context.id).all()]
    assert remaining == [ids[0], ids[1]]
    assert main_module._prune_duplicate_exodus_contexts(db) == 0
    db.close()
