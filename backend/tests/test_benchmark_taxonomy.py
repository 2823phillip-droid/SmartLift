"""ADR-027/028/029 and two-track plan step 3: benchmark taxonomy + retest.

Covers owner-curated definitions, admin-only curation, scaling validation,
per-user results, and the rule that retest deltas never cross scaling options.
"""
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main as main_module
from main import app, get_db
from models import Base, User, UserRole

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


def create_definition(client, headers, **overrides):
    payload = {
        "name": "Fran",
        "group_type": "name",
        "rx_standards": "21-15-9 thrusters 95lb / pull-ups",
        "scaling_options": '["scaled"]',
        "definition": '{"rounds": 3, "reps": [21, 15, 9]}',
    }
    payload.update(overrides)
    return client.post("/api/benchmark-workouts", json=payload, headers=headers)


def test_catalogue_starts_empty_and_is_admin_curated(client):
    _, headers = signup(client)
    assert client.get("/api/benchmark-workouts", headers=headers).json() == []
    assert create_definition(client, headers).status_code == 403  # not admin

    # promote and curate
    db = TestSession()
    db.query(User).filter(User.id == 1).first().role = UserRole.admin
    db.commit()
    db.close()
    resp = create_definition(client, headers, quarter="2026-Q1", group_type="place")
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["group_type"] == "place" and body["quarter"] == "2026-Q1"
    listed = client.get("/api/benchmark-workouts?group_type=place", headers=headers).json()
    assert [x["name"] for x in listed] == ["Fran"]
    assert client.get("/api/benchmark-workouts?group_type=season", headers=headers).json() == []
    assert create_definition(client, headers, name="Bad", group_type="family").status_code == 400
    assert create_definition(client, headers).status_code == 409  # duplicate name


def test_scaling_option_is_validated_on_result(client):
    uid, headers = signup(client)
    make_admin(uid)
    wid = create_definition(client, headers).json()["id"]

    bad = client.post(f"/api/benchmark-workouts/{wid}/results",
                      json={"scaling": "made-up", "score": "5:00"}, headers=headers)
    assert bad.status_code == 400
    ok = client.post(f"/api/benchmark-workouts/{wid}/results",
                     json={"scaling": "scaled", "score": "6:00", "score_value": 360},
                     headers=headers)
    assert ok.status_code == 200, ok.text
    assert ok.json()["scaling"] == "scaled"
    assert ok.json()["benchmark_workout_id"] == wid


def test_retest_delta_never_crosses_scaling(client):
    uid, headers = signup(client)
    make_admin(uid)
    wid = create_definition(client, headers).json()["id"]
    base = datetime(2026, 1, 1, tzinfo=timezone.utc)
    entries = [
        ("rx", 300, 0), ("scaled", 400, 1),
        ("scaled", 380, 2), ("rx", 280, 3),
    ]
    for scaling, value, day in entries:
        resp = client.post(
            f"/api/benchmark-workouts/{wid}/results",
            json={"scaling": scaling, "score": str(value), "score_value": value,
                  "completed_at": (base + timedelta(days=day)).isoformat()},
            headers=headers,
        )
        assert resp.status_code == 200, resp.text

    body = client.get(f"/api/benchmark-workouts/{wid}/results", headers=headers).json()
    results = body["results"]
    assert len(results) == 4
    assert results[0]["scaling"] == "rx" and results[0]["delta"] == -20  # 280 vs 300
    assert results[1]["scaling"] == "scaled" and results[1]["delta"] == -20  # 380 vs 400
    assert results[2]["scaling"] == "scaled" and results[2]["delta"] is None
    assert results[3]["scaling"] == "rx" and results[3]["delta"] is None
    # A scaled result must never be compared to an rx result.
    filtered = client.get(f"/api/benchmark-workouts/{wid}/results?scaling=rx", headers=headers).json()
    assert [r["scaling"] for r in filtered["results"]] == ["rx", "rx"]
    assert filtered["results"][0]["delta"] == -20
    assert filtered["results"][1]["delta"] is None


import json

from models import ExerciseLibrary


def test_results_are_per_user(client):
    uid, h1 = signup(client, "one@example.com")
    make_admin(uid)
    wid = create_definition(client, h1).json()["id"]
    client.post(f"/api/benchmark-workouts/{wid}/results",
                json={"score": "5:00", "score_value": 300}, headers=h1)

    _, h2 = signup(client, "two@example.com")
    body = client.get(f"/api/benchmark-workouts/{wid}/results", headers=h2).json()
    assert body["results"] == []
    assert body["workout"]["name"] == "Fran"  # definitions are global


