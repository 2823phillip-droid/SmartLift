"""ADR-062: dedicated, non-rotating program-side Place double progression."""
from datetime import datetime, timedelta, timezone

from progression import (
    PROGRAM_INCREMENT_LBS,
    PROGRAM_MIN_DAYS_BETWEEN_INCREASE,
    program_place_prescription,
)

NOW = datetime(2026, 12, 31, tzinfo=timezone.utc)


def attempt(*, weight=100.0, reps=10, form=0, days=8, session_id=9, n=3):
    when = (NOW - timedelta(days=days)).isoformat()
    return [
        dict(actual_weight=weight, actual_reps=reps, form_quality=form,
             effort=5, completed_at=when, session_id=session_id)
        for _ in range(n)
    ]


def test_constants():
    assert PROGRAM_INCREMENT_LBS == 5
    assert PROGRAM_MIN_DAYS_BETWEEN_INCREASE == 7


def test_all_three_gates_pass_gives_plus_five():
    p = program_place_prescription(attempt(), reps_target=10, now=NOW)
    assert p["should_increase"] is True
    assert p["suggested_weight"] == 105.0
    assert p["next_reps"] == 10
    assert p["rep_floor"] == p["rep_cap"] == 10
    assert p["prescription_type"] == "program_place_double"


def test_missing_rep_cap_holds():
    p = program_place_prescription(attempt(reps=9), reps_target=10, now=NOW)
    assert p["should_increase"] is False and p["suggested_weight"] == 100.0


def test_bad_form_holds():
    for form in (1, 2, None):
        p = program_place_prescription(attempt(form=form), reps_target=10, now=NOW)
        assert p["should_increase"] is False, form
        assert p["suggested_weight"] == 100.0


def test_under_seven_days_holds():
    p = program_place_prescription(attempt(days=6), reps_target=10, now=NOW)
    assert p["should_increase"] is False and p["suggested_weight"] == 100.0


def test_exactly_seven_days_increments():
    p = program_place_prescription(attempt(days=7), reps_target=10, now=NOW)
    assert p["should_increase"] is True and p["suggested_weight"] == 105.0


def test_exercise_wide_strict_form_checks_every_set():
    history = attempt()
    history[1]["form_quality"] = 1
    p = program_place_prescription(history, reps_target=10, now=NOW)
    assert p["should_increase"] is False


def test_last_attempt_is_most_recent_session_only():
    # Older qualifying session, recent session that missed the cap: no bump.
    old = attempt(days=20, session_id=8)
    recent = attempt(days=2, session_id=9, reps=8)
    p = program_place_prescription(recent + old, reps_target=10, now=NOW)
    assert p["should_increase"] is False
    assert p["suggested_weight"] == 100.0


def test_no_history_first_attempt_starts_empty():
    p = program_place_prescription([], reps_target=10, now=NOW)
    assert p["should_increase"] is False
    assert p["suggested_weight"] == 0.0
    assert p["next_reps"] == 10


def test_mid_session_never_increases_weight():
    p = program_place_prescription(attempt(), reps_target=10, now=NOW,
                                   is_set_target=True)
    assert p["should_increase"] is False and p["suggested_weight"] == 100.0
    assert "mid-session" in p["coaching_message"]


def test_custom_increment_is_honored():
    p = program_place_prescription(attempt(), reps_target=10, now=NOW,
                                   increment=2.5)
    assert p["suggested_weight"] == 102.5
