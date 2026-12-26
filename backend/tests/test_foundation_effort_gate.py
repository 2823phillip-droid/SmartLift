"""ADR-020 Foundation effort gate + empty-account coach banner guard."""
from __future__ import annotations

import pytest

import progression as p
from rules import evaluate_phase_effectiveness, SetRecord

EXERCISE = {"name": "Bench Press", "is_compound": True}


def _set(weight, reps, effort, day=None, **extra):
    return {
        "actual_weight": weight,
        "actual_reps": reps,
        "effort": effort,
        "form_quality": 0,
        "completed_at": f"{day}T17:00:00+00:00" if day else None,
        **extra,
    }


def test_ceiling_is_seven():
    assert p.FOUNDATION_MAX_EFFORT_FOR_INCREASE == 7


def test_recent_session_sets_gate_the_increase():
    # All sets at or below 7: ordinary double progression applies.
    ok = [_set(100, 10, 7, "2026-12-21"), _set(100, 10, 6, "2026-12-21")]
    assert p._foundation_effort_allows_increase(ok) is True
    out = p.model_picker(EXERCISE, ok, block_mode="foundation")
    assert out["should_increase"] is True
    assert out["next_weight"] == 105

    # One set at 8 in the same session: too heavy to move up next week.
    blocked = [_set(100, 10, 6, "2026-12-21"), _set(100, 10, 8, "2026-12-21")]
    assert p._foundation_effort_allows_increase(blocked) is False
    out = p.model_picker(EXERCISE, blocked, block_mode="foundation")
    assert out["should_increase"] is False
    assert out["next_weight"] == 100
    assert out["suggested_weight"] == 100


@pytest.mark.parametrize("effort", [8, 9, 10])
def test_effort_eight_through_ten_blocks_even_at_rep_cap(effort):
    history = [_set(100, 10, effort, "2026-12-21")]
    out = p.model_picker(EXERCISE, history, block_mode="foundation")
    assert out["should_increase"] is False
    assert out["next_weight"] == 100


def test_only_the_most_recent_session_counts():
    history = [
        _set(100, 10, 6, "2026-12-21"),
        _set(100, 10, 7, "2026-12-21"),
        _set(95, 10, 9, "2026-12-14"),  # older session, hard set — irrelevant
    ]
    assert p._foundation_effort_allows_increase(history) is True
    out = p.model_picker(EXERCISE, history, block_mode="foundation")
    assert out["should_increase"] is True


def test_missing_effort_is_neutral_and_other_models_unchanged():
    history = [_set(100, 10, None, "2026-12-21")]
    assert p._foundation_effort_allows_increase(history) is True
    out = p.model_picker(EXERCISE, history, block_mode="foundation")
    assert out["should_increase"] is True
    # ADR-020 is Foundation-only: hypertrophy still progresses on effort 8.
    hyper = p.model_picker(EXERCISE, [_set(100, 12, 8, "2026-12-21")],
                           block_mode="hypertrophy")
    assert hyper["block_name"] == "Hypertrophy Block"


def test_no_history_does_not_trigger_a_switch_recommendation():
    rec = evaluate_phase_effectiveness([], "linear")
    assert rec.should_switch is False
    assert rec.recommended_phase == "linear"
    assert rec.current_phase == "linear"
