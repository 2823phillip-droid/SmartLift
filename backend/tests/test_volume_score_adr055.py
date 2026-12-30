"""ADR-055: volume score for all program workouts, required weight, 0 = 1 lb.

Weight increases must move the retest delta; a 0 entry means bodyweight / no
added load and is scored as a 1 lb nominal (no real load can collide with it).
"""
import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main as main_module
from main import app, get_db
from models import Base, ExerciseLibrary, User, UserRole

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


def setup_workout(client):
    resp = client.post("/api/auth/signup", json={"email": "volume@example.com", "password": "pass12345"})
    assert resp.status_code == 200, resp.text
    uid, headers = resp.json()["user"]["id"], {"Authorization": "Bearer " + resp.json()["token"]}
    db = TestSession()
    db.query(User).filter(User.id == uid).first().role = UserRole.admin
    db.add(ExerciseLibrary(name="Goblet Squat", equipment="dumbbell", measurement_type="weight_reps"))
    db.commit()
    lib_id = db.query(ExerciseLibrary).filter(ExerciseLibrary.name == "Goblet Squat").first().id
    db.close()
    definition = {
        "hiit_format": "amrap", "time_limit_seconds": 1200,
        "movements": [{"exercise_library_id": lib_id, "name": "Goblet Squat", "reps": 10, "weight": 0}],
    }
    created = client.post("/api/benchmark-workouts", json={
        "name": "John", "group_type": "name", "rx_standards": "Goblet Squat x10",
        "definition": json.dumps(definition),
    }, headers=headers)
    assert created.status_code == 200, created.text
    wid = created.json()["id"]
    tpl = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers).json()
    ex_id = tpl["exercises"][0]["id"]
    return uid, headers, wid, tpl["id"], ex_id


def new_session(client, headers, tpl_id):
    r = client.post("/api/sessions", json={"template_id": tpl_id}, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()["id"]


def result(ex_id, rows):
    return json.dumps({str(ex_id): {"rounds": len(rows), "rounds_data": rows}})


def test_volume_score_formula():
    score = main_module._score_from_amrap_result
    assert score(result(1, [{"actual_weight": 95, "actual_reps": 10}])) == (950.0, "950 volume")
    # 0 = bodyweight, scored as 1 lb nominal — never their real bodyweight.
    assert score(result(1, [{"actual_weight": 0, "actual_reps": 10}])) == (10.0, "10 volume")
    # Distance rows use canonical meters.
    assert score(result(1, [{"actual_weight": 60, "actual_distance": 15, "actual_reps": 0}])) == (900.0, "900 volume")
    assert score(result(1, [{"actual_weight": 0, "actual_distance": 15, "actual_reps": 0}])) == (15.0, "15 volume")
    assert score(result(1, [
        {"actual_weight": 40, "actual_reps": 10},
        {"actual_weight": 0, "actual_reps": 10},
        {"actual_weight": 60, "actual_distance": 15, "actual_reps": 0},
    ])) == (1310.0, "1310 volume")


def test_required_weight_validation_unit():
    req = main_module._amrap_weight_requirements
    assert req(result(1, [{"actual_reps": 10}])) == "Movement round: enter a weight (0 = bodyweight)"
    assert req(result(1, [{"actual_weight": -5, "actual_reps": 10}])) == "Movement round: weight cannot be negative"
    assert req(result(1, [{"actual_weight": 0, "actual_reps": 10}])) is None
    assert req(result(1, [{"actual_weight": 95, "actual_reps": 10}])) is None


def test_missing_weight_rejected_and_bodyweight_row_scores_one_lb(client):
    _, headers, wid, tpl_id, ex_id = setup_workout(client)
    sid = new_session(client, headers, tpl_id)
    bad = client.patch(f"/api/sessions/{sid}/amrap-result", json={
        "amrap_result": result(ex_id, [{"actual_reps": 10}]), "scaling": "rx",
    }, headers=headers)
    assert bad.status_code == 400
    assert "enter a weight" in bad.json()["detail"]

    saved = client.patch(f"/api/sessions/{sid}/amrap-result", json={
        "amrap_result": result(ex_id, [{"actual_weight": 0, "actual_reps": 10}]),
        "scaling": "rx", "atmosphere": "Bodyweight only today",
    }, headers=headers)
    assert saved.status_code == 200, saved.text
    row = client.get(f"/api/benchmark-workouts/{wid}/results", headers=headers).json()["results"][0]
    assert row["score_value"] == 10 and row["score"] == "10 volume"
    conditions = json.loads(row["conditions"])
    assert conditions["movements"][str(ex_id)]["sets"][0]["weight"] == 0
    assert "bodyweight_lbs" not in conditions  # no real bodyweight ever enters the attempt


def test_weight_increase_is_captured_in_the_delta(client):
    _, headers, wid, tpl_id, ex_id = setup_workout(client)
    sid1 = new_session(client, headers, tpl_id)
    r1 = client.patch(f"/api/sessions/{sid1}/amrap-result", json={
        "amrap_result": result(ex_id, [{"actual_weight": 0, "actual_reps": 10}]), "scaling": "rx",
    }, headers=headers)
    assert r1.status_code == 200, r1.text
    sid2 = new_session(client, headers, tpl_id)
    r2 = client.patch(f"/api/sessions/{sid2}/amrap-result", json={
        "amrap_result": result(ex_id, [{"actual_weight": 20, "actual_reps": 10}]), "scaling": "rx",
    }, headers=headers)
    assert r2.status_code == 200, r2.text
    results = client.get(f"/api/benchmark-workouts/{wid}/results", headers=headers).json()["results"]
    assert len(results) == 2
    assert results[0]["score_value"] == 200
    assert results[0]["delta"] == 190  # 20 lb x 10 reps vs 1 lb nominal x 10 reps
    assert results[1]["delta"] is None
