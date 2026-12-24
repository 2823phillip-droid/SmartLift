"""Regression tests for the 1-10 effort-band cleanup (CODE-REVIEW.md item 4).

Canonical bands: easy 1-4, moderate 5-8, hard 9-10. "Too easy" (1-3) and
"too hard" (10) are messaging-only extremes.
"""
from __future__ import annotations

from datetime import datetime, timezone

import pytest

import effort
import rules
from rules import ProgressionType, RuleInput, SetRecord, compute_prescription


@pytest.mark.parametrize("value,band", [
    (1, effort.EASY), (2, effort.EASY), (3, effort.EASY), (4, effort.EASY),
    (5, effort.MODERATE), (6, effort.MODERATE), (7, effort.MODERATE),
    (8, effort.MODERATE), (9, effort.HARD), (10, effort.HARD),
])
def test_effort_bands_are_non_overlapping(value, band):
    assert effort.effort_band(value) == band
    assert sum([effort.is_easy(value), effort.is_moderate(value),
                effort.is_hard(value)]) == 1


def test_unknown_and_invalid_effort():
    assert effort.effort_band(None) is None
    assert not effort.is_hard(None) and not effort.is_easy(None)
    assert effort.normalize_effort(None) == effort.DEFAULT_EFFORT
    assert effort.normalize_effort(0) == effort.EFFORT_MIN
    assert effort.normalize_effort(99) == effort.EFFORT_MAX
    assert effort.normalize_effort("bad") == effort.DEFAULT_EFFORT


def test_messaging_extremes():
    assert [v for v in range(1, 11) if effort.is_too_easy(v)] == [1, 2, 3]
    assert [v for v in range(1, 11) if effort.is_too_hard(v)] == [10]
    # Extremes are subsets of their bands, never a separate classification.
    assert all(effort.is_easy(v) for v in range(1, 11) if effort.is_too_easy(v))
    assert all(effort.is_hard(v) for v in range(1, 11) if effort.is_too_hard(v))


def test_rule_engine_defaults_use_the_band_boundaries():
    assert rules.RuleInput().hard_effort_threshold == effort.HARD_EFFORT_THRESHOLD == 8
    assert rules.RuleInput().easy_effort_threshold == effort.EASY_EFFORT_THRESHOLD == 4
    assert rules.is_hard is effort.is_hard
    assert rules.is_easy is effort.is_easy


def _prescription(effort_value):
    return compute_prescription(RuleInput(
        history=[SetRecord(
            actual_weight=100, actual_reps=8, effort=effort_value,
            form_quality=0, completed_at=datetime.now(timezone.utc),
        )],
        progression_type=ProgressionType.linear,
    ))


@pytest.mark.parametrize("value", [1, 4, 5, 8, None])
def test_not_hard_effort_progresses(value):
    assert _prescription(value).next_weight > 100


@pytest.mark.parametrize("value", [9, 10])
def test_hard_effort_holds_weight(value):
    assert _prescription(value).next_weight == 100


def test_missing_effort_is_neutral_not_too_easy():
    # Missing effort used to become 0 in the shared analysis helpers, which
    # silently down-weighted those sets by 7x.
    assert effort.normalize_effort(None) == 5
    assert not effort.is_too_easy(None)
