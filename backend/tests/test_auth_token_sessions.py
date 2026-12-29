"""Regression: one token per session, not one token per user.

The old design stored a single `users.token_hash`; every login, Google login
and /auth/refresh rotated it and silently invalidated every other in-flight
request or device. That produced the intermittent "401 Invalid token" right
after a successful Google sign-in.
"""
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main as main_module
from main import app, get_db
from models import Base

engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSession = sessionmaker(bind=engine, autocommit=False, autoflush=False)

main_module.init_db = lambda: None
main_module._run_migrations = lambda: None
main_module._fix_measurement_types = lambda: None


def fresh_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    main_module._auth_rate_limiter._hits.clear()


def client():
    def _test_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _test_db
    return TestClient(app)


def headers(token):
    return {"Authorization": "Bearer " + token}


def signup(c, email="sessions@example.com"):
    r = c.post("/api/auth/signup", json={"email": email, "password": "pass12345"})
    assert r.status_code == 200, r.text
    return r.json()["token"]


def test_multiple_logins_leave_all_tokens_valid():
    fresh_db()
    with client() as c:
        a = signup(c)
        b = c.post("/api/auth/login", json={"email": "sessions@example.com", "password": "pass12345"}).json()["token"]
        assert a != b
        assert c.get("/api/auth/me", headers=headers(a)).status_code == 200
        assert c.get("/api/auth/me", headers=headers(b)).status_code == 200


def test_refresh_rotates_only_the_presented_token():
    fresh_db()
    with client() as c:
        a = signup(c)
        b = c.post("/api/auth/login", json={"email": "sessions@example.com", "password": "pass12345"}).json()["token"]
        r = c.post("/api/auth/refresh", json={"token": a})
        assert r.status_code == 200, r.text
        rotated = r.json()["token"]
        assert rotated != a
        # The other session must survive the rotation.
        assert c.get("/api/auth/me", headers=headers(b)).status_code == 200
        assert c.get("/api/auth/me", headers=headers(rotated)).status_code == 200
        assert c.get("/api/auth/me", headers=headers(a)).status_code == 401


def test_logout_invalidates_only_its_own_token():
    fresh_db()
    with client() as c:
        a = signup(c)
        b = c.post("/api/auth/login", json={"email": "sessions@example.com", "password": "pass12345"}).json()["token"]
        assert c.post("/api/auth/logout", headers=headers(a)).status_code == 200
        assert c.get("/api/auth/me", headers=headers(a)).status_code == 401
        assert c.get("/api/auth/me", headers=headers(b)).status_code == 200


def test_refresh_with_invalid_token_is_a_clean_401():
    fresh_db()
    with client() as c:
        r = c.post("/api/auth/refresh", json={"token": "not-a-real-token"})
        assert r.status_code == 401 and r.json()["detail"] == "Token expired or invalid"