def add_exercises(names):
    db = TestSession()
    for name in names:
        db.add(ExerciseLibrary(name=name, equipment="barbell", measurement_type="weight_reps"))
    db.commit()
    ids = {r.name: r.id for r in db.query(ExerciseLibrary).all()}
    db.close()
    return ids


def defined_workout(client, headers, ids, **overrides):
    definition = {
        "hiit_format": "for_rounds",
        "round_count": 3,
        "time_limit_seconds": None,
        "movements": [
            {"exercise_library_id": ids["Thruster"], "name": "Thruster", "reps": 21, "weight": 95},
            {"exercise_library_id": ids["Pull-up"], "name": "Pull-up", "reps": 21, "weight": 0},
        ],
    }
    return create_definition(client, headers, definition=json.dumps(definition), **overrides)


def test_instantiate_creates_a_doable_template_with_real_exercises(client):
    uid, headers = signup(client)
    make_admin(uid)
    ids = add_exercises(["Thruster", "Pull-up"])
    resp = defined_workout(client, headers, ids)
    assert resp.status_code == 200, resp.text
    wid = resp.json()["id"]

    inst = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers)
    assert inst.status_code == 200, inst.text
    tpl = inst.json()
    assert tpl["type"] == "hiit"
    assert tpl["hiit_format"] == "for_rounds"
    assert tpl["benchmark_workout_id"] == wid
    # _template_out returns canonical library names, so assert the links instead.
    assert len(tpl["exercises"]) == 2
    assert [e["exercise_library_id"] for e in tpl["exercises"]] == [ids["Thruster"], ids["Pull-up"]]
    assert all(e["name"] for e in tpl["exercises"])
    assert tpl["exercises"][0]["reps_target"] == 21
    assert tpl["exercises"][0]["sets_target"] == 3
    assert tpl["exercises"][0]["per_set_data"] is not None

    # idempotent: a second call returns the same template, not a duplicate
    again = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers)
    assert again.status_code == 200
    assert again.json()["id"] == tpl["id"]
    # ADR-065: program instances are invisible to the personal template lane.
    listed = client.get("/api/templates", headers=headers).json()
    assert len([t for t in listed if t["benchmark_workout_id"] == wid]) == 0
    assert client.get(f"/api/templates/{tpl['id']}", headers=headers).status_code == 200

    # normal users cannot write to the owner-only catalogue
    _, h2 = signup(client, "viewer@example.com")
    assert client.post("/api/benchmark-workouts", json={"name": "Mine"}, headers=h2).status_code == 403
    # but they can instantiate their own copy
    assert client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=h2).status_code == 200


def test_instantiate_requires_curation_content(client):
    uid, headers = signup(client)
    make_admin(uid)
    wid = create_definition(client, headers, name="Empty").json()["id"]
    assert client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers).status_code == 400
    bad = create_definition(client, headers, name="Bad", definition="not-json").json()["id"]
    assert client.post(f"/api/benchmark-workouts/{bad}/instantiate", headers=headers).status_code == 400
    unmatched = create_definition(
        client, headers, name="Unmatched",
        definition=json.dumps({"movements": [{"name": "Nonexistent Movement"}]}),
    ).json()["id"]
    assert client.post(f"/api/benchmark-workouts/{unmatched}/instantiate", headers=headers).status_code == 400


def test_completed_session_binds_a_benchmark_result_with_scaling(client):
    uid, headers = signup(client)
    make_admin(uid)
    ids = add_exercises(["Thruster", "Pull-up"])
    wid = defined_workout(client, headers, ids).json()["id"]
    tpl = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers).json()

    session = client.post("/api/sessions", json={"template_id": tpl["id"]}, headers=headers)
    assert session.status_code == 200, session.text
    sid = session.json()["id"]
    amrap = json.dumps({
        str(tpl["exercises"][0]["id"]): {"rounds": 3, "rounds_data": [
            {"actual_weight": 95, "actual_reps": 21, "actual_distance": None},
            {"actual_weight": 95, "actual_reps": 15, "actual_distance": None},
            {"actual_weight": 95, "actual_reps": 9, "actual_distance": None},
        ]},
    })
    saved = client.patch(f"/api/sessions/{sid}/amrap-result",
                         json={"amrap_result": amrap, "scaling": "scaled"}, headers=headers)
    assert saved.status_code == 200, saved.text
    results = client.get(f"/api/benchmark-workouts/{wid}/results", headers=headers).json()
    assert len(results["results"]) == 1
    row = results["results"][0]
    assert row["session_id"] == sid
    assert row["scaling"] == "scaled"
    assert row["score_value"] == 4275  # ADR-055: 95 x 45 reps of volume, deterministic
    assert row["delta"] is None

    # re-saving is idempotent and validates the scaling option
    assert client.patch(f"/api/sessions/{sid}/amrap-result",
                        json={"amrap_result": amrap, "scaling": "scaled"}, headers=headers).status_code == 200
    assert len(client.get(f"/api/benchmark-workouts/{wid}/results", headers=headers).json()["results"]) == 1
    assert client.patch(f"/api/sessions/{sid}/amrap-result",
                        json={"amrap_result": amrap, "scaling": "bogus"}, headers=headers).status_code == 400


