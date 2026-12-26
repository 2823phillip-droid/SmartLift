"""Progression-track resolution (ADR-026, two-track plan step 1).

The template's existing ``type`` column is the authoritative track for a
workout; the user-level ``training_style`` AppSetting is the summary for
surfaces that have no template in view (Home, Settings, Quick Setup). There is
deliberately no ``progression_track`` column, Alembic revision or SQLite guard:
``type`` already carries the value on every existing row.
"""
from typing import Optional

STRENGTH_TRACK = "strength"
HIIT_TRACK = "hiit"
NO_TRACK = "none"

TRAINING_STYLES = (STRENGTH_TRACK, HIIT_TRACK, "mixed")
DEFAULT_TRAINING_STYLE = STRENGTH_TRACK


def normalize_training_style(value: Optional[str]) -> str:
    """Return a valid user-level style, falling back to ``strength``."""
    if value in TRAINING_STYLES:
        return value
    return DEFAULT_TRAINING_STYLE


def template_track(template_type) -> str:
    """Map ``WorkoutTemplate.type`` (enum or str) to a progression track.

    ``active_rest`` and unknown values resolve to ``none``: no prescriptions and
    no phase-clock contribution until a dedicated behavior is designed.
    """
    raw = getattr(template_type, "value", template_type)
    if raw == STRENGTH_TRACK:
        return STRENGTH_TRACK
    if raw == HIIT_TRACK:
        return HIIT_TRACK
    return NO_TRACK


def strength_progression_enabled(style: str, track: Optional[str] = None) -> bool:
    """Server-authoritative flag for phase vocabulary and strength prescriptions.

    With a template in view, only the strength track gets strength progression.
    Without one, strength and mixed styles see phase information; a hiit-only
    user does not. Mixed users therefore see strength-phase information only in
    strength contexts.
    """
    style = normalize_training_style(style)
    if track is not None:
        return track == STRENGTH_TRACK
    return style in (STRENGTH_TRACK, "mixed")


def track_for_session(template_type, style: str) -> dict:
    """Resolve the track for one workout template into a read-side summary."""
    track = template_track(template_type)
    return {
        "template_track": track,
        "training_style": normalize_training_style(style),
        "progression_enabled": strength_progression_enabled(style, track),
    }
