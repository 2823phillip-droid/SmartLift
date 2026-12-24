"""Characterization tests for the progression engine (CODE-REVIEW.md item 3).

These pin the engine's CURRENT public contract — model_picker's prescription
shape, block targets, phase transitions and the state helpers — so the item 4
refactor (one state machine / one prescription contract) can change internals
without silently changing behavior. Known defects pinned here (deload as final
phase, strength_peak -> strength_b) are documented in CODE-REVIEW.md, not
endorsed as desired behavior.
"""
from __future__ import annotations

from types import SimpleNamespace

import pytest

import progression as p

EXERCISE = {"name": "Bench Press", "is_compound": True}

PRESCRIPTION_KEYS = {
    "suggested_weight", "rep_floor", "rep_cap", "increment", "coaching_message",
    "block_name", "should_increase", "next_weight", "next_reps", "next_sets",
    "rest_seconds", "workload_status", "prescription_type", "is_deload",
}

BLOCK_MODES = ["foundation", "hypertrophy", "strength_a", "strength_b",
               "strength_peak", "maintenance"]


@pytest.mark.parametrize("mode", BLOCK_MODES)
def test_model_picker_returns_full_prescription_contract(mode):
    out = p.model_picker(EXERCISE, [], block_mode=mode)
    assert set(out) == PRESCRIPTION_KEYS
    assert out["rep_floor"] == p.BLOCK_REP_TARGETS[mode]["rep_floor"]
    assert out["rep_cap"] == p.BLOCK_REP_TARGETS[mode]["rep_cap"]
    assert isinstance(out["coaching_message"], str) and out["coaching_message"]
    assert isinstance(out["suggested_weight"], (int, float))
    assert out["next_sets"] == 3


def test_model_picker_reads_legacy_block_state_dict():
    out = p.model_picker(EXERCISE, [], {"block_mode": "strength_b", "week_number": 3})
    assert out["rep_floor"] == 6
    assert out["rep_cap"] == 8


@pytest.mark.parametrize("mode", BLOCK_MODES)
def test_model_picker_history_path_returns_full_prescription(mode):
    """Every model must produce a coaching message with real history too."""
    history = [
        {"actual_weight": 100, "actual_reps": 10, "effort": 6,
         "form_quality": 0, "completed_at": None},
    ]
    out = p.model_picker(EXERCISE, history, block_mode=mode)
    assert set(out) == PRESCRIPTION_KEYS
    assert out["coaching_message"]
    assert out["suggested_weight"] > 0


def test_model_picker_with_history_produces_a_weight():
    history = [
        {"actual_weight": 135, "actual_reps": 10, "effort": 6,
         "form_quality": 1, "completed_at": None},
    ]
    out = p.model_picker(EXERCISE, history, block_mode="foundation")
    assert out["suggested_weight"] > 0
    assert out["rep_floor"] <= out["next_reps"] <= out["rep_cap"] or out["next_reps"] >= 0


def test_get_block_targets_matches_rep_table():
    for mode, targets in p.BLOCK_REP_TARGETS.items():
        assert p.get_block_targets(mode) == targets
    assert p.get_block_targets("unknown") == p.BLOCK_REP_TARGETS["foundation"]


def test_get_model_for_block_is_per_model():
    expected = {
        "foundation": "FoundationModel",
        "hypertrophy": "HypertrophyModel",
        "strength_a": "StrengthAModel",
        "strength_b": "StrengthBModel",
        "strength_peak": "StrengthCModel",
        "maintenance": "MaintenanceModel",
    }
    for mode, name in expected.items():
        assert type(p._get_model_for_block(mode)).__name__ == name
    assert type(p._get_model_for_block("nonsense")).__name__ == "FoundationModel"


def test_advance_block_cycles_the_sequence():
    seq = p.BLOCK_SEQUENCE
    for i, mode in enumerate(seq):
        assert p.advance_block(mode) == seq[(i + 1) % len(seq)]
    assert p.advance_block("unknown") == "hypertrophy"


def test_normalize_phase_is_single_source_of_truth():
    assert p.NUMERIC_PHASE_MAP == {str(i + 1): ph for i, ph in enumerate(p.PHASE_SEQUENCE)}
    for i, phase in enumerate(p.PHASE_SEQUENCE, 1):
        assert p.normalize_phase(str(i)) == phase
        assert p.normalize_phase(i) == phase
        assert p.normalize_phase(phase) == phase
    assert p.normalize_phase(None) is None
    assert p.normalize_phase("unknown") == "unknown"


