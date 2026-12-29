"""ADR-049/052: 4-key focus weights on curated workouts + coverage ratios.

Covers server-side validation, the read/round-trip path, curation-form
payload construction, and the advisory 30/30/30/10 coverage totals.
"""
import json
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
import benchmark_curator as curator  # noqa: E402

import main as main_module  # noqa: E402
from main import app, get_db  # noqa: E402
from models import Base, ExerciseLibrary, User, UserRole  # noqa: E402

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


def admin_headers(client, email="admin@example.com"):
    data = client.post("/api/auth/signup", json={"email": email, "password": "pass12345"}).json()
    uid = data["user"]["id"]
    db = TestSession()
    db.query(User).filter(User.id == uid).first().role = UserRole.admin
    db.commit()
    db.close()
    return {"Authorization": "Bearer " + data["token"]}


def post(client, headers, **overrides):
    payload = {"name": "John", "group_type": "name"}
    payload.update(overrides)
    return client.post("/api/benchmark-workouts", json=payload, headers=headers)


VALID = json.dumps({"upper": 30, "lower": 30, "cardio": 30, "core": 10})


def test_exercise_focus_class_uses_the_audit_mapping():
    """ADR-051/052: one class per exercise, derived at query time."""
    fn = main_module._exercise_focus_class
    def ex(**kw):
        base = {"category": None, "muscle_group": None, "movement_pattern": None}
        base.update(kw)
        return SimpleNamespace(**base)
    assert fn(ex(category="cardio", muscle_group="cardio", movement_pattern="cardio_plio")) == "cardio"
    assert fn(ex(muscle_group="waist", movement_pattern="core_flexion")) == "core"
    assert fn(ex(muscle_group="upper legs", movement_pattern="squat_compound")) == "lower"
    assert fn(ex(muscle_group="back", movement_pattern="pull_vertical_compound")) == "upper"
    assert fn(ex(movement_pattern="hinge_compound")) == "lower"
    assert fn(ex(movement_pattern="push_up")) == "upper"
    assert fn(ex(category="cardio", muscle_group="waist")) == "cardio"  # cardio wins
    # jump rope caveat: cardio_plio is cardio only, never also lower
    assert fn(ex(muscle_group="cardio", movement_pattern="cardio_plio")) == "cardio"


def test_exercise_library_endpoint_filters_by_focus_class(client):
    h = admin_headers(client, "focusfilter@example.com")
    db = TestSession()
    rows = [
        ExerciseLibrary(name="Back Squat", muscle_group="upper legs", movement_pattern="squat_compound", equipment="barbell"),
        ExerciseLibrary(name="Jump Rope", muscle_group="cardio", movement_pattern="cardio_plio", equipment="rope", category="cardio"),
        ExerciseLibrary(name="Plank", muscle_group="waist", movement_pattern="core_anti_extension", equipment="body weight"),
        ExerciseLibrary(name="Bench Press", muscle_group="chest", movement_pattern="push_flat_compound", equipment="barbell"),
    ]
    db.add_all(rows)
    db.commit()
    db.close()
    all_rows = client.get("/api/exercise-library", headers=h).json()
    assert len(all_rows) == 4
    assert {r["focus_class"] for r in all_rows} == {"upper", "lower", "cardio", "core"}
    lower = client.get("/api/exercise-library?focus_class=lower", headers=h).json()
    print("DEBUG_LOWER", lower)
    assert len(lower) == 1 and lower[0]["focus_class"] == "lower" and "Squat" in lower[0]["name"]
    assert client.get("/api/exercise-library?focus_class=lower&q=squat", headers=h).json()[0]["name"] == "Back Squat"
    assert client.get("/api/exercise-library?focus_class=lower&q=plank", headers=h).json() == []
    bad = client.get("/api/exercise-library?focus_class=legs", headers=h)
    assert bad.status_code == 400 and "focus_class" in bad.json()["detail"]


def test_focus_weights_round_trip(client):
    h = admin_headers(client)
    r = post(client, h, focus_weights=VALID, significance="Bible passage / verse here")
    assert r.status_code == 200, r.text
    assert json.loads(r.json()["focus_weights"]) == {"upper": 30, "lower": 30, "cardio": 30, "core": 10}
    rows = client.get("/api/benchmark-workouts", headers=h).json()
    assert len(rows) == 1 and json.loads(rows[0]["focus_weights"])["core"] == 10