def test_place_instantiates_a_traditional_per_set_strength_template(client):
    """ADR-057/058: Places are not time based and curate per-set weight/reps."""
    uid, headers = signup(client)
    make_admin(uid)
    ids = add_exercises(["Dumbbell Goblet Squat", "Dumbbell Deadlift"])
    definition = {
        "hiit_format": None,
        "round_count": None,
        "time_limit_seconds": None,
        "movements": [
            {"exercise_library_id": ids["Dumbbell Goblet Squat"], "sets": [
                {"weight": 40, "reps": 7}, {"weight": 45, "reps": 7}, {"weight": 45, "reps": 7},
            ]},
            {"exercise_library_id": ids["Dumbbell Deadlift"], "sets": [
                {"weight": 50, "reps": 7}, {"weight": 55, "reps": 7}, {"weight": 55, "reps": 7},
            ]},
        ],
    }
    wid = create_definition(client, headers, name="Jericho", group_type="place",
                            definition=json.dumps(definition)).json()["id"]
    resp = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers)
    assert resp.status_code == 200, resp.text
    tpl = resp.json()
    assert tpl["type"] == "strength"
    assert tpl["hiit_format"] is None
    assert tpl["time_limit_seconds"] is None
    assert tpl["round_count"] is None
    assert len(tpl["exercises"]) == 2
    first = tpl["exercises"][0]
    assert first["sets_target"] == 3
    assert first["reps_target"] == 7
    assert first["start_weight"] == 40
    # ADR-058: no prescribed or enforced rest timer; rest is user-controlled.
    assert first["rest_seconds"] == 0
    per_set = json.loads(first["per_set_data"])
    assert [s["weight"] for s in per_set] == [40, 45, 45]
    assert [s["reps"] for s in per_set] == [7, 7, 7]
    second = json.loads(tpl["exercises"][1]["per_set_data"])
    assert [s["weight"] for s in second] == [50, 55, 55]

    # Legacy single-prescription Place definitions still instantiate.
    legacy = {"movements": [{"exercise_library_id": ids["Dumbbell Deadlift"],
                             "reps": 5, "weight": 100, "sets": 4}]}
    wid2 = create_definition(client, headers, name="Nineveh", group_type="place",
                             definition=json.dumps(legacy)).json()["id"]
    tpl2 = client.post(f"/api/benchmark-workouts/{wid2}/instantiate", headers=headers).json()
    assert tpl2["exercises"][0]["sets_target"] == 4
    assert len(json.loads(tpl2["exercises"][0]["per_set_data"])) == 4
    assert tpl2["exercises"][0]["rest_seconds"] == 0


def test_place_distance_movement_curates_time_and_distance(client):
    """ADR-059: distance-based sets carry Time + Distance, not weight/reps."""
    uid, headers = signup(client)
    make_admin(uid)
    ids = add_exercises(["Run"])
    db = TestSession()
    db.query(ExerciseLibrary).filter(ExerciseLibrary.name == "Run").first().measurement_type = "distance"
    db.commit()
    db.close()
    definition = {
        "movements": [{
            "exercise_library_id": ids["Run"], "measurement_type": "distance",
            "sets": [
                {"distance": 1600, "time_seconds": 600},
                {"distance": 1600, "time_seconds": 540},
            ],
        }],
    }
    wid = create_definition(client, headers, name="Jericho Run", group_type="place",
                            definition=json.dumps(definition)).json()["id"]
    resp = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers)
    assert resp.status_code == 200, resp.text
    tpl = resp.json()
    assert tpl["type"] == "strength"
    entry = tpl["exercises"][0]
    assert entry["reps_target"] == 0
    assert entry["start_weight"] == 0
    assert entry["sets_target"] == 2
    per_set = json.loads(entry["per_set_data"])
    assert [s["distance"] for s in per_set] == [1600, 1600]
    assert [s["time_seconds"] for s in per_set] == [600, 540]
    assert all(s["weight"] == 0 and s["reps"] == 0 for s in per_set)
    assert entry["rest_seconds"] == 0


