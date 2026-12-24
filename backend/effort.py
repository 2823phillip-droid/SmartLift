"""Single source of truth for the 1-10 effort/RPE scale.

The app used to record effort on a 1-5 scale; it switched to 1-10 (the UI's
1-10 effort buttons), but thresholds written for 1-5 survived in rules.py,
progression.py and main.py. All band decisions go through this module.

Canonical bands (non-overlapping for logic):
    easy      1-4
    moderate  5-8
    hard      9-10
"Too easy" (1-3) and "too hard" (10) are messaging-only extremes layered on
top of those bands; nothing in the decision logic depends on them.
"""
from __future__ import annotations

from typing import Optional

EASY = "easy"
MODERATE = "moderate"
HARD = "hard"

EFFORT_MIN = 1
EFFORT_MAX = 10
EASY_MAX = 4
MODERATE_MAX = 8
HARD_MIN = 9
TOO_EASY_MAX = 3
TOO_HARD_MIN = 10

# Neutral stand-in when a set has no effort recorded (was 2 on the 1-5 scale,
# and 0 in the shared analysis helpers, which silently down-weighted those sets).
DEFAULT_EFFORT = 5

# Rule-engine knobs. hard_effort_threshold is used as "effort <= threshold"
# (i.e. not hard), so 8 is the top of the moderate band.
HARD_EFFORT_THRESHOLD = MODERATE_MAX
EASY_EFFORT_THRESHOLD = EASY_MAX


def normalize_effort(value) -> int:
    """Return a valid 1-10 effort; missing/invalid values become neutral."""
    try:
        return max(EFFORT_MIN, min(EFFORT_MAX, int(value)))
    except (TypeError, ValueError):
        return DEFAULT_EFFORT


def effort_band(value) -> Optional[str]:
    """Classify an effort into exactly one band, or None when unknown."""
    if value is None:
        return None
    effort = normalize_effort(value)
    if effort <= EASY_MAX:
        return EASY
    if effort <= MODERATE_MAX:
        return MODERATE
    return HARD


def is_easy(value) -> bool:
    return effort_band(value) == EASY


def is_moderate(value) -> bool:
    return effort_band(value) == MODERATE


def is_hard(value) -> bool:
    return effort_band(value) == HARD


def is_too_easy(value) -> bool:
    return value is not None and normalize_effort(value) <= TOO_EASY_MAX


def is_too_hard(value) -> bool:
    return value is not None and normalize_effort(value) >= TOO_HARD_MIN
