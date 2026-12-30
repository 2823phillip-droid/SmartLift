"""ADR-034/036/040/041/045: program-side foundation slice.

Covers significance on curated definitions, per-attempt capture on results,
volume scoring for traditional-strength Places, `type=strength` instantiation
with fixed prescriptions, and the server-authoritative entitlement seam.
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


def signup(client, email="user@example.com", password="pass12345"):
    resp = client.post("/api/auth/signup", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    data = resp.json()
    return data["user"]["id"], {"Authorization": f"Bearer {data['token']}"}


def make_admin(user_id):
    db = TestSession()
    row = db.query(User).filter(User.id == user_id).first()
    row.role = UserRole.admin
    db.commit()
    db.close()


def add_exercises(names):
    db = TestSession()
    for name in names:
        db.add(ExerciseLibrary(name=name, equipment="barbell", measurement_type="weight_reps"))
    db.commit()
    ids = {r.name: r.id for r in db.query(ExerciseLibrary).all()}
    db.close()
    return ids


def create_definition(client, headers, definition, **overrides):
    payload = {
        "name": "Jericho",
        "group_type": "place",
        "rx_standards": "7x7 bench, deadlift, back squat",
        "scaling_options": '["scaled"]',
        "definition": json.dumps(definition),
    }
    payload.update(overrides)
    return client.post("/api/benchmark-workouts", json=payload, headers=headers)


def place_definition(ids):
    return {
        "hiit_format": "for_rounds",
        "round_count": 7,
        "time_limit_seconds": None,
        "movements": [
            {"exercise_library_id": ids["Bench"], "name": "Bench", "reps": 7, "weight": 135, "sets": 7},
            {"exercise_library_id": ids["Squat"], "name": "Squat", "reps": 7, "weight": 185, "sets": 7},
        ],
    }


def name_definition(ids):
    return {
        "hiit_format": "for_rounds",
        "round_count": 3,
        "time_limit_seconds": None,
        "movements": [
            {"exercise_library_id": ids["Thruster"], "name": "Thruster", "reps": 21, "weight": 95},
        ],
    }


def test_significance_round_trips_through_the_catalogue(client):
    uid, headers = signup(client, "sig@example.com")
    make_admin(uid)
    ids = add_exercises(["Thruster"])
    resp = create_definition(client, headers, name_definition(ids),
                             significance="John 21 — follow me", group_type="name")
    assert resp.status_code == 200, resp.text
    wid = resp.json()["id"]
    assert resp.json()["significance"] == "John 21 — follow me"
    listed = client.get("/api/benchmark-workouts", headers=headers).json()
    assert listed[0]["significance"] == "John 21 — follow me"
    out = client.get(f"/api/benchmark-workouts/{wid}/results", headers=headers).json()
    assert out["workout"]["significance"] == "John 21 — follow me"


def test_commentary_round_trips_and_never_enters_scoring(client):
    """ADR-053: verse/passage + commentary are attached content, not standard."""
    uid, headers = signup(client, "commentary@example.com")
    make_admin(uid)
    ids = add_exercises(["Thruster"])
    verse = "Joshua 6:1-20 — the walls of Jericho"
    commentary = "Seven circuits mirror seven days of marching; persistence before the walls fall."
    resp = create_definition(client, headers, name_definition(ids),
                             significance=verse, commentary=commentary, group_type="name")
    assert resp.status_code == 200, resp.text
    wid = resp.json()["id"]
    assert resp.json()["commentary"] == commentary
    listed = client.get("/api/benchmark-workouts", headers=headers).json()
    assert listed[0]["significance"] == verse and listed[0]["commentary"] == commentary
    out = client.get(f"/api/benchmark-workouts/{wid}/results", headers=headers).json()
    assert out["workout"]["significance"] == verse
    assert out["workout"]["commentary"] == commentary
    # The score derives from logged reps/weight only — attached content cannot move it.
    raw = json.dumps({"1": {"rounds_data": [{"actual_reps": 10, "actual_weight": 95}]}})
    assert main_module._score_from_amrap_result(raw) == (950.0, "950 volume")
    import inspect
    score_src = inspect.getsource(main_module._score_from_amrap_result)
    assert "commentary" not in score_src and "significance" not in score_src


def test_place_instantiates_as_strength_with_fixed_prescriptions(client):
    uid, headers = signup(client)
    make_admin(uid)
    ids = add_exercises(["Bench", "Squat"])
    wid = create_definition(client, headers, place_definition(ids)).json()["id"]
    tpl = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers).json()
    assert tpl["type"] == "strength"
    assert tpl["hiit_format"] is None
    assert tpl["round_count"] is None
    assert tpl["benchmark_workout_id"] == wid
    assert len(tpl["exercises"]) == 2
    assert all(e["sets_target"] == 7 and e["reps_target"] == 7 for e in tpl["exercises"])
    assert tpl["exercises"][0]["start_weight"] == 135
    # ADR-041: no phase engine on program-side benchmark templates.
    track = client.get(f"/api/progression/track?template_id={tpl['id']}", headers=headers).json()
    assert track["progression_enabled"] is False
    assert track["pro"] is True


def test_name_still_instantiates_as_hiit(client):
    uid, headers = signup(client)
    make_admin(uid)
    ids = add_exercises(["Thruster"])
    wid = create_definition(client, headers, name_definition(ids), group_type="name").json()["id"]
    tpl = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers).json()
    assert tpl["type"] == "hiit"
    assert tpl["hiit_format"] == "for_rounds"


def test_name_instantiates_distance_movement_without_reps(client):
    uid, headers = signup(client, "distance@example.com")
    make_admin(uid)
    ids = add_exercises(["Thruster", "Farmers Walk"])
    definition = name_definition(ids)
    definition["movements"].append({
        "exercise_library_id": ids["Farmers Walk"], "name": "Farmers Walk",
        "reps": 0, "weight": 0, "distance": 15,
    })
    wid = create_definition(client, headers, definition, group_type="name").json()["id"]
    tpl = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers).json()
    carry = [e for e in tpl["exercises"] if e["name"] == "Farmers Walk"][0]
    assert carry["reps_target"] == 0
    assert json.loads(carry["per_set_data"])[0]["distance"] == 15
    assert tpl["exercises"][0]["reps_target"] == 21  # rep-based default preserved


def test_place_session_binds_volume_scored_result_from_set_logs(client):
    uid, headers = signup(client)
    make_admin(uid)
    ids = add_exercises(["Bench", "Squat"])
    wid = create_definition(client, headers, place_definition(ids)).json()["id"]
    tpl = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers).json()
    entry = tpl["exercises"][0]["id"]
    sid = client.post("/api/sessions", json={"template_id": tpl["id"]}, headers=headers).json()["id"]

    for i, (weight, reps, warmup) in enumerate([(100, 7, True), (135, 7, False), (145, 7, False)]):
        resp = client.post("/api/set-logs", json={
            "session_id": sid, "exercise_entry_id": entry, "set_index": i,
            "actual_weight": weight, "actual_reps": reps, "is_warmup": warmup,
        }, headers=headers)
        assert resp.status_code == 200, resp.text
    ended = client.post(f"/api/sessions/{sid}/end", headers=headers)
    assert ended.status_code == 200, ended.text

    body = client.get(f"/api/benchmark-workouts/{wid}/results", headers=headers).json()
    assert len(body["results"]) == 1
    row = body["results"][0]
    # warmup excluded: 135*7 + 145*7 = 1960
    assert row["score_value"] == 1960
    assert row["score"] == "1960 volume"
    assert row["session_id"] == sid
    assert row["delta"] is None
    conditions = json.loads(row["conditions"])
    assert len(conditions["movements"][str(entry)]["sets"]) == 2
    assert "duration_seconds" in conditions


def test_name_attempt_captures_conditions_atmosphere_and_tags(client):
    uid, headers = signup(client)
    make_admin(uid)
    ids = add_exercises(["Thruster"])
    wid = create_definition(client, headers, name_definition(ids), group_type="name").json()["id"]
    tpl = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers).json()
    sid = client.post("/api/sessions", json={"template_id": tpl["id"]}, headers=headers).json()["id"]
    amrap = json.dumps({
        str(tpl["exercises"][0]["id"]): {"rounds": 3, "rounds_data": [
            {"actual_weight": 95, "actual_reps": 21, "actual_distance": None},
            {"actual_weight": 95, "actual_reps": 15, "actual_distance": None},
            {"actual_weight": 95, "actual_reps": 9, "actual_distance": None},
        ]},
    })
    saved = client.patch(f"/api/sessions/{sid}/amrap-result", json={
        "amrap_result": amrap, "scaling": "rx",
        "atmosphere": "Felt strong, left shoulder tight",
        "tags": ["energized", "gym busy"],
    }, headers=headers)
    assert saved.status_code == 200, saved.text
    row = client.get(f"/api/benchmark-workouts/{wid}/results", headers=headers).json()["results"][0]
    assert row["score_value"] == 4275  # ADR-055: 95 x 21 + 95 x 15 + 95 x 9 volume
    assert row["score"] == "4275 volume"
    assert row["atmosphere"] == "Felt strong, left shoulder tight"
    assert json.loads(row["tags"]) == ["energized", "gym busy"]
    assert json.loads(row["conditions"])["movements"]
    # Ending the session refreshes conditions with the elapsed duration.
    assert client.post(f"/api/sessions/{sid}/end", headers=headers).status_code == 200
    after = client.get(f"/api/benchmark-workouts/{wid}/results", headers=headers).json()["results"][0]
    assert "duration_seconds" in json.loads(after["conditions"])


def test_result_endpoint_accepts_capture_fields(client):
    uid, headers = signup(client)
    make_admin(uid)
    ids = add_exercises(["Thruster"])
    wid = create_definition(client, headers, name_definition(ids), group_type="name").json()["id"]
    resp = client.post(f"/api/benchmark-workouts/{wid}/results", json={
        "score": "5:00", "score_value": 300,
        "conditions": '{"movements": {}}', "atmosphere": "quiet gym", "tags": '["focused"]',
    }, headers=headers)
    assert resp.status_code == 200, resp.text
    row = resp.json()
    assert row["conditions"] == '{"movements": {}}'
    assert row["atmosphere"] == "quiet gym"
    assert row["tags"] == '["focused"]'


def test_entitlement_seam_is_server_authoritative(monkeypatch, client):
    uid, headers = signup(client)
    make_admin(uid)
    ids = add_exercises(["Thruster"])
    wid = create_definition(client, headers, name_definition(ids), group_type="name").json()["id"]
    monkeypatch.setattr(main_module, "_is_pro", lambda db, user_id: False)
    assert client.get("/api/benchmark-workouts", headers=headers).status_code == 403
    assert client.get(f"/api/benchmark-workouts/{wid}/results", headers=headers).status_code == 403
    assert client.post(f"/api/benchmark-workouts/{wid}/results", json={}, headers=headers).status_code == 403
    assert client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers).status_code == 403
    track = client.get("/api/progression/track", headers=headers).json()
    assert track["pro"] is False
    assert track["progression_enabled"] is False