@pytest.mark.parametrize("bad,detail", [
    ("not json", "focus_weights must be valid JSON"),
    (json.dumps({"upper": 100}), "focus_weights must have exactly"),
    (json.dumps({"upper": 30, "lower": 30, "cardio": 30, "core": 5}), "focus_weights must sum to 100"),
    (json.dumps({"upper": -1, "lower": 31, "cardio": 30, "core": 40}), "must be non-negative"),
    (json.dumps({"upper": "x", "lower": 30, "cardio": 30, "core": 10}), "must be a number"),
])
def test_focus_weights_rejects_invalid(client, bad, detail):
    h = admin_headers(client)
    r = post(client, h, focus_weights=bad)
    assert r.status_code == 400 and detail in r.json()["detail"]


def test_focus_weights_optional_for_incremental_curation(client):
    h = admin_headers(client)
    r = post(client, h)
    assert r.status_code == 200 and r.json()["focus_weights"] is None


def test_focus_ratio_target():
    assert curator.FOCUS_RATIO_TARGET == {"upper": 30, "lower": 30, "cardio": 30, "core": 10}
    assert sum(curator.FOCUS_RATIO_TARGET.values()) == 100


def test_curator_focus_validation():
    form = {"focus_upper": "30", "focus_lower": "30", "focus_cardio": "30", "focus_core": "10"}
    assert json.loads(curator.focus_weights_json(form)) == curator.FOCUS_RATIO_TARGET
    assert curator.focus_weights_json({"focus_upper": "30"}) is None
    with pytest.raises(ValueError, match="sum to 100"):
        curator.focus_weights_json({**form, "focus_core": "5"})
    with pytest.raises(ValueError, match="non-negative"):
        curator.focus_weights_json({**form, "focus_upper": "-1"})


def test_curator_payload_includes_focus_weights():
    form = {
        "name": "John", "group_type": "name", "hiit_format": "amrap",
        "time_limit_minutes": "20", "focus_upper": "10", "focus_lower": "20",
        "focus_cardio": "60", "focus_core": "10",
        "movements": [{"exercise_library_id": 1, "reps": 10, "weight": 0}],
    }
    payload, _ = curator.build_payload(form)
    assert json.loads(payload["focus_weights"]) == {"upper": 10, "lower": 20, "cardio": 60, "core": 10}


def test_curator_payload_allows_distance_only_movement():
    """Farmers Walk: distance + time, no reps, no prescribed weight."""
    form = {
        "name": "John", "group_type": "name", "hiit_format": "amrap",
        "time_limit_minutes": "20",
        "movements": [
            {"exercise_library_id": 512, "reps": 10, "weight": 0, "name": "Dumbbell Goblet Squat"},
            {"exercise_library_id": 794, "reps": 0, "weight": 0, "distance": "15", "name": "Farmers Walk"},
        ],
    }
    payload, definition = curator.build_payload(form)
    moves = json.loads(payload["definition"])["movements"]
    assert moves[1] == {"exercise_library_id": 794, "reps": 0, "weight": 0.0,
                        "name": "Farmers Walk", "distance": 15.0}
    assert definition["movements"][1]["distance"] == 15.0
    with pytest.raises(ValueError, match="set reps, or a distance"):
        curator.build_payload({**form, "movements": [{"exercise_library_id": 1, "reps": 0}]})


def test_focus_totals_advisory_ratio():
    rows = [
        {"focus_weights": json.dumps({"upper": 30, "lower": 30, "cardio": 30, "core": 10})},
        {"focus_weights": json.dumps({"upper": 10, "lower": 50, "cardio": 30, "core": 10})},
        {"focus_weights": None},  # incremental curation: untagged rows are ignored
    ]
    out = curator.focus_totals(rows)
    assert out["totals"] == {"upper": 40.0, "lower": 80.0, "cardio": 60.0, "core": 20.0}
    assert out["share"]["lower"] == pytest.approx(40.0)
    assert out["target"] == curator.FOCUS_RATIO_TARGET
    assert out["workouts"] == 3
    assert curator.focus_totals([])["share"]["core"] == 0
