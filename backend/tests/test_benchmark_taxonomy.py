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
