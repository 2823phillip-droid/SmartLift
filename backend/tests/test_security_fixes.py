"""Regression tests for CODE-REVIEW.md items 1-2 (security + ownership).

Covers:
- No duplicate route registrations; /api/coach/override persists settings
- Google login binds audience/issuer and requires a truly verified email
- Debug routes require an admin AND the injected secret (constant-time compare)
- Writes reject foreign sessions; no password material in login logs
- Global workout-library rows are visible and imports are user-scoped
"""
from __future__ import annotations

import logging
from collections import Counter

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main as main_module
from main import app, get_db
from models import Base, Context, User, UserRole, WorkoutLibrary, WorkoutSession

engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSession = sessionmaker(bind=engine, autocommit=False, autoflush=False)

# Startup would touch the real dev DB; the test engine owns its own schema.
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
    previous = app.dependency_overrides.get(get_db)

    def _test_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _test_db
    with TestClient(app) as c:
        yield c
    if previous is None:
        app.dependency_overrides.pop(get_db, None)
    else:
        app.dependency_overrides[get_db] = previous


def signup(client, email, password="pass12345"):
    resp = client.post("/api/auth/signup", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    data = resp.json()
    return data["user"]["id"], {"Authorization": f"Bearer {data['token']}"}


def test_no_duplicate_routes():
    pairs = [
        (r.path, tuple(sorted(getattr(r, "methods", None) or [])))
        for r in app.routes
        if getattr(r, "path", "").startswith("/api/")
    ]
    duplicates = [pair for pair, count in Counter(pairs).items() if count > 1]
    assert duplicates == [], f"duplicate routes: {duplicates}"


def test_coach_override_persists_settings(client):
    _, headers = signup(client, "override@example.com")
    resp = client.post(
        "/api/coach/override",
        json={"phase": "hypertrophy", "deload_mode": "ai_driven"},
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["saved"]  # the shadowed stub used to return null
    state = client.get("/api/coach/state", headers=headers)
    assert state.json()["coach_phase"] == "hypertrophy"


class _FakeResponse:
    def __init__(self, data, status=200):
        self._data = data
        self.status_code = status

    def json(self):
        return self._data


class _FakeAsyncClient:
    data: dict = {}
    status: int = 200
    error: Exception | None = None

    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return False

    async def get(self, *args, **kwargs):
        if self.error:
            raise self.error
        return _FakeResponse(self.data, self.status)


VALID_GOOGLE = {
    "aud": main_module.GOOGLE_CLIENT_ID,
    "iss": "accounts.google.com",
    "email": "google@example.com",
    "email_verified": "true",
    "given_name": "Goog",
}


@pytest.mark.parametrize(
    "data,status,expected",
    [
        ({**VALID_GOOGLE, "aud": "some-other-app.apps.googleusercontent.com"}, 200, 401),
        ({**VALID_GOOGLE, "iss": "https://evil.example.com"}, 200, 401),
        ({**VALID_GOOGLE, "email_verified": "false"}, 200, 400),
        ({**VALID_GOOGLE, "email_verified": False}, 200, 400),
        ({}, 500, 401),
    ],
)
def test_google_login_rejects_untrusted_tokens(client, monkeypatch, data, status, expected):
    _FakeAsyncClient.data = data
    _FakeAsyncClient.status = status
    _FakeAsyncClient.error = None
    monkeypatch.setattr(main_module.httpx, "AsyncClient", _FakeAsyncClient)
    resp = client.post("/api/auth/google", json={"id_token": "fake"})
    assert resp.status_code == expected, resp.text


def test_google_login_network_error_is_401(client, monkeypatch):
    _FakeAsyncClient.error = httpx.ConnectError("offline")
    monkeypatch.setattr(main_module.httpx, "AsyncClient", _FakeAsyncClient)
    resp = client.post("/api/auth/google", json={"id_token": "fake"})
    assert resp.status_code == 401
    _FakeAsyncClient.error = None


def test_google_login_accepts_verified_token(client, monkeypatch):
    _FakeAsyncClient.data = VALID_GOOGLE
    _FakeAsyncClient.status = 200
    _FakeAsyncClient.error = None
    monkeypatch.setattr(main_module.httpx, "AsyncClient", _FakeAsyncClient)
    resp = client.post("/api/auth/google", json={"id_token": "fake"})
    assert resp.status_code == 200, resp.text
    assert resp.json()["token"]


def test_wrong_audience_cannot_take_over_existing_account(client, monkeypatch):
    uid, _ = signup(client, "victim@example.com")
    with TestSession() as db:
        original_hash = db.query(User).filter(User.id == uid).first().token_hash
    _FakeAsyncClient.data = {
        **VALID_GOOGLE,
        "aud": "other-app.apps.googleusercontent.com",
        "email": "victim@example.com",
    }
    _FakeAsyncClient.status = 200
    _FakeAsyncClient.error = None
    monkeypatch.setattr(main_module.httpx, "AsyncClient", _FakeAsyncClient)
    resp = client.post("/api/auth/google", json={"id_token": "fake"})
    assert resp.status_code == 401
    with TestSession() as db:
        user = db.query(User).filter(User.id == uid).first()
        assert user.token_hash == original_hash  # no session issued for the victim


def test_debug_routes_require_admin_and_secret(client, monkeypatch):
    monkeypatch.setattr(main_module, "DEBUG_SECRET", "unit-test-secret")
    _, headers = signup(client, "debug@example.com")

    good = {**headers, "X-Debug-Secret": "unit-test-secret"}
    assert client.get("/api/debug/recent-workouts", headers=good).status_code == 403

    with TestSession() as db:
        user = db.query(User).filter(User.email == "debug@example.com").first()
        user.role = UserRole.admin
        db.commit()

    assert client.get("/api/debug/recent-workouts", headers=headers).status_code == 403
    assert client.get(
        "/api/debug/recent-workouts",
        headers={**headers, "X-Debug-Secret": "wrong"},
    ).status_code == 403
    ok = client.get("/api/debug/recent-workouts", headers=good)
    assert ok.status_code == 200, ok.text
    assert ok.json() == {"sessions": []}


def test_set_log_rejects_foreign_session(client):
    _, headers_a = signup(client, "owner-a@example.com")
    uid_b, _ = signup(client, "owner-b@example.com")
    with TestSession() as db:
        session = WorkoutSession(user_id=uid_b)
        db.add(session)
        db.commit()
        db.refresh(session)
        foreign_id = session.id
    resp = client.post(
        "/api/set-logs",
        json={"session_id": foreign_id, "exercise_entry_id": 1, "set_index": 1},
        headers=headers_a,
    )
    assert resp.status_code == 404, resp.text


def test_login_log_has_no_password_material(client, caplog):
    signup(client, "logtest@example.com", password="supersecret")
    with caplog.at_level(logging.INFO, logger="workout"):
        resp = client.post(
            "/api/auth/login",
            json={"email": "logtest@example.com", "password": "supersecret"},
        )
    assert resp.status_code == 200
    assert "password_prefix" not in caplog.text
    assert "password_length" not in caplog.text
    assert "supersecret" not in caplog.text


def test_global_workout_library_visible_and_import_scoped(client):
    with TestSession() as db:
        w = WorkoutLibrary(
            name="Global Program", category="Strength", difficulty="beginner", user_id=None
        )
        db.add(w)
        db.commit()
        db.refresh(w)
        library_id = w.id

    uid, headers = signup(client, "library@example.com")
    listed = client.get("/api/workout-library", headers=headers)
    assert library_id in [item["id"] for item in listed.json()]

    imported = client.post(
        "/api/workout-library/import",
        json={"library_id": library_id, "context_name": "My Context"},
        headers=headers,
    )
    assert imported.status_code == 200, imported.text
    with TestSession() as db:
        ctx = db.query(Context).filter(Context.name == "My Context").first()
        assert ctx is not None and ctx.user_id == uid
