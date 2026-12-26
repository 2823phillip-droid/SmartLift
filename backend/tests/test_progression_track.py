"""ADR-026: progression-track resolution is derived, never stored twice."""
import enum
import pytest

from track import (
    DEFAULT_TRAINING_STYLE,
    HIIT_TRACK,
    NO_TRACK,
    STRENGTH_TRACK,
    normalize_training_style,
    strength_progression_enabled,
    template_track,
    track_for_session,
)


class FakeRoutineType(str, enum.Enum):
    strength = "strength"
    hiit = "hiit"
    active_rest = "active_rest"


@pytest.mark.parametrize("value,expected", [
    ("strength", "strength"),
    ("hiit", "hiit"),
    ("mixed", "mixed"),
    (None, DEFAULT_TRAINING_STYLE),
    ("", DEFAULT_TRAINING_STYLE),
    ("garbage", DEFAULT_TRAINING_STYLE),
])
def test_normalize_training_style(value, expected):
    assert normalize_training_style(value) == expected


@pytest.mark.parametrize("value,expected", [
    ("strength", STRENGTH_TRACK),
    (FakeRoutineType.strength, STRENGTH_TRACK),
    ("hiit", HIIT_TRACK),
    (FakeRoutineType.hiit, HIIT_TRACK),
    ("active_rest", NO_TRACK),
    (FakeRoutineType.active_rest, NO_TRACK),
    (None, NO_TRACK),
])
def test_template_track(value, expected):
    assert template_track(value) == expected


def test_template_with_a_track_wins_over_user_style():
    """The template decides behavior; a mixed user still gets no phases on HIIT."""
    for style in ("strength", "hiit", "mixed"):
        assert strength_progression_enabled(style, HIIT_TRACK) is False
        assert strength_progression_enabled(style, NO_TRACK) is False
        assert strength_progression_enabled(style, STRENGTH_TRACK) is True


def test_surfaces_without_a_template_use_the_user_style():
    assert strength_progression_enabled("strength") is True
    assert strength_progression_enabled("mixed") is True
    assert strength_progression_enabled("hiit") is False
    assert strength_progression_enabled("garbage") is True


def test_track_for_session_summary():
    assert track_for_session(FakeRoutineType.strength, "mixed") == {
        "template_track": STRENGTH_TRACK,
        "training_style": "mixed",
        "progression_enabled": True,
    }
    assert track_for_session(FakeRoutineType.hiit, "strength") == {
        "template_track": HIIT_TRACK,
        "training_style": "strength",
        "progression_enabled": False,
    }