def test_place_sprint_sets_curate_time_only(client):
    """ADR-061: distance is logged by the user, so curation needs Time only."""
    uid, headers = signup(client)
    make_admin(uid)
    ids = add_exercises(["Run"])
    db = TestSession()
    db.query(ExerciseLibrary).filter(ExerciseLibrary.name == "Run").first().measurement_type = "distance"
    db.commit()
    db.close()
    definition = {
        "movements": [{
            "exercise_library_id": ids["Run"], "measurement_type": "distance",
            "sets": [{"time_seconds": 60}, {"time_seconds": 60}, {"time_seconds": 60}],
        }],
    }
    wid = create_definition(client, headers, name="Jericho Sprints", group_type="place",
                            definition=json.dumps(definition)).json()["id"]
    resp = client.post(f"/api/benchmark-workouts/{wid}/instantiate", headers=headers)
    assert resp.status_code == 200, resp.text
    entry = resp.json()["exercises"][0]
    assert entry["sets_target"] == 3
    assert entry["reps_target"] == 0
    assert entry["start_weight"] == 0
    per_set = json.loads(entry["per_set_data"])
    assert [s["time_seconds"] for s in per_set] == [60, 60, 60]
    # No curated distance: the user logs it, and avg speed derives from that.
    assert all("distance" not in s for s in per_set)
    assert all(s["weight"] == 0 and s["reps"] == 0 for s in per_set)


def test_coach_notes_round_trip_as_attached_content(client):
    """ADR-060: coach_notes is curated attached content on the workout row."""
    uid, headers = signup(client)
    make_admin(uid)
    note = ("Today we have a Traditional Strength day. The benchmark of this "
            "workout is weight and reps, not how fast you complete it.")
    wid = create_definition(client, headers, name="Jericho Notes", coach_notes=note).json()["id"]
    listed = client.get("/api/benchmark-workouts", headers=headers).json()
    row = next(w for w in listed if w["id"] == wid)
    assert row["coach_notes"] == note
    results = client.get(f"/api/benchmark-workouts/{wid}/results", headers=headers).json()
    assert results["workout"]["coach_notes"] == note
    # No result rows were created and no score changed.
    assert results["results"] == []


def test_patch_attached_content_is_admin_only_and_never_touches_the_standard(client):
    uid, headers = signup(client)
    wid = create_definition(
        client, headers, name="John", group_type="place",
        significance="Joshua 1:9", commentary="Be strong and courageous.",
    ).status_code
    assert wid == 403  # not admin yet
    make_admin(uid)
    created = create_definition(
        client, headers, name="John", group_type="place",
        significance="Joshua 1:9", commentary="Be strong and courageous.",
    )
    assert created.status_code == 200, created.text
    row = created.json()
    wid = row["id"]
    assert row["coach_notes"] is None

    body = {"coach_notes": "Today is a Traditional Strength Day. Take the rest you need."}
    resp = client.patch(f"/api/benchmark-workouts/{wid}", json=body, headers=headers)
    assert resp.status_code == 200, resp.text
    out = resp.json()
    assert out["coach_notes"] == body["coach_notes"]
    # The immutable standard is unchanged (ADR-041/046).
    for field in ("name", "group_type", "rx_standards", "scaling_options", "definition"):
        assert out[field] == row[field]
    assert out["significance"] == "Joshua 1:9" and out["commentary"] == "Be strong and courageous."

    # Unknown (non-attached) fields are rejected, not silently applied.
    bad = client.patch(f"/api/benchmark-workouts/{wid}", json={"definition": "{}"}, headers=headers)
    assert bad.status_code == 422
    assert client.patch("/api/benchmark-workouts/99999", json=body, headers=headers).status_code == 404

    # A non-admin cannot edit attached content.
    _, h2 = signup(client, "other@example.com")
    assert client.patch(f"/api/benchmark-workouts/{wid}", json=body, headers=h2).status_code == 403
