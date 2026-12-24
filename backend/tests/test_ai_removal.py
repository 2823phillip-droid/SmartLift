"""Regression tests for ADR-016/ADR-017: bundled-AI surface removed.

Guards the keep-list too — deterministic coaching, trainer generation, and
coach messages are progression features despite the "coach"/"ai" names.
"""
from __future__ import annotations

from collections import Counter

import models
from main import app

API_ROUTES = [
    r.path for r in app.routes if getattr(r, "path", "").startswith("/api/")
]

REMOVED_ROUTES = [
    "/api/coach/chat",
    "/api/coach/health",
    "/api/ai-coach/conversations",
    "/api/ai-coach/conversations/{conversation_id}/messages",
    "/api/admin/coach-costs",
    "/api/admin/coach-costs/top-talkers",
]

# Explicitly NOT AI (ADR-017 keep-list).
KEEP_ROUTES = [
    "/api/coach/state",
    "/api/coach/phase-recommendation",
    "/api/coach/override",
    "/api/coach/session-targets",
    "/api/trainer/generate",
    "/api/coach-messages",
]


def test_no_duplicate_routes():
    pairs = [
        (r.path, tuple(sorted(getattr(r, "methods", None) or [])))
        for r in app.routes
        if getattr(r, "path", "").startswith("/api/")
    ]
    assert [p for p, n in Counter(pairs).items() if n > 1] == []


def test_llm_backed_routes_are_gone():
    present = [p for p in REMOVED_ROUTES if p in API_ROUTES]
    assert present == [], "still registered: {}".format(present)


def test_deterministic_keep_list_survives():
    missing = [p for p in KEEP_ROUTES if p not in API_ROUTES]
    assert missing == [], "deterministic features removed: {}".format(missing)


def test_ai_only_models_removed():
    for name in ("AiCoachConversation", "AiCoachMessage", "CoachUsageLog"):
        assert not hasattr(models, name), "{} still defined".format(name)


def test_deterministic_ai_named_keep_list_survives():
    # Legacy `ai_*` names are deterministic tuning knobs, not LLM features.
    assert hasattr(models, "AITrainerAdjustment")