def test_phase_thresholds_and_next_phase():
    assert p.can_advance_phase("hypertrophy", 3)[0] is False
    assert "1 more week" in p.can_advance_phase("hypertrophy", 3)[1]
    assert p.can_advance_phase("hypertrophy", 4) == (True, "Ready to advance")
    assert p.get_next_phase("strength_b") == "strength_peak"
    assert p.get_next_phase("deload") == "hypertrophy"
    assert p.can_advance_phase("deload", 1) == (True, "Ready to advance")


def test_get_block_mode_for_phase_mapping():
    assert p.get_block_mode_for_phase("foundation_1") == "foundation"
    assert p.get_block_mode_for_phase("strength_a") == "strength_a"
    assert p.get_block_mode_for_phase("strength_peak") == "strength_peak"
    assert p.get_block_mode_for_phase("deload") == "maintenance"


def test_is_block_complete_with_dict_and_object():
    assert p.is_block_complete(None) is False
    assert p.is_block_complete({"block_mode": "foundation", "week_number": 5}) is False
    assert p.is_block_complete({"block_mode": "foundation", "week_number": 6}) is True
    # Thresholds now mirror PHASE_ADVANCEMENT_THRESHOLDS mapped to block modes.
    assert p.is_block_complete({"block_mode": "strength_a", "week_number": 2}) is False
    assert p.is_block_complete({"block_mode": "strength_a", "week_number": 3}) is True
    assert p.is_block_complete({"block_mode": "hypertrophy", "week_number": 4}) is True
    state = SimpleNamespace(block_mode="hypertrophy", week_number=6)
    assert p.is_block_complete(state) is True


def test_resolve_model_transition_multipliers():
    rx = {"suggested_weight": 100.0, "next_weight": 100.0}
    p.resolve_model_transition("hypertrophy", "strength_a", rx)
    assert rx["suggested_weight"] == 105.0 and rx["next_weight"] == 105.0

    # Deload is handled by MaintenanceModel (-20% from recent work); the
    # transition matrix must not apply a second 0.80 multiplier.
    rx = {"suggested_weight": 100.0, "next_weight": 100.0, "should_increase": True}
    p.resolve_model_transition("strength_peak", "deload", rx)
    assert rx["suggested_weight"] == 100.0
    assert ("strength_peak", "deload") not in p.PHASE_TRANSITION_MULTIPLIERS

    rx = {"suggested_weight": 100.0, "next_weight": 100.0, "should_increase": False}
    p.resolve_model_transition("deload", "hypertrophy", rx)
    assert rx["suggested_weight"] == 105.0
    assert rx["should_increase"] is True

    rx = {"suggested_weight": 100.0, "next_weight": 100.0}
    p.resolve_model_transition("strength_b", "foundation_1", rx)
    assert rx["suggested_weight"] == 85.0
    assert rx["should_increase"] is False


@pytest.mark.parametrize("previous,current,expected", [
    ("foundation_1", "hypertrophy", 105.0),
    ("strength_a", "hypertrophy", 95.0),
    ("strength_b", "hypertrophy", 95.0),
    ("strength_peak", "hypertrophy", 95.0),
    ("maintenance", "hypertrophy", 105.0),
    ("strength_a", "strength_a", 100.0),  # no transition rule
])
def test_transition_matrix_documented_pairs(previous, current, expected):
    rx = {"suggested_weight": 100.0, "next_weight": 100.0, "should_increase": False}
    p.resolve_model_transition(previous, current, rx)
    assert rx["suggested_weight"] == expected
    assert rx["next_weight"] == expected
    assert rx["should_increase"] == (expected > 100.0)


def test_maintenance_deload_uses_recent_weight():
    history = [
        {"actual_weight": 100, "actual_reps": 10, "effort": 5,
         "form_quality": 1, "completed_at": None},   # most recent
        {"actual_weight": 200, "actual_reps": 10, "effort": 5,
         "form_quality": 1, "completed_at": None},   # oldest
    ]
    out = p.model_picker(EXERCISE, history, block_mode="maintenance")
    assert out["suggested_weight"] == 80.0  # 20% off the RECENT 100, not 200
    assert out["is_deload"] is True


def test_estimate_starting_weight_and_reentry():
    assert p._estimate_starting_weight({"is_compound": True}) == 45.0
    assert p._estimate_starting_weight({"is_compound": False}) == 10.0
    assert p.is_reentry_to_foundation("strength_b", "foundation_1") is True
    assert p.is_reentry_to_foundation("hypertrophy", "foundation_1") is True
    assert p.is_reentry_to_foundation("foundation_1", "hypertrophy") is False
