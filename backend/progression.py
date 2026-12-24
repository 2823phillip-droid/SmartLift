"""
progression.py

Deterministic workout-generation algorithms.
Uses slot-based templates for weight training days, with curated exercise pools.
No AI here — this is pure logic that the AI voice layer will wrap later.
"""
from __future__ import annotations

import random
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from exercise_whitelist import _canonical_name, all_canonical_exercises, canonical_display_name
from sqlalchemy import or_
from sqlalchemy.orm import Session

from intake import UserProfile
from models import AppSetting
from effort import is_easy, is_hard, is_too_easy, normalize_effort


# ---------------------------------------------------------------------------
# Exercise classification
# ---------------------------------------------------------------------------

# Keyword → movement pattern mapping
_KEYWORD_MOVEMENT: Dict[str, str] = {
    # Push
    "bench press": "push",
    "incline press": "push",
    "dumbbell press": "push",
    "chest fly": "push",
    "cable fly": "push",
    "overhead press": "push",
    "military press": "push",
    "arnold press": "push",
    "shoulder press": "push",
    "lateral raise": "push",
    "front raise": "push",
    "tricep": "push",
    "skull crusher": "push",
    "tricep pushdown": "push",
    "dip": "push",
    "push up": "push",
    "chest press": "push",
    "pec deck": "push",
    # Pull
    "pull-up": "pull",
    "chin-up": "pull",
    "barbell row": "pull",
    "dumbbell row": "pull",
    "bent over row": "pull",
    "seated row": "pull",
    "lat pulldown": "pull",
    "bicep": "pull",
    "barbell curl": "pull",
    "dumbbell curl": "pull",
    "hammer curl": "pull",
    "preacher curl": "pull",
    "face pull": "pull",
    "rear delt": "push",
    "shrug": "pull",
    "t-bar row": "pull",
    "cable row": "pull",
    "lat raise": "pull",
    "straight arm pulldown": "pull",
    # Plyo / Cardio (must come before squat/lunge so jump squat, etc. match first)
    "burpee": "plyometric",
    "box jump": "plyometric",
    "jump squat": "plyometric",
    "jump lunge": "plyometric",
    "jump rope": "cardio",
    "running": "cardio",
    "cycling": "cardio",
    "rowing": "cardio",
    "elliptical": "cardio",
    "stairmaster": "cardio",
    "battle rope": "cardio",
    "ski erg": "cardio",
    "assault bike": "cardio",
    # Squat
    "squat": "squat",
    "front squat": "squat",
    "goblet squat": "squat",
    "bulgarian split squat": "squat",
    "lunge": "squat",
    "leg press": "squat",
    "leg extension": "squat",
    "leg curl": "squat",
    "leg raise": "squat",
    "hip thrust": "squat",
    "step up": "squat",
    "wall sit": "squat",
    # Hinge
    "deadlift": "hinge",
    "romanian deadlift": "hinge",
    "rdl": "hinge",
    "good morning": "hinge",
    "hip thrust": "hinge",
    "glute bridge": "hinge",
    "kettlebell swing": "hinge",
    "back extension": "hinge",
    "hip abduction": "hinge",
    "calf raise": "hinge",
    "seated calf raise": "hinge",
    # Carry / Core
    "plank": "core",
    "crunch": "core",
    "sit-up": "core",
    "russian twist": "core",
    "mountain climber": "core",
    "ab wheel": "core",
    "hanging leg raise": "core",
    "flutter kick": "core",
    "dead bug": "core",
    "pallof press": "core",
    "farmer walk": "carry",
    "farmers walk": "carry",
    "suitcase carry": "carry",
    # Yoga / Mobility
    "downward dog": "mobility",
    "warrior": "mobility",
    "sun salutation": "mobility",
    "cat cow": "mobility",
    "pigeon": "mobility",
    "hamstring stretch": "mobility",
    "hip flexor stretch": "mobility",
    "child pose": "mobility",
    "cobra": "mobility",
    "bridge": "mobility",
    "tree pose": "mobility",
    # Isometric
    "wall sit": "isometric",
    "plank": "isometric",
    "side plank": "isometric",
    "glute bridge hold": "isometric",
    "hollow body": "isometric",
    "l-sit": "isometric",
    "handstand": "isometric",
}

# Specific movement patterns (checked before broad patterns)
_KEYWORD_MOVEMENT_SPECIFIC: Dict[str, str] = {
    # Push - Flat
    "bench press": "push_flat",
    "chest press": "push_flat",
    "flat bench": "push_flat",
    # Push - Incline
    "incline press": "push_incline",
    "incline bench": "push_incline",
    # Push - Vertical / Overhead
    "overhead press": "push_vertical",
    "military press": "push_vertical",
    "arnold press": "push_vertical",
    "shoulder press": "push_vertical",
    # Push - Isolation (chest)
    "chest fly": "push_isolation",
    "cable fly": "push_isolation",
    "pec deck": "push_isolation",
    # Push - Isolation (tricep)
    "tricep pushdown": "tricep_isolation",
    "tricep extension": "tricep_isolation",
    "skull crusher": "tricep_isolation",
    "tricep": "tricep_isolation",
    "close-grip bench press": "tricep_compound",
    "jm bench press": "tricep_compound",
    # Push - Isolation (shoulder)
    "lateral raise": "shoulder_lateral",
    "front raise": "shoulder_front",
    "rear delt": "shoulder_rear",
    "rear delt raise": "shoulder_rear",
    "rear delt row": "shoulder_rear",
    "face pull": "shoulder_rear",
    # Push - Compound
    "dip": "tricep_compound",
    "push up": "push_compound",
    # Pull - Vertical
    "pull-up": "pull_vertical",
    "chin-up": "pull_vertical",
    "lat pulldown": "pull_vertical",
    "straight arm pulldown": "pull_vertical",
    "close-grip pulldown": "pull_vertical",
    "underhand pulldown": "pull_vertical",
    # Pull - Horizontal
    "barbell row": "pull_horizontal",
    "dumbbell row": "pull_horizontal",
    "bent over row": "pull_horizontal",
    "seated row": "pull_horizontal",
    "t-bar row": "pull_horizontal",
    "cable row": "pull_horizontal",
    "pendlay row": "pull_horizontal",
    "incline row": "pull_horizontal",
    # Pull - Isolation
    "bicep": "bicep_isolation",
    "barbell curl": "bicep_isolation",
    "dumbbell curl": "bicep_isolation",
    "hammer curl": "bicep_isolation",
    "preacher curl": "bicep_isolation",
    "concentration curl": "bicep_isolation",
    "shrug": "trap_upper_back",
    "upright row": "trap_upper_back",
    "wide-grip upright row": "trap_upper_back",
    # Squat
    "squat": "squat",
    "front squat": "squat",
    "goblet squat": "squat",
    "bulgarian split squat": "squat",
    "lunge": "squat",
    "leg press": "squat",
    "leg extension": "leg_quad",
    "step up": "squat",
    "split squat": "squat",
    "hack squat": "squat",
    # Hinge
    "deadlift": "hinge",
    "romanian deadlift": "hinge",
    "rdl": "hinge",
    "good morning": "hinge",
    "hip thrust": "hinge",
    "glute bridge": "hinge",
    "kettlebell swing": "hinge",
    "back extension": "hinge",
    "stiff leg deadlift": "hinge",
    "straight leg deadlift": "hinge",
    "sumo deadlift": "hinge",
    "single leg deadlift": "hinge",
    "bent-over hip extension": "hinge",
    # Leg - Calf
    "calf raise": "leg_calf",
    "seated calf raise": "leg_calf",
    "standing calf raise": "leg_calf",
    "rocking leg calf raise": "leg_calf",
    # Leg - Hamstring
    "leg curl": "leg_hamstring",
    "lying leg curl": "leg_hamstring",
    "seated leg curl": "leg_hamstring",
    "inverse leg curl": "leg_hamstring",
    # Core
    "plank": "core",
    "crunch": "core",
    "sit-up": "core",
    "russian twist": "core",
    "mountain climber": "core",
    "ab wheel": "core",
    "hanging leg raise": "core",
    "leg raise": "core",
    "rollerout": "core",
    "side bend": "core",
    "twist": "core",
    "jack knife": "core",
    # Carry
    "farmer walk": "carry",
    "farmers walk": "carry",
    "suitcase carry": "carry",
    # Cardio
    "jump rope": "cardio",
    "running": "cardio",
    "cycling": "cardio",
    "rowing": "cardio",
    "elliptical": "cardio",
    "stairmaster": "cardio",
    "battle rope": "cardio",
    "ski erg": "cardio",
    "assault bike": "cardio",
    # Plyo
    "burpee": "plyometric",
    "box jump": "plyometric",
    "jump squat": "plyometric",
    "jump lunge": "plyometric",
}

# Keyword → modality fitness ranking
_KEYWORD_MODALITY: Dict[str, float] = {
    # Powerlifting keywords
    "powerlift": 0.95,
    " squat": 0.9,
    "bench press": 0.9,
    "deadlift": 0.9,
    " competition": 0.85,
    " 1rm": 0.9,
    "max effort": 0.85,
    # Bodybuilding
    "curl": 0.8,
    "fly": 0.8,
    "raise": 0.75,
    "extension": 0.75,
    "pec": 0.8,
    "bicep": 0.8,
    "tricep": 0.8,
    "lateral raise": 0.8,
    "front raise": 0.8,
    "shrug": 0.75,
    "calf": 0.75,
    "isolation": 0.85,
    # HIIT
    "burpee": 0.95,
    "box jump": 0.9,
    "jump squat": 0.9,
    "jump lunge": 0.9,
    "mountain climber": 0.9,
    "battle rope": 0.9,
    "assault bike": 0.9,
    "sprint": 0.85,
    "interval": 0.85,
    "hiit": 0.95,
    "tabata": 0.95,
    "emom": 0.9,
    "amrap": 0.9,
    # Calisthenics
    "pull-up": 0.9,
    "chin-up": 0.9,
    "dip": 0.9,
    "push up": 0.85,
    "muscle up": 0.9,
    "handstand": 0.85,
    "l-sit": 0.85,
    "pistol squat": 0.85,
    "planche": 0.9,
    "front lever": 0.9,
    "back lever": 0.9,
    "bodyweight": 0.7,
    "calisthenics": 0.95,
    # Yoga / Mobility
    "yoga": 0.95,
    "downward dog": 0.9,
    "warrior": 0.9,
    "sun salutation": 0.9,
    "cat cow": 0.9,
    "pigeon": 0.9,
    "hamstring stretch": 0.85,
    "hip flexor stretch": 0.85,
    "child pose": 0.85,
    "cobra": 0.85,
    "tree pose": 0.85,
    "bridge": 0.85,
    "mobility": 0.8,
    "flexibility": 0.8,
    "flow": 0.75,
    "hold": 0.7,
    # Cardio
    "run": 0.9,
    "jog": 0.9,
    "sprint": 0.85,
    "walk": 0.85,
    "cycling": 0.85,
    "spinning": 0.85,
    "rowing": 0.85,
    "elliptical": 0.8,
    "stairmaster": 0.85,
    "step": 0.75,
    "jump rope": 0.9,
    "cardio": 0.9,
    "hiit": 0.85,
    "zone": 0.7,
    "heart rate": 0.7,
}

# Keyword → difficulty
_KEYWORD_DIFFICULTY: Dict[str, str] = {
    "beginner": "beginner",
    "easy": "beginner",
    "basic": "beginner",
    "incline": "beginner",
    "assisted": "beginner",
    "kneeling": "beginner",
    "intermediate": "intermediate",
    "advanced": "advanced",
    "weighted": "advanced",
    "weighted pull-up": "advanced",
    "weighted dip": "advanced",
    "pistol": "advanced",
    "planche": "advanced",
    "front lever": "advanced",
    "back lever": "advanced",
    "muscle up": "advanced",
    "handstand": "advanced",
    "one arm": "advanced",
}

# Compound-first ordering within a movement bucket
_COMPOUND_RANK: Dict[str, int] = {
    "bench press": 1,
    "incline press": 2,
    "overhead press": 1,
    "barbell row": 1,
    "pull-up": 1,
    "squat": 1,
    "deadlift": 1,
    "leg press": 2,
    "dumbbell press": 2,
    "dumbbell row": 2,
    "lat pulldown": 2,
    "seated row": 2,
    "chest fly": 3,
    "lateral raise": 3,
    "bicep curl": 3,
    "tricep pushdown": 3,
    "leg extension": 3,
    "leg curl": 3,
    "calf raise": 3,
}

# Parent movement mapping for broad slot compatibility
_PARENT_MOVEMENT: Dict[str, str] = {
    "push_flat": "push",
    "push_incline": "push",
    "push_vertical": "push",
    "push_isolation": "push",
    "push_compound": "push",
    "tricep_compound": "push",
    "tricep_isolation": "push",
    "shoulder_lateral": "push",
    "shoulder_rear": "push",
    "shoulder_front": "push",
    "pull_vertical": "pull",
    "pull_horizontal": "pull",
    "bicep_isolation": "pull",
    "trap_upper_back": "pull",
    "leg_quad": "squat",
    "leg_hamstring": "hinge",
    "leg_calf": "hinge",
}


def _movement_matches(slot_movements: List[str], exercise_movement: str) -> bool:
    """Check if exercise movement matches slot, including parent movement fallback."""
    if exercise_movement in slot_movements:
        return True
    parent = _PARENT_MOVEMENT.get(exercise_movement)
    if parent and parent in slot_movements:
        return True
    return False


# ---------------------------------------------------------------------------
# Exercise classification
# ---------------------------------------------------------------------------
def _classify_exercise(ex: Any, profile: Optional[UserProfile] = None) -> Dict[str, Any]:
    name_lower = (ex.name or "").lower()
    equipment_lower = (ex.equipment or "").lower()
    muscle = ex.muscle_group or ""

    movement = "core"
    modality_score = 0.5
    difficulty = "intermediate"
    compound_rank = 99

    # Movement pattern from specific keywords first, then broad fallback
    found_specific = False
    for kw, mvm in _KEYWORD_MOVEMENT_SPECIFIC.items():
        if kw in name_lower:
            movement = mvm
            found_specific = True
            break
    if not found_specific:
        for kw, mvm in _KEYWORD_MOVEMENT.items():
            if kw in name_lower:
                movement = mvm
                break

    # Modality fitness
    best_score = 0.0
    best_modality = "weight_training"
    for kw, score in _KEYWORD_MODALITY.items():
        if kw in name_lower or kw in equipment_lower:
            if score > best_score:
                best_score = score
                if "hiit" in kw or "tabata" in kw or "emom" in kw or "amrap" in kw:
                    best_modality = "hiit"
                elif "yoga" in kw or "mobility" in kw or "stretch" in kw or "flexibility" in kw or "flow" in kw or "hold" in kw:
                    best_modality = "yoga"
                elif "calisthenics" in kw or "pull-up" in kw or "chin-up" in kw or "dip" in kw or "push up" in kw or "muscle up" in kw or "handstand" in kw or "l-sit" in kw or "pistol" in kw or "planche" in kw or "lever" in kw:
                    best_modality = "calisthenics"
                elif "cardio" in kw or "run" in kw or "jog" in kw or "cycle" in kw or "row" in kw or "elliptical" in kw or "stair" in kw or "jump rope" in kw or "sprint" in kw or "walk" in kw or "zone" in kw or "heart rate" in kw:
                    best_modality = "cardio"
                elif "powerlift" in kw or " squat" in kw or "bench press" in kw or "deadlift" in kw or " 1rm" in kw or "max effort" in kw or " competition" in kw:
                    best_modality = "powerlifting"
                elif "curl" in kw or "fly" in kw or "raise" in kw or "extension" in kw or "pec" in kw or "bicep" in kw or "tricep" in kw or "isolation" in kw:
                    best_modality = "bodybuilding"
    modality_score = best_score

    # Difficulty
    for kw, diff in _KEYWORD_DIFFICULTY.items():
        if kw in name_lower:
            difficulty = diff
            break

    # Compound rank — prefer canonical tier when available
    _canon_hit = _canonical_name(ex.name)
    if _canon_hit and _canon_hit.tier <= 4:
        compound_rank = _canon_hit.tier
    else:
        for kw, rank in _COMPOUND_RANK.items():
            if kw in name_lower:
                compound_rank = rank
                break
        if compound_rank == 99 and movement in {"push", "pull", "squat", "hinge"}:
            compound_rank = 2
        if compound_rank == 99:
            compound_rank = 3

    # Profile-aware rank adjustments
    rank_adjust = 0
    if profile:
        # Beginners get a slight penalty on advanced-feeling exercises
        if profile.experience == "beginner":
            for adv_kw in {"weighted", "one arm", "planche", "front lever", "back lever", "muscle up", "pistol"}:
                if adv_kw in name_lower:
                    rank_adjust += 1
                    break
        # Soft limitation penalties (hard exclusions already in _filter_exercises)
        for lim in (profile.limitations or []):
            if lim == "shoulder" and any(k in name_lower for k in {"overhead", "behind neck", "press"}):
                rank_adjust += 1
            elif lim == "knee" and any(k in name_lower for k in {"deep squat", "lunge", "split squat"}):
                rank_adjust += 1
            elif lim == "back" and any(k in name_lower for k in {"bent over", "deadlift", "good morning"}):
                rank_adjust += 1

    compound_rank = max(1, compound_rank + rank_adjust)

    return {
        "movement": movement,
        "modality_fit": best_modality,
        "modality_score": modality_score,
        "difficulty": difficulty,
        "compound_rank": compound_rank,
        "muscle_group": muscle,
        "equipment": ex.equipment,
        "gif_url": getattr(ex, "gif_url", None),
        "image_url": getattr(ex, "image_url", None),
    }


def _exercise_to_dict(ex: Any, sets_target: int, reps_target: int, rest_seconds: int, order: int, progression_type: str = "linear", slot_type: str = "lift", profile: Optional[UserProfile] = None) -> dict:
    meta = _classify_exercise(ex, profile)
    # Use canonical display name when matched (proper capitalization + classification),
    # otherwise title-case the raw DB name.
    display_name = canonical_display_name(getattr(ex, "exercise_db_id", None))
    if not display_name:
        display_name = ex.name
    if display_name == ex.name and ex.name and ex.name == ex.name.lower():
        display_name = ex.name.title()
    result = {
        "name": display_name,
        "muscle_group": ex.muscle_group,
        "equipment": ex.equipment,
        "sets_target": sets_target,
        "reps_target": reps_target,
        "start_weight": 0.0,
        "rest_seconds": rest_seconds,
        "order": order,
        "notes": None,
        "gif_url": meta["gif_url"],
        "image_url": meta["image_url"],
        "video_url": None,
        "movement_pattern": meta["movement"],
        "modality_fit": meta["modality_fit"],
        "difficulty": meta["difficulty"],
        "compound_rank": meta["compound_rank"],
        "progression_type": progression_type,
        "exercise_library_id": ex.id,
        "slot_type": slot_type,
    }
    return result


# ---------------------------------------------------------------------------
# Universal exercise filtering rules
# ---------------------------------------------------------------------------

_HEAVY_COMPOUND_EXCLUDE_PATTERNS = [
    "one arm", "one handed", "reverse", "reverse grip", "guillotine", "bosu", "stability ball",
    "weighted ", "incline scapula", "plyo", "clap ", "drop ", "deep push",
    "archer", "korean dip", "depth jump",
]
_HEAVY_COMPOUND_EXCLUDE_EQUIPMENT = {
    "band", "cable", "body weight", "leverage machine",
    "stability ball", "bosu ball", "weighted",
}


def _is_heavy_compound_slot(slot: SlotSpec) -> bool:
    """True if this slot is a tier 1-2 compound with barbell/smith/dumbbell preference."""
    return (
        slot.tier_range == (1, 2)
        and slot.movements in (["push"], ["pull"], ["squat"], ["hinge"])
        and slot.equipment in ("barbell", "smith machine", "dumbbell")
    )


def _adjust_slots_for_equipment(template: DayTemplate, profile: UserProfile) -> DayTemplate:
    """Adjust slot equipment preferences based on user's gym type."""
    if profile.equipment in ("planet_fitness", "home_gym_basic", "bodyweight_only"):
        fallback_eq = {
            "planet_fitness": "smith machine",
            "home_gym_basic": "dumbbell",
            "bodyweight_only": "body weight",
        }[profile.equipment]
        new_slots = []
        for slot in template.slots:
            # Heavy compound slots (tier 1-2): map barbell/None to gym fallback
            if slot.tier_range == (1, 2) and slot.equipment in ("barbell", None):
                new_slots.append(SlotSpec(
                    slot.slot_id, slot.label, slot.movements, slot.tier_range,
                    fallback_eq, slot.count, slot.sets_range, slot.reps_range,
                    slot.rest_seconds, slot.muscle_groups, slot.slot_type
                ))
            else:
                new_slots.append(slot)
        return DayTemplate(template.name, template.description, new_slots)
    return template


def _passes_heavy_compound_filter(ex: Any, meta: Dict[str, Any], profile: Optional[UserProfile] = None) -> bool:
    """Universal filter: only clean, standard free-weight compounds."""
    name_lower = ex.name.lower()
    # Exclude by pattern
    for pattern in _HEAVY_COMPOUND_EXCLUDE_PATTERNS:
        if pattern in name_lower:
            return False
    # Exclude by equipment class (allow bodyweight for bodyweight_only/home_gym_basic)
    eq = (ex.equipment or "").lower()
    if profile and profile.equipment in ("bodyweight_only", "home_gym_basic") and eq == "body weight":
        return True
    for bad_eq in _HEAVY_COMPOUND_EXCLUDE_EQUIPMENT:
        if bad_eq == eq or bad_eq in eq:
            return False
    return True


_SECOND_COMPOUND_EXCLUDE_EQUIPMENT = {
    "body weight", "leverage machine", "smith machine",
    "stability ball", "bosu ball", "cable", "band", "weighted",
}

# Per-gym-type equipment allowlists. None means no restriction.
_EQUIPMENT_ALLOWED: Dict[str, Optional[set]] = {
    "full_gym": None,
    "planet_fitness": {
        "smith machine", "machine", "dumbbell", "cable", "body weight",
        "assisted", "resistance band", "kettlebell",
    },
    "home_gym_basic": {
        "body weight", "dumbbell", "resistance band", "band", "kettlebell",
    },
    "bodyweight_only": {"body weight"},
}


def _passes_second_compound_filter(ex: Any, meta: Dict[str, Any], profile: Optional[UserProfile] = None) -> bool:
    """Second compound: barbell or dumbbell, no machines or bodyweight."""
    name_lower = ex.name.lower()
    for pattern in _HEAVY_COMPOUND_EXCLUDE_PATTERNS:
        if pattern in name_lower:
            return False
    eq = (ex.equipment or "").lower()
    if profile and profile.equipment in ("bodyweight_only", "home_gym_basic") and eq == "body weight":
        return True
    for bad_eq in _SECOND_COMPOUND_EXCLUDE_EQUIPMENT:
        if bad_eq == eq or bad_eq in eq:
            return False
    return True


_HIIT_PATTERNS = [
    "burpee", "sprint", "jump", "plyo", "hiit", "interval",
    "mountain climber", "battle rope", "kettlebell swing",
    "box jump", "tuck jump", "split jump",
]


def _is_hiit_exercise(ex: Any) -> bool:
    """True if this exercise looks like a HIIT/cardio burst movement."""
    name_lower = ex.name.lower()
    return any(pattern in name_lower for pattern in _HIIT_PATTERNS)


_STEADY_STATE_KEYWORDS = [
    "run", "jog", "walk", "bike", "bicycle", "elliptical", "stair",
    "step", "row", "swim", "ski", "cardio", "aerobic",
]

def _is_steady_state_cardio(ex: Any) -> bool:
    """True if this looks like steady-state endurance cardio (not HIIT)."""
    cat = (getattr(ex, "category", "") or "").lower()
    if cat == "cardio":
        if _is_hiit_exercise(ex):
            return False
        name_lower = ex.name.lower()
        return any(kw in name_lower for kw in _STEADY_STATE_KEYWORDS)
    # Fallback: keyword-based when DB category is missing
    if _is_hiit_exercise(ex):
        return False
    name_lower = ex.name.lower()
    return any(kw in name_lower for kw in _STEADY_STATE_KEYWORDS)


def _is_walking_cardio(ex: Any) -> bool:
    """True if this looks like a walking-focused cardio exercise."""
    cat = (getattr(ex, "category", "") or "").lower()
    if cat == "cardio":
        if _is_hiit_exercise(ex):
            return False
        return "walk" in ex.name.lower()
    # Fallback: keyword-based when DB category is missing
    if _is_hiit_exercise(ex):
        return False
    return "walk" in ex.name.lower()


def _is_running_cardio(ex: Any) -> bool:
    """True if this looks like a running-focused cardio exercise."""
    cat = (getattr(ex, "category", "") or "").lower()
    if cat == "cardio":
        if _is_hiit_exercise(ex):
            return False
        name_lower = ex.name.lower()
        return "run" in name_lower or "jog" in name_lower or "sprint" in name_lower
    # Fallback: keyword-based when DB category is missing
    if _is_hiit_exercise(ex):
        return False
    name_lower = ex.name.lower()
    return "run" in name_lower or "jog" in name_lower or "sprint" in name_lower


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

_equipment_map = {
    "bodyweight_only": ["body weight"],
    "dumbbells": ["dumbbell"],
    "barbell": ["barbell"],
    "machines": ["machine", "cable"],
    "resistance_bands": ["band"],
    "full_gym": ["barbell", "dumbbell", "machine", "cable", "body weight", "band", "smith machine"],
    "planet_fitness": ["smith machine", "dumbbell", "machine", "cable", "body weight", "band"],
    "home_gym_basic": ["dumbbell", "body weight", "band"],
}

_muscle_group_aliases = {
    "legs": {"legs", "upper legs", "lower legs", "quads", "hamstrings", "glutes", "hips"},
    "calves": {"calves", "lower legs", "calves"},
    "core": {"core", "waist", "abs", "abdominals", "obliques"},
    "triceps": {"triceps", "upper arms", "arms"},
    "biceps": {"biceps", "upper arms", "arms", "lower arms"},
    "shoulders": {"shoulders", "delts", "deltoids", "upper back"},
    "back": {"back", "upper back", "lats", "latissimus", "rhomboids", "traps", "trapezius"},
    "chest": {"chest", "pecs", "pectorals", "upper chest", "lower chest"},
}

_limitation_excludes = {
    "shoulder_issues": ["overhead press", "upright row", "arnold press", "military press", "shoulder press"],
    "knee_issues": ["squat", "lunge", "leg press", "leg extension", "leg curl", "deadlift"],
    "back_issues": ["deadlift", "barbell row", "t-bar row", "romanian deadlift", "bent over row"],
    "wrist_issues": ["bench press", "bicep curl", "skull crusher", "tricep pushdown"],
    "limited_mobility": [],
    "high_impact_aversion": ["jump", "burpee", "lunge", "running"],
}

_goal_volume = {
    "strength": (3, 5, 3, 6),
    "hypertrophy": (3, 4, 8, 12),
    "endurance": (2, 3, 12, 20),
    "weight_loss": (3, 4, 10, 15),
    "mobility": (2, 3, 8, 12),
    "general_fitness": (2, 3, 8, 12),
    "foundation": (2, 3, 8, 12),
    "deload": (2, 3, 8, 12),  # same rep range but half the sets
}

# Phase rotation definitions
_PHASE_ORDER = ["foundation", "strength", "hypertrophy", "deload"]
_PHASE_MIN_WEEKS = {
    "foundation": 2,
    "strength": 4,
    "hypertrophy": 4,
    "deload": 1,
}
_PHASE_GOAL = {
    "foundation": "general_fitness",
    "strength": "strength",
    "hypertrophy": "hypertrophy",
    "deload": "general_fitness",
}

# Experience → default progression type
_EXPERIENCE_PROGRESSION: Dict[str, str] = {
    "beginner": "linear",
    "intermediate": "double",
    "advanced": "percentage",
}

_focus_labels = {
    "full_body": "Full Body",
    "upper_lower_split": "Upper/Lower Split",
    "push_pull_legs": "Push/Pull/Legs",
    "cardio": "Cardio",
}

_modality_labels = {
    "traditional_weight_training": "Traditional Weight Training",
    "powerlifting": "Powerlifting",
    "bodybuilding": "Bodybuilding",
    "hiit": "HIIT",
    "cardio": "Cardio",
}


def _map_equipment(equipment_key: str) -> List[str]:
    return _equipment_map.get(equipment_key, [])


def _filter_exercises(db: Session, equipment_key: str, limitations: List[str], focus: str):
    """Returns (filtered_list, lower_split_list) where lower_split_list is only used by upper_lower_split."""
    allowed_equips = _map_equipment(equipment_key)
    from models import ExerciseLibrary
    q = db.query(ExerciseLibrary)

    if allowed_equips:
        # For full_gym and planet_fitness, exclude bodyweight exercises
        # since the user has weights/machines. Home gym and bodyweight-only keep them.
        # Exception: cardio exercises are allowed regardless of equipment because
        # running, walking, biking don't need weights.
        if equipment_key in ("full_gym", "planet_fitness"):
            conditions = []
            cardio_condition = ExerciseLibrary.category == "cardio"
            for ae in allowed_equips:
                if ae != "body weight":
                    conditions.append(ExerciseLibrary.equipment.ilike(f"%{ae}%"))
            if conditions:
                q = q.filter(or_(cardio_condition, *conditions))
        else:
            conditions = []
            for ae in allowed_equips:
                conditions.append(ExerciseLibrary.equipment.ilike(f"%{ae}%"))
            q = q.filter(or_(*conditions))

    exercises = q.all()
    excluded_names = set()
    for lim in limitations:
        for keyword in _limitation_excludes.get(lim, []):
            excluded_names.add(keyword.lower())

    # Apply limitation exclusions
    filtered = [e for e in exercises if not any(kw in e.name.lower() for kw in excluded_names)]

    # Match canonical whitelist for tier tagging and display names
    for ex in filtered:
        canon = _canonical_name(str(ex.name))
        if canon:
            ex._canonical_tier = canon.tier
            ex._canonical_name = canon.name
            ex._automated = canon.automated
        else:
            ex._automated = False  # Non-canonical exercises excluded from automated

    # Filter to automated-only exercises
    filtered = [e for e in filtered if getattr(e, "_automated", False)]

    # Return equipment-matching exercises; split only for upper_lower_split
    if focus == "upper_lower_split":
        upper = [e for e in filtered if (e.muscle_group or "").lower() in {
            "chest", "back", "shoulders", "biceps", "triceps", "upper arms", "lower arms"
        }]
        lower = [e for e in filtered if (e.muscle_group or "").lower() in {
            "legs", "upper legs", "lower legs", "calves", "core", "waist"
        }]
        return upper, lower

    return filtered, []


def _seed(profile: UserProfile) -> random.Random:
    base = f"{profile.focus}-{profile.days_per_week}-{profile.experience}-{profile.modality}-{profile.equipment}"
    return random.Random(hash(base) % 10000)


# ---------------------------------------------------------------------------
# Slot-based template system
# ---------------------------------------------------------------------------

@dataclass
class SlotSpec:
    """Defines one exercise slot within a day template."""
    slot_id: str
    label: str
    movements: List[str]          # e.g., ["push"]
    tier_range: Tuple[int, int]   # (min_tier, max_tier)
    equipment: Optional[str] = None  # preferred equipment class
    count: int = 1                # how many exercises to pick for this slot
    sets_range: Tuple[int, int] = (3, 4)
    reps_range: Tuple[int, int] = (8, 12)
    rest_seconds: int = 75
    muscle_groups: Optional[List[str]] = None  # e.g., ["shoulders"] to narrow selection
    slot_type: str = "lift"       # "lift" | "cardio" | "hiit" | "warmup"
    preferred_exercises: List[str] = field(default_factory=list)  # canonical names in preference order; empty = legacy dynamic selection


@dataclass
class DayTemplate:
    """A pre-built workout day template with slots."""
    name: str
    description: str
    slots: List[SlotSpec]


def _compose_day_template(
    name: str,
    description: str,
    *parts: Any,
) -> DayTemplate:
    """Compose a day template from body-part templates, taking up to N slots from each.

    parts: (template, max_slots[, skip=0]) — skip leading slots from each template.
    """
    slots: List[SlotSpec] = []
    for item in parts:
        template = item[0]
        max_slots = item[1]
        skip = item[2] if len(item) > 2 else 0
        slots.extend(template.slots[skip:skip + max_slots])
    return DayTemplate(name=name, description=description, slots=slots)


# ---------------------------------------------------------------------------
# Day templates
# ---------------------------------------------------------------------------

_CHEST_DAY = DayTemplate(
    name="Chest Day",
    description="Flat press + incline + chest isolation + tricep work",
    slots=[
        SlotSpec("chest_flat_1", "Chest Compound (flat)", ["push_flat"], (1, 2), "barbell", 1, (4, 5), (6, 8), 150, preferred_exercises=["barbell bench press"]),
        SlotSpec("chest_incline_1", "Chest Compound (incline)", ["push_incline"], (1, 2), "dumbbell", 1, (3, 4), (8, 10), 120, preferred_exercises=["barbell incline bench press", "dumbbell incline press on exercise ball"]),
        SlotSpec("chest_flat_dumbbell", "Chest Compound (flat dumbbell)", ["push_flat"], (1, 2), "dumbbell", 1, (3, 4), (8, 10), 90, preferred_exercises=["dumbbell bench press", "dumbbell neutral grip bench press"]),
        SlotSpec("chest_isolation_1", "Chest Isolation", ["push_isolation"], (2, 3), None, 1, (3, 4), (10, 12), 90, preferred_exercises=["cable low fly", "dumbbell fly", "lever seated fly"]),
        SlotSpec("tricep_compound_1", "Tricep Compound", ["tricep_compound"], (1, 2), None, 1, (3, 4), (8, 10), 90, preferred_exercises=["chest dip (on dip-pull-up cage)", "assisted chest dip (kneeling)"]),
        SlotSpec("tricep_isolation_1", "Tricep Isolation", ["tricep_isolation"], (2, 3), None, 1, (3, 4), (12, 15), 60, preferred_exercises=["cable pushdown (with rope attachment)", "cable pushdown (with rope attachment)"]),
    ],
)

_BACK_DAY = DayTemplate(
    name="Back Day",
    description="Deadlift + vertical pull + horizontal pull + row + bicep work",
    slots=[
        SlotSpec("hinge_1", "Hinge / Deadlift", ["hinge"], (1, 2), None, 1, (4, 5), (6, 8), 150, preferred_exercises=["barbell deadlift", "barbell straight leg deadlift"]),
        SlotSpec("pull_vertical_1", "Vertical Pull", ["pull_vertical"], (1, 2), "cable", 1, (4, 5), (6, 8), 150, preferred_exercises=["twin handle parallel grip lat pulldown", "cable lat pulldown full range of motion"]),
        SlotSpec("pull_horizontal_1", "Horizontal Pull", ["pull_horizontal"], (1, 2), None, 1, (3, 4), (8, 10), 120, preferred_exercises=["barbell bent over row", "lever seated row", "cable seated row"]),
        SlotSpec("straight_arm_1", "Straight Arm Pulldown", ["pull_vertical"], (2, 3), None, 1, (3, 4), (10, 12), 90, preferred_exercises=["cable straight arm pulldown (with rope)", "cable straight arm pulldown (with rope)"]),
        SlotSpec("bicep_isolation_1", "Bicep Isolation", ["bicep_isolation"], (2, 3), None, 1, (3, 4), (12, 15), 60, preferred_exercises=["dumbbell hammer curl", "dumbbell biceps curl", "barbell curl"]),
    ],
)

_LEG_DAY = DayTemplate(
    name="Leg Day",
    description="Squat + quad accessory + hamstring accessory + leg press + core",
    slots=[
        SlotSpec("primary_squat_1", "Primary Squat", ["squat"], (1, 2), "barbell", 1, (4, 5), (6, 8), 150, preferred_exercises=["barbell squat (on knees)", "barbell front squat"]),
        SlotSpec("leg_quad_1", "Quad Accessory", ["leg_quad"], (2, 3), "machine", 1, (3, 4), (10, 12), 90, preferred_exercises=["lever leg extension", "resistance band leg extension"]),
        SlotSpec("leg_hamstring_1", "Hamstring Accessory", ["leg_hamstring"], (2, 3), "machine", 1, (3, 4), (10, 12), 90, preferred_exercises=["lever lying leg curl", "lever seated leg curl"]),
        SlotSpec("leg_press_1", "Leg Press", ["squat"], (2, 3), "machine", 1, (3, 4), (10, 12), 90, preferred_exercises=["sled 45° leg press (side pov)", "lever alternate leg press"]),
        SlotSpec("core_1", "Core", ["core"], (1, 2), None, 1, (3, 4), (12, 20), 60, preferred_exercises=["lever seated crunch (chest pad)", "cable seated crunch"]),
    ],
)

_SHOULDER_DAY = DayTemplate(
    name="Shoulder Day",
    description="Overhead press + dumbbell press + front raise + lateral raise + upright row",
    slots=[
        SlotSpec("overhead_press_1", "Overhead Press", ["push_vertical"], (1, 2), "barbell", 1, (4, 5), (6, 8), 150, preferred_exercises=["barbell seated overhead press", "dumbbell seated shoulder press (parallel grip)"]),
        SlotSpec("dumbbell_shoulder_press", "Dumbbell Shoulder Press", ["push_vertical"], (1, 2), "dumbbell", 1, (3, 4), (8, 10), 90, preferred_exercises=["dumbbell seated shoulder press (parallel grip)", "dumbbell bench seated press"]),
        SlotSpec("front_delt_1", "Front Delt", ["shoulder_front"], (2, 3), "dumbbell", 1, (3, 4), (10, 12), 75, preferred_exercises=["dumbbell front raise", "barbell front raise"]),
        SlotSpec("lateral_raise_1", "Lateral Raise", ["shoulder_lateral"], (2, 3), "dumbbell", 1, (3, 4), (10, 12), 75, preferred_exercises=["dumbbell lateral raise", "cable lateral raise"]),
        SlotSpec("trap_accessory_1", "Trap / Upper Back", ["trap_upper_back"], (2, 3), None, 1, (3, 4), (10, 12), 75, preferred_exercises=["barbell upright row", "dumbbell upright row"]),
    ],
)

_ARM_DAY = DayTemplate(
    name="Arm Day",
    description="Triceps + biceps",
    slots=[
        SlotSpec("tricep_compound_2", "Tricep Compound", ["tricep_compound"], (1, 2), None, 1, (3, 4), (8, 10), 90, preferred_exercises=["chest dip (on dip-pull-up cage)", "barbell lying close-grip press"]),
        SlotSpec("tricep_isolation_2", "Tricep Isolation", ["tricep_isolation"], (2, 3), None, 1, (3, 4), (12, 15), 60, preferred_exercises=["cable pushdown (with rope attachment)", "cable pushdown (with rope attachment)"]),
        SlotSpec("bicep_compound_2", "Bicep Compound", ["pull"], (1, 2), None, 1, (3, 4), (8, 10), 90, preferred_exercises=["barbell curl", "cable curl"]),
        SlotSpec("bicep_isolation_2", "Bicep Isolation", ["bicep_isolation"], (2, 3), None, 1, (3, 4), (12, 15), 60, preferred_exercises=["dumbbell hammer curl", "dumbbell biceps curl"]),
    ],
)

_TRICEPS_DAY = DayTemplate(
    name="Triceps",
    description="Tricep compounds + isolation",
    slots=[
        SlotSpec("tricep_compound", "Tricep Compound", ["tricep_compound"], (1, 2), None, 1, (3, 4), (8, 10), 90, preferred_exercises=["chest dip (on dip-pull-up cage)", "barbell lying close-grip press"]),
        SlotSpec("tricep_isolation", "Tricep Isolation", ["tricep_isolation"], (3, 4), None, 1, (3, 4), (12, 15), 60, preferred_exercises=["cable pushdown (with rope attachment)", "cable pushdown (with rope attachment)"]),
    ],
)

_BICEPS_DAY = DayTemplate(
    name="Biceps",
    description="Bicep compounds + isolation",
    slots=[
        SlotSpec("bicep_compound", "Bicep Compound", ["pull"], (1, 2), None, 1, (3, 4), (8, 10), 90, preferred_exercises=["barbell curl", "cable curl"]),
        SlotSpec("bicep_isolation", "Bicep Isolation", ["bicep_isolation"], (3, 4), None, 1, (3, 4), (12, 15), 60, preferred_exercises=["dumbbell hammer curl", "dumbbell biceps curl"]),
    ],
)

_CHEST_TRICEPS = _compose_day_template(
    "Chest + Triceps",
    "Chest compounds + tricep finisher",
    (_CHEST_DAY, 3),
    (_TRICEPS_DAY, 2),
)

_BACK_BICEPS = _compose_day_template(
    "Back + Biceps",
    "Back compounds + bicep finisher",
    (_BACK_DAY, 3),
    (_BICEPS_DAY, 2),
)

_PUSH_DAY = _compose_day_template(
    "Push Day",
    "Chest + shoulders + triceps",
    (_CHEST_DAY, 2, 0),
    (_SHOULDER_DAY, 2, 1),  # skip overhead_press, take lateral + rear delt
    (_TRICEPS_DAY, 2, 0),
)

_PULL_DAY = _compose_day_template(
    "Pull Day",
    "Back + biceps",
    (_BACK_DAY, 3),
    (_BICEPS_DAY, 2),
)

_UPPER_BODY = DayTemplate(
    name="Upper Body",
    description="Push + pull + shoulders + arms",
    slots=[
        SlotSpec("push_compound", "Push Compound", ["push"], (1, 2), "barbell", 1, (4, 5), (6, 8), 150, preferred_exercises=["barbell bench press", "barbell incline bench press"]),
        SlotSpec("pull_compound", "Pull Compound", ["pull"], (1, 2), None, 1, (3, 4), (8, 10), 120, preferred_exercises=["barbell bent over row", "lever seated row"]),
        SlotSpec("shoulder_work", "Shoulder Work", ["push"], (3, 4), None, 1, (3, 4), (10, 12), 75, muscle_groups=["shoulders"], preferred_exercises=["dumbbell seated shoulder press (parallel grip)", "cable lateral raise"]),
        SlotSpec("back_accessory", "Back Accessory", ["pull"], (2, 3), None, 1, (3, 4), (10, 12), 90, muscle_groups=["back"], preferred_exercises=["cable straight arm pulldown (with rope)", "lever seated row"]),
        SlotSpec("arm_isolation", "Arm Isolation", ["push", "pull"], (4, 4), None, 1, (3, 4), (12, 15), 60, preferred_exercises=["dumbbell hammer curl", "cable pushdown (with rope attachment)"]),
    ],
)

_LOWER_BODY = DayTemplate(
    name="Lower Body",
    description="Squat + hinge + leg accessory + calf + core",
    slots=[
        SlotSpec("primary_squat", "Primary Squat", ["squat"], (1, 2), "barbell", 1, (4, 5), (6, 8), 150, preferred_exercises=["barbell squat (on knees)", "barbell front squat"]),
        SlotSpec("hip_hinge", "Hip Hinge", ["hinge"], (1, 2), None, 1, (3, 4), (8, 10), 120, preferred_exercises=["barbell straight leg deadlift", "barbell deadlift"]),
        SlotSpec("leg_accessory", "Leg Accessory", ["squat"], (2, 3), None, 1, (3, 4), (10, 12), 90, preferred_exercises=["sled 45° leg press (side pov)", "lever leg extension"]),
        SlotSpec("calf_work", "Calf Work", ["squat", "hinge"], (4, 4), "machine", 1, (3, 4), (12, 15), 60, muscle_groups=["calves"], preferred_exercises=["standing calf raise (on a staircase)", "donkey calf raise"]),
        SlotSpec("core", "Core", ["core"], (1, 3), None, 1, (3, 4), (12, 20), 60, preferred_exercises=["lever seated crunch (chest pad)", "cable seated crunch"]),
    ],
)

_ACTIVE_RECOVERY_DAY = DayTemplate(
    name="Active Recovery",
    description="Light movement and accessory work",
    slots=[
        SlotSpec("light_push", "Light Push", ["push"], (2, 4), "dumbbell", 1, (2, 3), (10, 15), 60, muscle_groups=["shoulders", "triceps"], preferred_exercises=["dumbbell lateral raise", "dumbbell front raise"]),
        SlotSpec("light_pull", "Light Pull", ["pull"], (2, 4), "dumbbell", 1, (2, 3), (10, 15), 60, muscle_groups=["biceps", "shoulders"], preferred_exercises=["dumbbell biceps curl", "dumbbell hammer curl"]),
        SlotSpec("core", "Core", ["core"], (2, 4), None, 1, (2, 3), (10, 15), 60, muscle_groups=["core"], preferred_exercises=["lever seated crunch (chest pad)", "cable seated crunch"]),
        SlotSpec("light_leg", "Light Leg", ["squat", "hinge"], (2, 4), None, 1, (2, 3), (10, 15), 60, muscle_groups=["legs", "calves"], preferred_exercises=["lever lying leg curl", "lever seated leg curl"]),
    ],
)

_FULL_BODY_DAY = DayTemplate(
    name="Full Body Day",
    description="One of each major movement pattern",
    slots=[
        SlotSpec("push_compound", "Push Compound", ["push"], (1, 2), None, 1, (3, 4), (6, 10), 120, preferred_exercises=["barbell bench press", "barbell incline bench press"]),
        SlotSpec("pull_compound", "Pull Compound", ["pull"], (1, 2), None, 1, (3, 4), (6, 10), 120, preferred_exercises=["barbell bent over row", "twin handle parallel grip lat pulldown"]),
        SlotSpec("squat_compound", "Squat / Leg", ["squat", "hinge"], (1, 2), None, 1, (3, 4), (6, 10), 120, preferred_exercises=["barbell squat (on knees)", "barbell deadlift"]),
        SlotSpec("accessory", "Accessory", ["push", "pull", "squat", "hinge"], (2, 3), None, 1, (3, 4), (10, 12), 75, preferred_exercises=["cable lateral raise", "dumbbell hammer curl"]),
        SlotSpec("core", "Core", ["core"], (1, 2), None, 1, (3, 4), (12, 20), 60, preferred_exercises=["lever seated crunch (chest pad)", "cable seated crunch"]),
    ],
)

_CARDIO_DAY = DayTemplate(
    name="Cardio",
    description="Steady-state run, bike, or walk",
    slots=[
        SlotSpec("cardio_main", "Cardio", ["cardio"], (1, 1), None, 1, (1, 1), (0, 0), 0, slot_type="cardio"),
    ],
)

_STEADY_STATE_DAY = DayTemplate(
    name="Steady State Cardio",
    description="Structured endurance session: warmup, main set, cooldown",
    slots=[
        SlotSpec("ss_warmup", "Warmup", ["cardio"], (1, 2), None, 1, (1, 1), (0, 0), 0, slot_type="cardio"),
        SlotSpec("ss_main", "Main Set", ["cardio"], (1, 2), None, 1, (1, 1), (0, 0), 0, slot_type="cardio"),
        SlotSpec("ss_cooldown", "Cooldown", ["cardio"], (1, 2), None, 1, (1, 1), (0, 0), 0, slot_type="cardio"),
    ],
)

_WALKING_DAY = DayTemplate(
    name="Walking",
    description="Walking-focused session: brisk walk, optional incline/carry work",
    slots=[
        SlotSpec("walk_warmup", "Warmup Walk", ["cardio"], (1, 2), None, 1, (1, 1), (0, 0), 0, slot_type="cardio"),
        SlotSpec("walk_main", "Main Walk", ["cardio"], (1, 2), None, 1, (1, 1), (0, 0), 0, slot_type="cardio"),
        SlotSpec("walk_accessory", "Accessory Carry", ["carry", "core"], (2, 3), None, 1, (3, 4), (10, 15), 60, slot_type="lift"),
    ],
)

_DISTANCE_DAY = DayTemplate(
    name="Distance Training",
    description="Progressive pace work for 5k / 10k goals",
    slots=[
        SlotSpec("dist_warmup", "Warmup", ["cardio"], (1, 2), None, 1, (1, 1), (0, 0), 0, slot_type="cardio"),
        SlotSpec("dist_main", "Pace Work", ["cardio"], (1, 2), None, 1, (1, 1), (0, 0), 0, slot_type="cardio"),
        SlotSpec("dist_cooldown", "Cooldown", ["cardio"], (1, 2), None, 1, (1, 1), (0, 0), 0, slot_type="cardio"),
    ],
)

_HIIT_DAY = DayTemplate(
    name="HIIT",
    description="High-intensity interval training",
    slots=[
        SlotSpec("hiit_lower", "Lower Body Blast", ["plyometric", "squat", "hinge"], (2, 3), None, 1, (3, 4), (8, 12), 60, muscle_groups=["legs"], slot_type="hiit"),
        SlotSpec("hiit_upper", "Upper / Full Body", ["plyometric", "cardio", "push", "pull"], (2, 3), None, 1, (3, 4), (10, 15), 45, slot_type="hiit"),
        SlotSpec("hiit_core", "Core Finisher", ["core"], (3, 4), None, 1, (3, 4), (12, 15), 30, muscle_groups=["core"], slot_type="hiit"),
    ],
)

# Template lookup: focus + modality → template
_DAY_TEMPLATES: Dict[str, DayTemplate] = {
    "full_body": _FULL_BODY_DAY,
    "upper_lower_split": _UPPER_BODY,
    "push_pull_legs": _PUSH_DAY,  # Push day default; will be rotated
    "hiit": _HIIT_DAY,
    "cardio": _CARDIO_DAY,
}

# Body-part templates for push/pull/legs splits
_PPL_TEMPLATES = {
    "push": _PUSH_DAY,
    "pull": _PULL_DAY,
    "legs": _LEG_DAY,
}

# Single-part templates
_SINGLE_PART_TEMPLATES = {
    "chest": _CHEST_DAY,
    "back": _BACK_DAY,
    "shoulders": _SHOULDER_DAY,
    "legs": _LEG_DAY,
    "arms": _ARM_DAY,
    "chest_triceps": _CHEST_TRICEPS,
    "back_biceps": _BACK_BICEPS,
    "upper": _UPPER_BODY,
    "lower": _LOWER_BODY,
}

# Modality-specific templates
_MODALITY_TEMPLATES = {
    "hiit": _HIIT_DAY,
    "cardio": _STEADY_STATE_DAY,
    "steady_state": _STEADY_STATE_DAY,
    "walking": _WALKING_DAY,
    "distance": _DISTANCE_DAY,
}


# ---------------------------------------------------------------------------
# Slot-based exercise picker
# ---------------------------------------------------------------------------

def _build_canonical_lookup(filtered: List[Any]) -> Dict[str, Any]:
    """Build lookup from canonical name to first matching exercise."""
    lookup: Dict[str, Any] = {}
    for ex in filtered:
        canon = getattr(ex, "_canonical_name", None)
        if canon and canon not in lookup:
            lookup[canon] = ex
    return lookup


def _find_preferred_exercise(
    db: Session,
    lookup: Dict[str, Any],
    slot: SlotSpec,
    profile: Optional[UserProfile] = None,
) -> Optional[Dict[str, Any]]:
    """Find first matching exercise from slot's preference list."""
    if not slot.preferred_exercises:
        return None

    # Build available set from lookup after equipment/limitation filtering
    available = set(lookup.values())
    if profile:
        allowed = _EQUIPMENT_ALLOWED.get(profile.equipment)
        if allowed is not None:
            available = {e for e in available if (e.equipment or "").lower() in allowed}

    for canonical_name in slot.preferred_exercises:
        ex = lookup.get(canonical_name)
        if not ex:
            continue
        if ex not in available:
            continue
        # Hard equipment filter: if slot specifies equipment, require substring match
        if slot.equipment:
            if slot.equipment.lower() not in (ex.equipment or "").lower():
                continue
        # Limitation exclusions (already applied in _filter_exercises, double-check)
        if profile:
            excluded_names = set()
            for lim in (profile.limitations or []):
                for kw in _limitation_excludes.get(lim, []):
                    excluded_names.add(kw.lower())
            if any(kw in ex.name.lower() for kw in excluded_names):
                continue
        return _exercise_to_dict(ex, 0, 0, slot.rest_seconds, 0, "linear", slot_type=slot.slot_type, profile=profile)
    return None


def _pick_exercise_for_slot(
    db: Session,
    filtered: List[Any],
    slot: SlotSpec,
    rng: random.Random,
    progression_type: str = "linear",
    profile: Optional[UserProfile] = None,
) -> Optional[Dict[str, Any]]:
    """Pick one exercise from filtered list that matches the slot spec.

    Deterministic: uses slot.preferred_exercises when set, otherwise
    falls back to dynamic filtering with deterministic first-match selection.
    """
    lookup = _build_canonical_lookup(filtered)

    # Cardio/HIIT slots: prefer explicit list, fallback to modality detection
    if slot.slot_type in ("cardio", "hiit"):
        preferred = _find_preferred_exercise(db, lookup, slot, profile)
        if preferred:
            preferred["sets_target"] = 1
            preferred["reps_target"] = 0
            return preferred

        if slot.slot_type == "hiit":
            pool = [e for e in filtered if _is_hiit_exercise(e)]
        else:
            pool = [e for e in filtered if (getattr(e, "category", "") or "").lower() == "cardio"]
            if not pool:
                pool = [e for e in filtered if _classify_exercise(e, profile)["modality_fit"] in {"cardio", "hiit"}]
        pick = pool[0] if pool else None
        if pick:
            return _exercise_to_dict(pick, 1, 0, slot.rest_seconds, 0, progression_type, slot_type=slot.slot_type, profile=profile)
        return None

    # Deterministic preference list lookup
    preferred = _find_preferred_exercise(db, lookup, slot, profile)
    if preferred:
        return preferred

    # Fallback: legacy dynamic filtering (deterministic, no randomness)
    candidates = []
    for ex in filtered:
        meta = _classify_exercise(ex, profile)
        if not _movement_matches(slot.movements, meta["movement"]):
            continue
        if slot.muscle_groups:
            muscle = (ex.muscle_group or "").lower()
            matched_mg = False
            for mg in slot.muscle_groups:
                aliases = _muscle_group_aliases.get(mg.lower(), {mg.lower()})
                if any(a in muscle for a in aliases):
                    matched_mg = True
                    break
            if not matched_mg:
                continue
        tier = meta["compound_rank"]
        if tier < slot.tier_range[0] or tier > slot.tier_range[1]:
            continue
        if _is_heavy_compound_slot(slot) and not _passes_heavy_compound_filter(ex, meta, profile):
            continue
        if (
            not _is_heavy_compound_slot(slot)
            and slot.tier_range == (1, 2)
            and slot.equipment is None
            and slot.movements in (["push"], ["pull"], ["squat"], ["hinge"])
            and not _passes_second_compound_filter(ex, meta, profile)
        ):
            continue
        name_lower = ex.name.lower()
        if any(pattern in name_lower for pattern in _HEAVY_COMPOUND_EXCLUDE_PATTERNS):
            continue
        candidates.append(ex)

    if profile and candidates:
        allowed = _EQUIPMENT_ALLOWED.get(profile.equipment)
        if allowed is not None:
            candidates = [e for e in candidates if (e.equipment or "").lower() in allowed]

    if not candidates:
        return None

    if slot.equipment:
        preferred_eq = [e for e in candidates if (e.equipment or "").lower() == slot.equipment.lower()]
        if preferred_eq:
            candidates = preferred_eq

    # Deterministic: first match instead of random
    candidates.sort(key=lambda e: _classify_exercise(e, profile)["compound_rank"])
    pick = candidates[0]
    return _exercise_to_dict(pick, 0, 0, slot.rest_seconds, 0, progression_type)


# ---------------------------------------------------------------------------
# Time estimation and session budgeting
# ---------------------------------------------------------------------------

_MUSCLE_GROUP_TRANSITION: Dict[str, int] = {
    # Same area = 30s, different area = 60s
    "chest": 30,      # chest → tricep
    "triceps": 30,    # tricep → bicep (same arm)
    "biceps": 30,     # bicep → tricep
    "upper arms": 30,
    "back": 30,       # back → bicep
    "shoulders": 60,  # shoulders → anything else
    "legs": 30,       # squat → lunge → hinge
    "upper legs": 30,
    "calves": 30,     # calves → legs
    "lower legs": 30,
    "core": 30,       # core → anything in same area
    "waist": 30,
}

_WARMUP_OVERHEAD_SECONDS = 300  # 5 min for first exercise warmup sets


def _estimate_exercise_seconds(ex: dict, sets: int, reps: int, rest_seconds: int) -> int:
    """Estimate total time for one exercise including working + rest + transition."""
    working = reps * 3 * sets  # ~3s per rep
    rest = rest_seconds * max(0, sets - 1)
    return working + rest


def _transition_seconds(prev_muscle: Optional[str], next_muscle: Optional[str]) -> int:
    """Transition time between two muscle groups."""
    if not prev_muscle or not next_muscle:
        return 30
    prev = (prev_muscle or "").lower()
    next_m = (next_muscle or "").lower()
    # Same group = 30s
    if prev == next_m:
        return 30
    # Check alias mapping
    prev_base = _resolve_muscle_base(prev)
    next_base = _resolve_muscle_base(next_m)
    if prev_base == next_base:
        return 30
    # Known fast transitions
    fast_pairs = {
        frozenset(["chest", "triceps"]),
        frozenset(["triceps", "biceps"]),
        frozenset(["back", "biceps"]),
        frozenset(["upper arms", "upper arms"]),
        frozenset(["legs", "calves"]),
        frozenset(["upper legs", "lower legs"]),
        frozenset(["core", "waist"]),
    }
    if frozenset([prev_base, next_base]) in fast_pairs:
        return 30
    return 60


def _resolve_muscle_base(muscle: str) -> str:
    """Map muscle group aliases to base area."""
    aliases = {
        "upper arms": "triceps",
        "lower arms": "biceps",
        "upper legs": "legs",
        "lower legs": "calves",
        "waist": "core",
        "chest": "chest",
        "back": "back",
        "shoulders": "shoulders",
        "calves": "calves",
        "core": "core",
        "triceps": "triceps",
        "biceps": "biceps",
        "legs": "legs",
        "quads": "legs",
        "hamstrings": "legs",
        "glutes": "legs",
        "hips": "legs",
        "abs": "core",
        "abdominals": "core",
        "obliques": "core",
        "delts": "shoulders",
        "deltoids": "shoulders",
        "lats": "back",
        "latissimus": "back",
        "rhomboids": "back",
        "traps": "back",
        "trapezius": "back",
        "pecs": "chest",
        "pectorals": "chest",
        "upper chest": "chest",
        "lower chest": "chest",
    }
    return aliases.get(muscle, muscle)


def _get_session_budget(profile: UserProfile) -> tuple[int, int]:
    """Return (lift_budget_seconds, cardio_budget_seconds) for the session."""
    total = profile.minutes_per_session * 60
    cardio_timing = getattr(profile, "cardio_timing", "none") or "none"
    if cardio_timing in {"warmup_10", "warmup_run"}:
        cardio_sec = 600
    elif cardio_timing in {"warmup_15", "warmup_run_15"}:
        cardio_sec = 900
    elif cardio_timing in {"warmup_20", "warmup_run_20"}:
        cardio_sec = 1200
    elif cardio_timing in {"finisher_15", "finisher_run"}:
        cardio_sec = 900
    elif cardio_timing in {"finisher_20", "finisher_run_20"}:
        cardio_sec = 1200
    elif cardio_timing == "hiit_finisher":
        cardio_sec = 900
    elif cardio_timing == "separate_day":
        cardio_sec = 0  # entire session is cardio; handled by _build_wildcard_day
    elif cardio_timing == "part_of_workout":
        # 5 min for short sessions, 15 min for longer sessions
        cardio_sec = 300 if profile.minutes_per_session <= 30 else 900
    else:
        cardio_sec = 0
    lift_sec = max(60, total - cardio_sec - _WARMUP_OVERHEAD_SECONDS)
    return lift_sec, cardio_sec


def _default_sets_for_duration(minutes: int) -> int:
    """How many sets per exercise based on session length."""
    if minutes <= 30:
        return 3
    elif minutes <= 45:
        return 3
    elif minutes <= 60:
        return 4
    else:
        return 4


_SESSION_TARGET_EXERCISES = {
    20: 2,
    30: 3,
    45: 5,
    60: 7,
    75: 8,
    90: 9,
}


def _target_exercises_for_duration(minutes: int) -> int:
    for t in sorted(_SESSION_TARGET_EXERCISES.keys()):
        if minutes <= t:
            return _SESSION_TARGET_EXERCISES[t]
    return _SESSION_TARGET_EXERCISES.get(minutes, 5)


def _build_day_from_template(
    db: Session,
    profile: UserProfile,
    template: DayTemplate,
    rng: random.Random,
    progression_type: str = "linear",
    filtered_override: Optional[List[Any]] = None,
) -> Dict[str, Any]:
    """Build one workout day by filling slots in a template."""
    # Adjust slot equipment preferences for user's gym type
    template = _adjust_slots_for_equipment(template, profile)
    
    if filtered_override is not None:
        filtered = filtered_override
        fallback = filtered_override
    else:
        filtered, _ = _filter_exercises(db, profile.equipment, profile.limitations, profile.focus)
        fallback, _ = _filter_exercises(db, "bodyweight_only", [], profile.focus)
    if not filtered:
        filtered = fallback

    exercises = []
    used_ids: set = set()
    used_canonical_names: set = set()

    # Session budget
    lift_budget, cardio_budget = _get_session_budget(profile)
    default_sets = _default_sets_for_duration(profile.minutes_per_session)
    is_first = True
    prev_muscle = None
    used_time = 0

    for slot in template.slots:
        # Cardio/HIIT slot handling
        if slot.slot_type in ("cardio", "hiit"):
            if slot.slot_type == "hiit":
                hiit_pool = [e for e in filtered if _is_hiit_exercise(e)]
                if not hiit_pool:
                    hiit_pool = filtered
                if slot.muscle_groups:
                    muscle_filtered = []
                    for e in hiit_pool:
                        muscle = (e.muscle_group or "").lower()
                        for mg in slot.muscle_groups:
                            aliases = _muscle_group_aliases.get(mg.lower(), {mg.lower()})
                            if any(a in muscle for a in aliases):
                                muscle_filtered.append(e)
                                break
                    if muscle_filtered:
                        hiit_pool = muscle_filtered
                pick = hiit_pool[0] if hiit_pool else None
                if pick:
                    ex = _exercise_to_dict(pick, 1, 0, slot.rest_seconds, len(exercises), progression_type, slot_type=slot.slot_type, profile=profile)
                    ex["order"] = len(exercises)
                    ex["cardio_duration_minutes"] = cardio_budget // 60
                    exercises.append(ex)
            else:
                # Prefer exercises explicitly tagged as cardio in the DB
                cardio_pool = [e for e in filtered if (getattr(e, "category", "") or "").lower() == "cardio"]
                if not cardio_pool:
                    cardio_pool = [e for e in filtered if _classify_exercise(e, profile)["modality_fit"] in {"cardio", "hiit"}]
                if not cardio_pool:
                    cardio_pool = filtered
                pick = cardio_pool[0] if cardio_pool else None
                if pick:
                    ex = _exercise_to_dict(pick, 1, 0, slot.rest_seconds, len(exercises), progression_type, slot_type=slot.slot_type, profile=profile)
                    ex["order"] = len(exercises)
                    ex["cardio_duration_minutes"] = cardio_budget // 60
                    exercises.append(ex)
            continue

        # Lift slot
        count = slot.count
        pool = [e for e in filtered if e.id not in used_ids]

        for _ in range(count):
            sets_for_slot = slot.sets_range[0]
            reps_for_slot = slot.reps_range[0]
            original_sets_range = slot.sets_range

            # Try picking at default sets
            slot.sets_range = (sets_for_slot, sets_for_slot)
            ex = _pick_exercise_for_slot(db, pool, slot, rng, progression_type, profile)

            # If no match at default sets, try reducing down to 2
            if not ex:
                for reduced_sets in range(sets_for_slot - 1, 1, -1):
                    slot.sets_range = (reduced_sets, reduced_sets)
                    ex = _pick_exercise_for_slot(db, pool, slot, rng, progression_type, profile)
                    if ex:
                        sets_for_slot = reduced_sets
                        break

            slot.sets_range = original_sets_range

            if not ex:
                # Can't fill this slot at all — stop adding slots
                break

            # Duplicate guard: prefer different canonical name within the day
            canonical_name = ex.get("name") or ""
            if canonical_name in used_canonical_names:
                # Try one more time from remaining pool with relaxed pick
                alt_pool = [e for e in pool if (e.name not in used_canonical_names)]
                if alt_pool:
                    ex = _pick_exercise_for_slot(db, alt_pool, slot, rng, progression_type, profile)
                    if ex:
                        canonical_name = ex.get("name") or ""
                        sets_for_slot = slot.sets_range[0]
                        for reduced_sets in range(sets_for_slot - 1, 1, -1):
                            slot.sets_range = (reduced_sets, reduced_sets)
                            ex2 = _pick_exercise_for_slot(db, alt_pool, slot, rng, progression_type, profile)
                            slot.sets_range = original_sets_range
                            if ex2:
                                ex = ex2
                                sets_for_slot = reduced_sets
                                canonical_name = ex.get("name") or ""
                                break
                if not ex or canonical_name in used_canonical_names:
                    break

            used_canonical_names.add(canonical_name)

            # Transition from previous exercise
            cur_muscle = ex.get("muscle_group")
            if prev_muscle and cur_muscle:
                transition = _transition_seconds(prev_muscle, cur_muscle)
            else:
                transition = 0

            ex_time = _estimate_exercise_seconds(ex, sets_for_slot, reps_for_slot, slot.rest_seconds)

            # If this exercise doesn't fit even at minimum 2 sets, stop adding slots
            if used_time + transition + ex_time > lift_budget and sets_for_slot > 2:
                # Try minimum 2 sets one last time
                slot.sets_range = (2, 2)
                reps_for_slot = slot.reps_range[0]
                ex2 = _pick_exercise_for_slot(db, pool, slot, rng, progression_type, profile)
                slot.sets_range = original_sets_range
                if not ex2:
                    break
                sets_for_slot = 2
                ex = ex2
                cur_muscle = ex.get("muscle_group")
                if prev_muscle and cur_muscle:
                    transition = _transition_seconds(prev_muscle, cur_muscle)
                else:
                    transition = 0
                ex_time = _estimate_exercise_seconds(ex, 2, reps_for_slot, slot.rest_seconds)
                # Even at 2 sets, if it still doesn't fit, stop
                if used_time + transition + ex_time > lift_budget:
                    break

            # Add warmup sets to first exercise
            if is_first:
                warmup_sets = 2
                warmup_reps = max(5, reps_for_slot // 2)
                ex["warmup_sets"] = warmup_sets
                ex["warmup_reps"] = warmup_reps
                used_time += _WARMUP_OVERHEAD_SECONDS
                is_first = False

            used_time += transition
            used_time += ex_time

            ex["order"] = len(exercises)
            ex["sets_target"] = sets_for_slot
            ex["reps_target"] = reps_for_slot
            ex["estimated_seconds"] = ex_time
            exercises.append(ex)
            ex_id = ex.get("exercise_library_id")
            if ex_id is not None:
                used_ids.add(ex_id)
            pool = [e for e in pool if e.id != ex_id]
            prev_muscle = cur_muscle

    # Fallback: if no exercises matched, try with relaxed constraints
    if not exercises:
        return {"name": template.name, "exercises": []}

    # Append incorporated cardio for lifting days when configured
    cardio_timing = getattr(profile, "cardio_timing", "none") or "none"
    modality_mix = getattr(profile, "modality_mix", "single") or "single"
    has_cardio_slots = any(slot.slot_type in ("cardio", "hiit") for slot in template.slots)
    if (
        not has_cardio_slots
        and cardio_timing not in {"none", "separate_day"}
        and modality_mix in {"together", "mostly_primary", "both"}
    ):
        cardio_ex = _build_incorporated_cardio(db, profile, rng, progression_type, filtered, cardio_budget)
        if cardio_ex:
            if cardio_timing in {"warmup_10", "warmup_15", "warmup_20"}:
                exercises.insert(0, cardio_ex)
                for i, ex in enumerate(exercises):
                    ex["order"] = i
            else:
                cardio_ex["order"] = len(exercises)
                exercises.append(cardio_ex)

    return {
        "name": template.name,
        "description": template.description,
        "exercises": exercises,
        "lift_budget_seconds": lift_budget,
        "used_seconds": used_time,
        "cardio_budget_seconds": cardio_budget,
    }


def _cardio_sort_key(ex: Any) -> int:
    """Lower is better for steady-state finisher selection."""
    name = (ex.name or "").lower()
    # Exclude obvious non-steady-state drills/transitions
    for kw in ("push to", "quick feet", "backwards", "wheel run", "high knee"):
        if kw in name:
            return 5
    # Best: explicit steady-state cardio names
    for kw in ("run", "jog", "walk", "elliptical", "stair", "stepmill", "ski erg", "row", "swim", "bicycle"):
        if kw in name:
            return 0
    # Good: stationary bike, cycle cross trainer
    for kw in ("stationary bike", "cycle"):
        if kw in name:
            return 1
    # De-prioritize obvious HIIT/drills/movement prep
    for kw in ("jump", "burpee", "mountain climber", "skater", "scissor", "star jump", "astride", "plyo", "sprint", "shuffle", "skip"):
        if kw in name:
            return 4
    # Neutral / generic cardio (incl. hands bike)
    return 2


def _build_incorporated_cardio(
    db: Session,
    profile: UserProfile,
    rng: random.Random,
    progression_type: str,
    filtered: List[Any],
    cardio_budget: int,
) -> Optional[Dict[str, Any]]:
    """Build a single cardio exercise for warmup/finisher on lifting days."""
    incorporated_type = getattr(profile, "incorporated_cardio_type", "none") or "none"
    if incorporated_type == "none":
        raw_cardio = getattr(profile, "cardio_type", "none") or "none"
        # Handle comma-separated string from frontend: "walking, steady_state"
        if isinstance(raw_cardio, str) and "," in raw_cardio:
            options = [x.strip() for x in raw_cardio.split(",") if x.strip()]
            incorporated_type = options[0] if options else "none"
        elif isinstance(raw_cardio, list):
            incorporated_type = raw_cardio[0] if raw_cardio else "none"
        else:
            incorporated_type = raw_cardio
    if incorporated_type == "none":
        return None

    if incorporated_type == "hiit":
        pool = [e for e in filtered if _is_hiit_exercise(e)]
        if not pool:
            pool = filtered
        template = _HIIT_DAY
    elif incorporated_type == "steady_state":
        pool = [e for e in filtered if (getattr(e, "category", "") or "").lower() == "cardio"]
        if not pool:
            pool = [e for e in filtered if _is_steady_state_cardio(e)]
        if not pool:
            pool = [e for e in filtered if _classify_exercise(e, profile)["modality_fit"] in {"cardio", "hiit"}]
        template = _STEADY_STATE_DAY
    elif incorporated_type == "walking":
        pool = [e for e in filtered if _is_walking_cardio(e)]
        if not pool:
            pool = [e for e in filtered if _is_steady_state_cardio(e)]
        if not pool:
            pool = [e for e in filtered if _classify_exercise(e, profile)["modality_fit"] in {"cardio", "hiit"}]
        template = _WALKING_DAY
    elif incorporated_type == "distance":
        pool = [e for e in filtered if _is_running_cardio(e)]
        if not pool:
            pool = [e for e in filtered if _is_steady_state_cardio(e)]
        if not pool:
            pool = [e for e in filtered if _classify_exercise(e, profile)["modality_fit"] in {"cardio", "hiit"}]
        template = _DISTANCE_DAY
    else:
        return None

    if not pool or not template.slots:
        return None

    slot = template.slots[0]
    pool.sort(key=_cardio_sort_key)
    pick = pool[0]
    ex = _exercise_to_dict(pick, slot.sets_range[0], slot.reps_range[0], slot.rest_seconds, 0,
                           progression_type, slot_type=slot.slot_type, profile=profile)
    ex["cardio_duration_minutes"] = cardio_budget // 60
    return ex


def _build_wildcard_day(
    db: Session,
    profile: UserProfile,
    rng: random.Random,
    progression_type: str,
    filtered: List[Any],
    lower: List[Any],
    force_cardio: bool = False,
) -> Dict[str, Any]:
    """Build a wildcard day: HIIT, cardio, or active recovery based on cardio_type."""
    cardio_timing = getattr(profile, "cardio_timing", "none") or "none"
    cardio_type = getattr(profile, "cardio_type", "none") or "none"

    if (not force_cardio and cardio_timing != "separate_day") or cardio_type == "none":
        # Light active recovery
        day = _build_day_from_template(db, profile, _ACTIVE_RECOVERY_DAY, rng, progression_type,
                                       filtered_override=filtered)
        day["name"] = "Active Recovery"
        return day

    if cardio_type == "hiit":
        hiit_pool = [e for e in filtered if _is_hiit_exercise(e)]
        if not hiit_pool:
            hiit_pool = filtered
        return _build_day_from_template(db, profile, _HIIT_DAY, rng, progression_type,
                                        filtered_override=hiit_pool)
    elif cardio_type == "steady_state":
        cardio_pool = [e for e in filtered if _is_steady_state_cardio(e)]
        if not cardio_pool:
            cardio_pool = [e for e in filtered if (getattr(e, "category", "") or "").lower() == "cardio"]
        if not cardio_pool:
            cardio_pool = [e for e in filtered if _classify_exercise(e, profile)["modality_fit"] in {"cardio", "hiit"}]
        return _build_day_from_template(db, profile, _STEADY_STATE_DAY, rng, progression_type,
                                        filtered_override=cardio_pool)
    elif cardio_type == "walking":
        walking_pool = [e for e in filtered if _is_walking_cardio(e)]
        if not walking_pool:
            walking_pool = [e for e in filtered if _is_steady_state_cardio(e)]
        if not walking_pool:
            walking_pool = [e for e in filtered if _classify_exercise(e, profile)["modality_fit"] in {"cardio", "hiit"}]
        return _build_day_from_template(db, profile, _WALKING_DAY, rng, progression_type,
                                        filtered_override=walking_pool)
    elif cardio_type == "distance":
        run_pool = [e for e in filtered if _is_running_cardio(e)]
        if not run_pool:
            run_pool = [e for e in filtered if _is_steady_state_cardio(e)]
        if not run_pool:
            run_pool = [e for e in filtered if _classify_exercise(e, profile)["modality_fit"] in {"cardio", "hiit"}]
        return _build_day_from_template(db, profile, _DISTANCE_DAY, rng, progression_type,
                                        filtered_override=run_pool)
    elif cardio_type == "mixed":
        # Randomly pick one of the available modalities
        options = []
        for pool, template in [
            ([e for e in filtered if _is_hiit_exercise(e)], _HIIT_DAY),
            ([e for e in filtered if _is_steady_state_cardio(e)], _STEADY_STATE_DAY),
            ([e for e in filtered if _is_walking_cardio(e)], _WALKING_DAY),
            ([e for e in filtered if _is_running_cardio(e)], _DISTANCE_DAY),
        ]:
            if pool:
                options.append((pool, template))
        if options:
            pool, template = options[0]
            return _build_day_from_template(db, profile, template, rng, progression_type,
                                            filtered_override=pool)
        return _build_day_from_template(db, profile, _FULL_BODY_DAY, rng, progression_type,
                                       filtered_override=filtered)

    # Fallback
    day = _build_day_from_template(db, profile, _ACTIVE_RECOVERY_DAY, rng, progression_type,
                                   filtered_override=filtered)
    day["name"] = "Active Recovery"
    return day


# ---------------------------------------------------------------------------
# Modality-specific builders (HIIT, Cardio, Yoga, Calisthenics, CrossFit)
# ---------------------------------------------------------------------------

def _build_hiit(
    db: Session,
    profile: UserProfile,
    rng: random.Random,
    base_sets: int,
    max_sets: int,
    base_reps: int,
    max_reps: int,
    rest: int,
    target_exercises: int,
    filtered: List[Any],
    lower: List[Any],
    progression_type: str = "linear",
) -> List[Dict[str, Any]]:
    """HIIT: timed intervals, plyometrics, high intensity."""
    groups = []
    days = min(profile.days_per_week, 6)

    # Prefer plyometric and cardio exercises
    hiit_pool = [e for e in filtered if _classify_exercise(e, profile)["movement"] in {"plyometric", "cardio", "core"}]
    if not hiit_pool:
        hiit_pool = filtered

    for day_idx in range(days):
        count = min(target_exercises, len(hiit_pool))
        chosen = hiit_pool[:count]
        ex_out = []
        for idx, ex in enumerate(chosen):
            sets = 3
            reps = 8
            ex_out.append(_exercise_to_dict(ex, sets, reps, 30, idx, progression_type))
        groups.append({"name": f"HIIT Day {day_idx + 1}", "exercises": ex_out})

    return groups


def _build_cardio(
    db: Session,
    profile: UserProfile,
    rng: random.Random,
    base_sets: int,
    max_sets: int,
    base_reps: int,
    max_reps: int,
    rest: int,
    target_exercises: int,
    filtered: List[Any],
    lower: List[Any],
    progression_type: str = "linear",
) -> List[Dict[str, Any]]:
    """Cardio: zone-based, steady state or intervals."""
    groups = []
    days = min(profile.days_per_week, 6)

    cardio_pool = [e for e in filtered if _classify_exercise(e, profile)["modality_fit"] in {"cardio", "hiit"}]
    if not cardio_pool:
        cardio_pool = filtered

    for day_idx in range(days):
        count = min(target_exercises, len(cardio_pool))
        chosen = cardio_pool[:count]
        ex_out = []
        for idx, ex in enumerate(chosen):
            sets = 3
            reps = 10
            ex_out.append(_exercise_to_dict(ex, sets, reps, 45, idx, progression_type))
        groups.append({"name": f"Cardio Day {day_idx + 1}", "exercises": ex_out})

    return groups


# ---------------------------------------------------------------------------
# Phase rotation
# ---------------------------------------------------------------------------

def _maybe_transition_phase(profile: UserProfile, db: Session, user_id: Optional[int] = None) -> UserProfile:
    """Check if a phase transition should occur for full_program users.
    Returns a new UserProfile with updated phase if transition fires.
    """
    goal = profile.goals[0] if profile.goals else "general_fitness"
    if goal != "full_program":
        return profile

    # AI-driven mode: let compute_coach_state handle phase transitions based on load/stalls
    deload_mode = "ai_driven"
    if user_id is not None:
        try:
            setting = db.query(AppSetting).filter(AppSetting.key == "coach_deload_mode", AppSetting.user_id == user_id).first()
            if setting and setting.value:
                deload_mode = str(setting.value)
        except Exception:
            pass
    if deload_mode == "ai_driven":
        return profile

    current_phase = profile.current_phase or "foundation"
    min_weeks = _PHASE_MIN_WEEKS.get(current_phase, 4)

    # Determine how long they've been in current phase
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc)

    if profile.phase_start_date:
        try:
            start = datetime.fromisoformat(profile.phase_start_date)
            if start.tzinfo is None:
                start = start.replace(tzinfo=timezone.utc)
            weeks_in_phase = (now - start).days / 7.0
        except (ValueError, TypeError):
            weeks_in_phase = 0
    else:
        weeks_in_phase = 0

    # Check if minimum time has passed
    if weeks_in_phase < min_weeks:
        return profile

    # Check performance data: query recent SetLogs to assess readiness
    from models import SetLog
    user_id = getattr(profile, "user_id", None)
    if user_id is None:
        return profile  # can't evaluate without user_id

    recent_logs = (
        db.query(SetLog)
        .filter(SetLog.user_id == user_id)
        .order_by(SetLog.created_at.desc())
        .limit(50)
        .all()
    )

    # Transition logic based on phase
    should_transition = False
    next_phase = current_phase  # default: stay in current phase

    if current_phase == "foundation" and weeks_in_phase >= _PHASE_MIN_WEEKS["foundation"]:
        # After foundation, move to strength
        should_transition = True
        next_phase = "strength"

    elif current_phase == "strength" and weeks_in_phase >= _PHASE_MIN_WEEKS["strength"]:
        # Check if they're stalling: low completion rate or high RIR
        if len(recent_logs) >= 6:
            completion_rates = [getattr(log, "reps_completed", 0) / max(getattr(log, "reps_target", 1), 1) for log in recent_logs if getattr(log, "reps_target", 0) > 0]
            avg_completion = sum(completion_rates) / len(completion_rates) if completion_rates else 1.0
            if avg_completion < 0.7:  # consistently missing reps
                should_transition = True
                next_phase = "hypertrophy"
            else:
                # Continue strength or switch to hypertrophy based on time
                if weeks_in_phase >= 8:
                    should_transition = True
                    next_phase = "hypertrophy"
        else:
            # Not enough data yet, continue strength
            should_transition = False

    elif current_phase == "hypertrophy" and weeks_in_phase >= _PHASE_MIN_WEEKS["hypertrophy"]:
        # After hypertrophy, go to deload
        should_transition = True
        next_phase = "deload"

    elif current_phase == "deload" and weeks_in_phase >= _PHASE_MIN_WEEKS["deload"]:
        # After deload, alternate strength/hypertrophy based on history
        history = profile.phase_history or []
        if "hypertrophy" in history[-2:]:
            next_phase = "strength"
        else:
            next_phase = "hypertrophy"
        should_transition = True

    if not should_transition:
        return profile

    # Build updated profile
    new_history = list(profile.phase_history) + [current_phase]
    return UserProfile(
        **{
            **profile.__dict__,
            "current_phase": next_phase,
            "phase_start_date": now.isoformat(),
            "phase_history": new_history,
            "goals": [_PHASE_GOAL.get(next_phase, "general_fitness")],
        }
    )

# ---------------------------------------------------------------------------
# Main generator
# ---------------------------------------------------------------------------

def generate_workout(db: Session, profile: UserProfile, user_id: Optional[int] = None) -> dict:
    """Build a deterministic workout plan from a UserProfile."""
    rng = _seed(profile)

    # Phase rotation: if goal is full_program, compute current phase and effective goal
    effective_goal = profile.goals[0] if profile.goals else "general_fitness"
    if effective_goal == "full_program":
        profile = _maybe_transition_phase(profile, db, user_id)
        effective_goal = _PHASE_GOAL.get(profile.current_phase, "general_fitness")

    base_sets, max_sets, base_reps, max_reps = _goal_volume.get(effective_goal, _goal_volume["general_fitness"])

    # Deload: cut volume by half
    if profile.current_phase == "deload":
        base_sets = max(1, base_sets // 2)
        max_sets = max(base_sets, max_sets // 2)

    if effective_goal in ["strength"]:
        rest = 150
    elif effective_goal in ["endurance", "weight_loss"]:
        rest = 45
    else:
        rest = 75

    target_exercises = max(3, min(8, profile.minutes_per_session // 8))
    # Use explicit progression_type if set, otherwise fall back to experience-based default
    progression_type = getattr(profile, "progression_type", None) or _EXPERIENCE_PROGRESSION.get(profile.experience, "linear")

    filtered, lower = _filter_exercises(db, profile.equipment, profile.limitations, profile.focus)
    if not filtered:
        filtered, _ = _filter_exercises(db, "bodyweight_only", [], profile.focus)

    # Check for explicit week_schedule in profile (from AI coach)
    week_schedule = getattr(profile, "week_schedule", None)
    if week_schedule:
        groups = _build_from_week_schedule(
            db, profile, week_schedule, rng, base_sets, max_sets,
            base_reps, max_reps, rest, target_exercises, filtered, lower, progression_type
        )
    # Route to template-based builder for weight training modalities
    elif profile.modality in {"traditional_weight_training", "bodybuilding", "powerlifting"}:
        groups = _build_weight_training_days(db, profile, rng, base_sets, max_sets,
                                              base_reps, max_reps, rest, target_exercises,
                                              filtered, lower, progression_type)
    elif profile.modality == "hiit":
        groups = _build_hiit(db, profile, rng, base_sets, max_sets, base_reps, max_reps,
                             rest, target_exercises, filtered, lower, progression_type)
    elif profile.modality == "cardio":
        groups = _build_cardio(db, profile, rng, base_sets, max_sets, base_reps, max_reps,
                               rest, target_exercises, filtered, lower, progression_type)
    else:
        # Default to traditional weight training
        groups = _build_weight_training_days(db, profile, rng, base_sets, max_sets,
                                              base_reps, max_reps, rest, target_exercises,
                                              filtered, lower, progression_type)

    # Modality mix: append pure cardio days if needed
    if profile.modality in {"traditional_weight_training", "bodybuilding", "powerlifting", "hiit", "cardio"}:
        mix = getattr(profile, "modality_mix", "single")
        cardio_days = getattr(profile, "cardio_days_per_week", 0)
        if mix == "separate_days" and cardio_days > 0:
            for _ in range(cardio_days):
                cardio_day = _build_wildcard_day(db, profile, rng, progression_type, filtered, lower, force_cardio=True)
                if cardio_day.get("exercises"):
                    groups.append(cardio_day)
        elif mix == "both" and cardio_days > 0:
            for _ in range(cardio_days):
                cardio_day = _build_wildcard_day(db, profile, rng, progression_type, filtered, lower, force_cardio=True)
                if cardio_day.get("exercises"):
                    groups.append(cardio_day)
        elif mix == "mostly_primary" and cardio_days > 0:
            # Attach cardio to lifting days via cardio_timing (already handled in weight training builder)
            # Add a smaller number of pure cardio days
            pure_cardio_days = max(1, cardio_days - 1)
            for _ in range(pure_cardio_days):
                cardio_day = _build_wildcard_day(db, profile, rng, progression_type, filtered, lower, force_cardio=True)
                if cardio_day.get("exercises"):
                    groups.append(cardio_day)

    if not groups:
        groups.append({"name": "Full Body Day 1", "exercises": []})

    total_days = len(groups)
    modality_label = _modality_labels.get(profile.modality, "Traditional Weight Training")

    return {
        "name": f"{modality_label} Plan",
        "description": f"{total_days} days/week, {profile.minutes_per_session} min, {effective_goal}, {profile.experience}",
        "groups": groups,
    }


def _build_weight_training_days(
    db: Session,
    profile: UserProfile,
    rng: random.Random,
    base_sets: int,
    max_sets: int,
    base_reps: int,
    max_reps: int,
    rest: int,
    target_exercises: int,
    filtered: List[Any],
    lower: List[Any],
    progression_type: str = "linear",
) -> List[Dict[str, Any]]:
    """Build weight training days using templates based on focus and days_per_week."""
    days = min(profile.days_per_week, 6)
    groups = []

    # --- Auto-route structure based on days_per_week ---
    if days == 1:
        # Full body
        for day_idx in range(days):
            day = _build_day_from_template(db, profile, _FULL_BODY_DAY, rng, progression_type)
            day["name"] = "Full Body"
            groups.append(day)
        return groups

    if days == 2:
        # Upper/Lower
        lower_first = profile.modality in ("powerlifting", "strongman")
        upper_count = 0
        lower_count = 0
        for day_idx in range(days):
            is_upper = (day_idx % 2 == 0 and not lower_first) or (day_idx % 2 == 1 and lower_first)
            if is_upper:
                upper_count += 1
                suffix = f" {chr(64 + upper_count)}"
                day = _build_day_from_template(db, profile, _UPPER_BODY, rng, progression_type,
                                               filtered_override=filtered)
                day["name"] = f"Upper{suffix}"
            else:
                lower_count += 1
                suffix = f" {chr(64 + lower_count)}"
                day = _build_day_from_template(db, profile, _LOWER_BODY, rng, progression_type,
                                               filtered_override=lower)
                day["name"] = f"Lower{suffix}"
            groups.append(day)
        return groups

    if days == 3:
        # PPL once through
        ppl_order = ["push", "pull", "legs"]
        ppl_labels = {"push": "Push", "pull": "Pull", "legs": "Legs"}
        occurrence_counts = {"push": 0, "pull": 0, "legs": 0}
        for day_idx in range(days):
            ppl_key = ppl_order[day_idx % 3]
            occurrence_counts[ppl_key] += 1
            template = _PPL_TEMPLATES[ppl_key]
            day = _build_day_from_template(db, profile, template, rng, progression_type)
            suffix = f" {chr(64 + occurrence_counts[ppl_key])}" if occurrence_counts[ppl_key] > 1 else ""
            day["name"] = f"{ppl_labels[ppl_key]}{suffix}"
            groups.append(day)
        return groups

    if days in (4, 5):
        # Body part split: chest/tris, back/bis, shoulders, legs, arms
        bps_order = ["chest_tris", "back_bis", "shoulders", "legs", "arms"]
        bps_labels = {
            "chest_tris": "Chest & Triceps",
            "back_bis": "Back & Biceps",
            "shoulders": "Shoulders",
            "legs": "Legs & Core",
            "arms": "Arms",
        }
        template_map = {
            "chest_tris": _CHEST_TRICEPS,
            "back_bis": _BACK_BICEPS,
            "shoulders": _SHOULDER_DAY,
            "legs": _LEG_DAY,
            "arms": _ARM_DAY,
        }
        for day_idx in range(days):
            bps_key = bps_order[day_idx % len(bps_order)]
            template = template_map[bps_key]
            day = _build_day_from_template(db, profile, template, rng, progression_type)
            day["name"] = bps_labels[bps_key]
            groups.append(day)
        return groups

    # days == 6, use original focus-based logic
    if profile.focus == "full_body":
        # All days are full body
        for day_idx in range(days):
            day = _build_day_from_template(db, profile, _FULL_BODY_DAY, rng, progression_type)
            day["name"] = "Full Body"
            groups.append(day)

    elif profile.focus == "upper_lower_split":
        # Start with whichever group matches modality priority, then alternate.
        lower_first = profile.modality in ("powerlifting", "strongman")
        upper_count = 0
        lower_count = 0
        for day_idx in range(days):
            is_upper = (day_idx % 2 == 0 and not lower_first) or (day_idx % 2 == 1 and lower_first)
            if is_upper:
                upper_count += 1
                suffix = f" {chr(64 + upper_count)}"
                day = _build_day_from_template(db, profile, _UPPER_BODY, rng, progression_type,
                                               filtered_override=filtered)
                day["name"] = f"Upper{suffix}"
            else:
                lower_count += 1
                suffix = f" {chr(64 + lower_count)}"
                day = _build_day_from_template(db, profile, _LOWER_BODY, rng, progression_type,
                                               filtered_override=lower)
                day["name"] = f"Lower{suffix}"
            groups.append(day)

    elif profile.focus == "push_pull_legs":
        # Rotate push/pull/legs; add A/B suffix when same type repeats
        ppl_order = ["push", "pull", "legs"]
        ppl_labels = {"push": "Push", "pull": "Pull", "legs": "Legs"}
        occurrence_counts = {"push": 0, "pull": 0, "legs": 0}
        for day_idx in range(days):
            ppl_key = ppl_order[day_idx % 3]
            occurrence_counts[ppl_key] += 1
            template = _PPL_TEMPLATES[ppl_key]
            day = _build_day_from_template(db, profile, template, rng, progression_type)
            suffix = f" {chr(64 + occurrence_counts[ppl_key])}" if occurrence_counts[ppl_key] > 1 else ""
            day["name"] = f"{ppl_labels[ppl_key]}{suffix}"
            groups.append(day)

    elif profile.focus == "body_part_split":
        # Rotate body part days; add A/B suffix when same group repeats in 6-day weeks
        bps_order = ["chest_tris", "back_bis", "legs", "shoulders", "arms"]
        bps_labels = {
            "chest_tris": "Chest & Triceps",
            "back_bis": "Back & Biceps",
            "legs": "Legs & Core",
            "shoulders": "Shoulders",
            "arms": "Arms",
        }
        occurrence_counts = {k: 0 for k in bps_order}
        for day_idx in range(days):
            bps_key = bps_order[day_idx % 5]
            occurrence_counts[bps_key] += 1
            template_map = {
                "chest_tris": _CHEST_TRICEPS,
                "back_bis": _BACK_BICEPS,
                "legs": _LEG_DAY,
                "shoulders": _SHOULDER_DAY,
                "arms": _ARM_DAY,
            }
            template = template_map[bps_key]
            day = _build_day_from_template(db, profile, template, rng, progression_type)
            suffix = f" {chr(64 + occurrence_counts[bps_key])}" if occurrence_counts[bps_key] > 1 else ""
            day["name"] = f"{bps_labels[bps_key]}{suffix}"
            groups.append(day)

    else:
        # Unknown focus, default to full body
        for day_idx in range(days):
            day = _build_day_from_template(db, profile, _FULL_BODY_DAY, rng, progression_type)
            day["name"] = f"Full Body Day {day_idx + 1}"
            groups.append(day)

    return groups


def _build_from_week_schedule(
    db: Session,
    profile: UserProfile,
    week_schedule: Dict[str, str],
    rng: random.Random,
    base_sets: int,
    max_sets: int,
    base_reps: int,
    max_reps: int,
    rest: int,
    target_exercises: int,
    filtered: List[Any],
    lower: List[Any],
    progression_type: str = "linear",
) -> List[Dict[str, Any]]:
    """Build days from an explicit week_schedule object."""
    groups = []
    day_names = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]

    # Weight training modality builders
    weight_modalities = {
        "traditional_weight_training", "bodybuilding", "powerlifting",
        # Common aliases the AI coach may emit
        "strength", "hypertrophy", "weight_training",
    }
    # Simple modality builders
    simple_modality_builders = {
        "hiit": _build_hiit,
        "cardio": _build_cardio,
    }

    # Template mapping for weight training focus types
    focus_templates = {
        "full_body": _FULL_BODY_DAY,
        "upper_lower_split": _UPPER_BODY,
        "push_pull_legs": _PUSH_DAY,  # Will rotate
        "body_part_split": _CHEST_TRICEPS,  # AI coach should provide explicit day types in schedule
        "chest": _CHEST_DAY,
        "back": _BACK_DAY,
        "shoulders": _SHOULDER_DAY,
        "legs": _LEG_DAY,
        "arms": _ARM_DAY,
        "chest_triceps": _CHEST_TRICEPS,
        "back_biceps": _BACK_BICEPS,
        "upper": _UPPER_BODY,
        "lower": _LOWER_BODY,
    }

    for day_idx, day_name in enumerate(day_names):
        modality = week_schedule.get(day_name, "rest")
        if modality == "rest" or modality == "":
            continue

        if modality in weight_modalities:
            # Use the profile's focus to pick a template
            template = focus_templates.get(profile.focus, _FULL_BODY_DAY)
            # For split templates, pass the correct filtered list
            if template is _UPPER_BODY:
                override = filtered
            elif template is _LOWER_BODY:
                override = lower
            else:
                override = filtered
            day = _build_day_from_template(db, profile, template, rng, progression_type,
                                           filtered_override=override)
            day["name"] = f"{day_name.title()} — {day['name']}"
            groups.append(day)

        elif modality in simple_modality_builders:
            # Use simple modality builder (HIIT, Cardio, etc.)
            builder = simple_modality_builders[modality]
            day_groups = builder(db, profile, rng, base_sets, max_sets, base_reps, max_reps,
                                 rest, target_exercises, filtered, lower, progression_type)
            if day_groups:
                groups.append(day_groups[0])

        else:
            # Unknown modality, default to full body template
            day = _build_day_from_template(db, profile, _FULL_BODY_DAY, rng, progression_type)
            day["name"] = f"{day_name.title()} — {day['name']}"
            groups.append(day)

    return groups


# Alias for backwards compatibility
def _generate_workout_draft(db: Session, profile: dict) -> dict:
    """Legacy wrapper so main.py still works during migration."""
    from intake import normalize_questionnaire
    p = normalize_questionnaire(profile) if isinstance(profile, dict) else profile
    return generate_workout(db, p)


# ---------------------------------------------------------------------------
# Nutrition (kept here to keep services thin)
# ---------------------------------------------------------------------------

def generate_meal_plan(profile: UserProfile) -> Optional[dict]:
    """Build a deterministic meal plan from a UserProfile.
    
    Returns None if required nutrition fields are not yet populated
    (nutrition questionnaire is out of scope for current release).
    """
    # Nutrition fields not yet in questionnaire — return None until nutrition flow is built
    return None

    # Keep below code for when nutrition is re-enabled:
    # if not profile.weight_kg or not profile.height_cm or not profile.sex or not getattr(profile, "age_range", None):
    #     return None
    # ...

# ---------------------------------------------------------------------------
# Model Picker — Single Double Progression Model
# ---------------------------------------------------------------------------

# Block mode → rep targets
# All blocks use Double Progression: work within floor→cap, hit cap → increase weight
# Per-block effort targets. Foundation's ~6 is a Foundation parameter only;
# other blocks intentionally keep the same neutral value until they are tuned.
BLOCK_EFFORT_TARGETS = {
    "foundation": 6,
    "hypertrophy": 6,
    "strength_a": 6,
    "strength_b": 6,
    "strength_peak": 6,
    "maintenance": 6,
}


def get_effort_target(block_mode: str) -> int:
    return BLOCK_EFFORT_TARGETS.get(block_mode, 6)


BLOCK_REP_TARGETS = {
    "foundation": {"rep_floor": 8, "rep_cap": 10, "increment": 5},
    "hypertrophy": {"rep_floor": 10, "rep_cap": 12, "increment": 3},
    "strength_a": {"rep_floor": 8, "rep_cap": 10, "increment": 5},
    "strength_b": {"rep_floor": 6, "rep_cap": 8, "increment": 5},
    "strength_peak": {"rep_floor": 3, "rep_cap": 5, "increment": 5},
    "maintenance": {"rep_floor": 10, "rep_cap": 12, "increment": 0},  # no progression, RPE 5 cap
}

# Block cycle order (for advancement)
BLOCK_SEQUENCE = [
    "foundation",
    "hypertrophy",
    "strength_a",
    "strength_b",
    "maintenance",
]

# Block phase numbers (for display)
BLOCK_PHASES = {
    "foundation": 1,
    "hypertrophy": 2,
    "strength_a": 3,
    "strength_b": 4,
    "maintenance": 5,
}

# Phase sequence (ordered list for advancement)
PHASE_SEQUENCE = [
    "foundation_1",
    "hypertrophy",
    "strength_a",
    "strength_b",
    "strength_peak",
    "deload",
]

# Phase advancement thresholds (minimum weeks in phase before allowing advance)
PHASE_ADVANCEMENT_THRESHOLDS = {
    "foundation_1": 6,     # Build foundation base - 6 weeks consistent effort
    "hypertrophy": 4,      # Volume accumulation
    "strength_a": 3,       # 3 weeks at 8-10 reps
    "strength_b": 2,       # 2 weeks at 6-8 reps
    "strength_peak": 1,    # 1 week at 3-5 reps (peak)
    "deload": 1,           # Always short
}

# Re-entry detection: phases that indicate user is coming back after a break
# (any phase not in this list transitioning to foundation_1 triggers re-entry)
REENTRY_PHASES = {
    "hypertrophy",
    "strength_a",
    "strength_b",
    "strength_peak",
    "deload",
}


def can_advance_phase(
    current_phase: str,
    weeks_in_phase: int,
    allow_reentry: bool = False,
) -> tuple[bool, str]:
    """
    Check if the current phase can be advanced.

    Args:
        current_phase: The current phase name
        weeks_in_phase: Number of weeks spent in current phase
        allow_reentry: If True, allow transition to foundation_1 from any phase

    Returns:
        (can_advance, reason) — can_advance is True if phase can advance,
        reason explains why not if can_advance is False
    """
    if current_phase not in PHASE_SEQUENCE:
        return False, f"Unknown phase: {current_phase}"

    # Check minimum weeks
    min_weeks = PHASE_ADVANCEMENT_THRESHOLDS.get(current_phase, 2)
    if weeks_in_phase < min_weeks:
        return False, f"Need {min_weeks - weeks_in_phase} more week(s) in {current_phase} (have {weeks_in_phase})"

    # Deload loops back into hypertrophy; no phase is terminal.
    return True, "Ready to advance"


# Legacy numeric phases map onto the current six-phase sequence by position.
NUMERIC_PHASE_MAP = {str(i + 1): phase for i, phase in enumerate(PHASE_SEQUENCE)}


def normalize_phase(phase) -> str | None:
    """Single source of truth for legacy numeric -> descriptive phase names."""
    if phase is None:
        return None
    text = str(phase)
    return NUMERIC_PHASE_MAP.get(text, text)


def get_next_phase(current_phase: str) -> str | None:
    """
    Get the next phase in the sequence.

    Args:
        current_phase: The current phase name

    Returns:
        The next phase name, or None if current is the final phase
    """
    if current_phase not in PHASE_SEQUENCE:
        return None
    current_idx = PHASE_SEQUENCE.index(current_phase)
    if current_phase == "deload":
        return "hypertrophy"  # cycle back after the deload week
    return PHASE_SEQUENCE[current_idx + 1]


def is_reentry_to_foundation(previous_phase: str, current_phase: str) -> bool:
    """
    Check if transitioning to foundation_1 from a non-foundation phase (re-entry).

    Args:
        previous_phase: The phase being transitioned from
        current_phase: The phase being transitioned to

    Returns:
        True if this is a re-entry transition
    """
    if current_phase != "foundation_1":
        return False
    return previous_phase in REENTRY_PHASES or previous_phase == "foundation_1"


def get_block_mode_for_phase(phase: str) -> str:
    """
    Map a phase name to its block_mode for model_picker.

    Args:
        phase: The phase name (e.g., "foundation_1", "hypertrophy")

    Returns:
        The corresponding block_mode string
    """
    phase_to_block = {
        "foundation_1": "foundation",
        "hypertrophy": "hypertrophy",
        "strength_a": "strength_a",
        "strength_b": "strength_b",
        "strength_peak": "strength_peak",  # Uses StrengthCModel (3-5 reps)
        "deload": "maintenance",  # Deload uses MaintenanceModel (-20% load)
    }
    return phase_to_block.get(phase, "foundation")


def get_block_targets(block_mode: str) -> dict:
    """
    Get rep targets for a given block mode.
    
    Returns:
        {
            rep_floor: int,      # minimum reps to aim for
            rep_cap: int,        # maximum reps before increasing weight
            increment: float,    # weight increase in lbs when hitting rep_cap
        }
    """
    return BLOCK_REP_TARGETS.get(block_mode, {"rep_floor": 8, "rep_cap": 10, "increment": 5})


# ---------------------------------------------------------------------------
# Model classes — one per block mode
# Each model has a compute() method that returns a full prescription.
# The frontend's rules.ts (linearRule, doubleRule) is the reference for the
# progression logic. These models replace that logic in the backend.
# ---------------------------------------------------------------------------

def _effective_increment(base: float, ai_sensitivity: float | None = None) -> float:
    """Apply AI progression sensitivity to base increment. Matches frontend effectiveIncrement."""
    if ai_sensitivity is None:
        return base
    return round(base * ai_sensitivity, 1)


def _build_prescription(
    next_weight: float,
    next_reps: int,
    next_sets: int,
    rest_seconds: int,
    coaching_message: str,
    workload_status: str,
    prescription_type: str,
    is_deload: bool,
    exercise_name: str = "",
    routine_name: str = "",
    is_set_target: bool = False,
) -> dict:
    """Build a prescription dict. Matches frontend buildPrescription."""
    min_weight = 5
    rounded = round(next_weight / 5) * 5
    return {
        "next_weight": max(min_weight, rounded),
        "next_reps": next_reps,
        "next_sets": next_sets,
        "rest_seconds": rest_seconds,
        "coaching_message": coaching_message,
        "workload_status": workload_status,
        "prescription_type": prescription_type,
        "is_deload": is_deload,
        "exercise_name": exercise_name,
        "routine_name": routine_name,
        "is_set_target": is_set_target,
    }


def _get_top_set(history: list) -> dict | None:
    """Get the most recent set from history. Returns None if history is empty."""
    if not history:
        return None
    # history items are SetRecord dicts with actual_weight, actual_reps, effort, form_quality
    # History is ordered most-recent-first (from DB query), so [0] is the latest
    return history[0]


def _get_block_name(block_mode: str) -> str:
    """Get a human-readable block name for a block mode."""
    return {
        "foundation": "Foundation Block",
        "hypertrophy": "Hypertrophy Block",
        "strength_a": "Strength Block — Phase A",
        "strength_b": "Strength Block — Phase B",
        "maintenance": "Maintenance / Deload Block",
    }.get(block_mode, f"{block_mode.replace('_', ' ').title()} Block")


class LinearModel:
    """
    Linear progression model. Reference: frontend rules.ts linearRule (lines 445-551).
    
    Linear progression: add weight each session, let reps find their level.
    Rep targets slide naturally from 8-10 down to 6-8 as weight increases.
    When reps stall at 6-8, the block ends and auto-switches to Double Progression.
    """
    
    def compute(
        self,
        exercise: dict,
        history: list,
        block_state: dict | None = None,
        *,
        block_mode: str = "strength_b",
        week_number: int = 1,
        reps_target: int | None = None,
        increment: int | None = None,
        context: dict | None = None,
        phase: str | None = None,
    ) -> dict:
        """
        Compute the prescription for a linear progression exercise.
        
        Args:
            exercise: Exercise data dict with id, name, is_compound attributes
            history: List of past set logs (dicts with actual_weight, actual_reps, effort, form_quality)
            block_state: Block state dict (optional)
            block_mode: Current block mode
            week_number: Current week number
            reps_target: Target reps for this exercise
            increment: Weight increment in lbs
            context: Optional context dict with:
                - is_set_target: bool — True when computing for Set 2+ (has seed set)
                - last_session_data: dict — last session's set log data (for Set 1 message)
                - previous_set_data: dict — previous set's data (for Set 2+ message)
        
        Returns:
            {
                suggested_weight: float,
                rep_floor: int,
                rep_cap: int,
                increment: float,
                coaching_message: str,
                block_name: str,
                should_increase: bool,
                next_weight: float,
                next_reps: int,
                next_sets: int,
                rest_seconds: int,
                workload_status: str,
                prescription_type: str,
                is_deload: bool,
            }
        """
        preset = BLOCK_REP_TARGETS.get(block_mode, BLOCK_REP_TARGETS["strength_b"])
        rep_floor = preset.get("rep_floor", 8)
        rep_cap = preset.get("rep_cap", 10)
        base_increment = preset.get("increment", 5)
        inc = _effective_increment(increment if increment is not None else base_increment)
        
        top_set = _get_top_set(history)
        is_set_target = context.get("is_set_target", False) if context else False
        exercise_name = exercise.get("name", "this exercise") if isinstance(exercise, dict) else getattr(exercise, "name", "this exercise")
        routine_name = exercise.get("routine_name", None) if isinstance(exercise, dict) else getattr(exercise, "routine_name", None)
        
        if not top_set:
            # No history — first set; use estimated starting weight
            coaching_message = "Starting your linear progression. Weight will increase each session — reps will find their level. Aim for 8-10 reps to start, and as weight goes up, reps will naturally slide toward 6-8."
            starting_weight = _estimate_starting_weight(exercise)
            return {
                "suggested_weight": starting_weight,
                "rep_floor": rep_floor,
                "rep_cap": rep_cap,
                "increment": inc,
                "coaching_message": coaching_message,
                "block_name": _get_block_name(block_mode),
                "should_increase": False,
                "next_weight": starting_weight,
                "next_reps": reps_target or 6,
                "next_sets": 3,
                "rest_seconds": 90,
                "workload_status": "moderate",
                "prescription_type": "linear",
                "is_deload": False,
            }
        
        # Has history — apply linear progression logic
        weight = top_set.get("actual_weight", 0) or 0.0
        reps = top_set.get("actual_reps", 0) or 0
        effort = top_set.get("effort", None)
        form_quality = top_set.get("form_quality", None)
        
        reps_target_val = reps_target if reps_target is not None else 6
        rep_floor_local = 6 if reps_target_val <= 6 else 8
        held_weight = round(weight)
        
        held = False
        status = "moderate"
        next_weight = weight
        next_reps = reps_target_val
        
        # Gate 1: form broke -> hold (hard)
        if form_quality is not None and form_quality >= 2:
            held = True
            status = "hard"
            next_weight = weight
            next_reps = reps
        # Gate 2: form struggled -> hold (moderate)
        elif form_quality is not None and form_quality == 1:
            held = True
            next_weight = weight
            next_reps = reps
        # Gate 3 (set 2+ only): reps below rep floor -> hold (hard)
        elif is_set_target and reps < rep_floor_local:
            held = True
            status = "hard"
            next_weight = weight
            next_reps = reps
        # Gate 4: high effort (9-10)
        elif is_hard(effort):
            if reps <= rep_floor_local + 1:
                held = True
                next_weight = weight
                next_reps = reps
            else:
                next_weight = weight + inc
                next_reps = reps_target_val
        # Gate 5: easy effort (1-3) -> increase
        elif is_easy(effort):
            status = "easy"
            next_weight = weight + inc
            next_reps = reps_target_val
        # Gate 6: default -> increase (moderate)
        else:
            next_weight = weight + inc
            next_reps = reps_target_val
        
        should_increase = next_weight > weight
        # Set 2+ coaching message: personalized based on actual performance
        if is_set_target:
            if should_increase:
                coaching_message = (
                    f"You hit {reps} reps" + (f" with effort {effort}" if effort is not None else "") + ". "
                    f"Great work — we're increasing to {next_weight:.0f} lbs. "
                    f"Linear progression: add weight each session and let reps find their level. "
                    f"Start with 8-10 reps, and as weight increases, reps will naturally slide toward 6-8. "
                    f"Consistency across sessions is what drives progress here."
                )
            else:
                coaching_message = (
                    f"You hit {reps} reps" + (f" with effort {effort}" if effort is not None else "") + ". "
                    f"Stay at {next_weight:.0f} lbs — aim for {rep_cap} reps next set. "
                    f"Linear progression: if reps stall at 6-8, the block ends and we switch to double progression. "
                    f"Keep pushing — consistency across sessions is what drives progress."
                )
        else:
            # Set 1 (session target) keeps the phase-appropriate coaching message
            coaching_message = "Linear progression — add weight each session and let reps find their level. Start with 8-10 reps, and as weight increases, reps will naturally slide toward 6-8. Consistency across sessions is what drives progress here."

        return {
            "suggested_weight": round(next_weight, 1),
            "rep_floor": rep_floor,
            "rep_cap": rep_cap,
            "increment": inc,
            "coaching_message": coaching_message,
            "block_name": _get_block_name(block_mode),
            "should_increase": should_increase,
            "next_weight": round(next_weight, 1),
            "next_reps": next_reps,
            "next_sets": 3,
            "rest_seconds": 90,
            "workload_status": status,
            "prescription_type": "linear",
            "is_deload": False,
        }

# ============================================================================
# Phase-Agnostic Foundation Logic Functions
# These functions work for any phase by accepting phase parameters.
# To use for other phases, just pass different params.
# ============================================================================

def _round_to_nearest_5_int(weight: float) -> int:
    """Round weight to nearest 5 lbs and return as int."""
    return int(round(weight / 5.0) * 5)


def calculate_weighted_avg_weight(
    sets_data: list,
    target_reps: int = 10,
    target_effort: int = 6,
):
    """
    Calculate weighted average weight based on effort factors.
    
    Only includes sets that hit the target reps. Weights with effort closer
    to target_effort count more in the average.
    
    Args:
        sets_data: List of dicts with weight, reps, effort keys
        target_reps: Target reps to consider a set "successful"
        target_effort: Target effort level (6 for Foundation)
    
    Returns:
        Weighted average weight rounded to nearest 5, or None if no successful sets
    """
    successful_sets = [s for s in sets_data if s.get("reps", 0) >= target_reps]
    
    if not successful_sets:
        return None
    
    total_weighted = 0.0
    total_factor = 0.0
    
    for s in successful_sets:
        weight = s.get("weight", 0) or 0.0
        effort = normalize_effort(s.get("effort"))
        factor = 1.0 / (abs(effort - target_effort) + 1.0)
        total_weighted += weight * factor
        total_factor += factor
    
    if total_factor == 0:
        return None
    
    weighted_avg = total_weighted / total_factor
    return _round_to_nearest_5_int(weighted_avg)


def calculate_next_session_weight(
    sets_data: list,
    target_reps: int = 10,
    target_effort: int = 6,
    increment: int = 5,
) -> int:
    """
    Calculate starting weight for next session based on current session performance.
    """
    if not sets_data:
        return 0
    
    all_hit = all(s.get("reps", 0) >= target_reps for s in sets_data)
    weighted_avg = calculate_weighted_avg_weight(sets_data, target_reps, target_effort)
    
    if weighted_avg is None:
        return _round_to_nearest_5_int(sets_data[0].get("weight", 0) or 0)
    
    if all_hit:
        return _round_to_nearest_5_int(weighted_avg + increment)
    else:
        return weighted_avg


def analyze_session(
    sets_data: list,
    target_reps: int = 10,
    target_effort: int = 6,
):
    """
    Analyze a session to determine progression status and messaging context.
    """
    if not sets_data:
        return {
            "all_hit_target": False,
            "self_progressed": False,
            "avg_effort": 0.0,
            "first_set_effort": None,
            "first_set_too_heavy": False,
            "first_set_too_light": False,
            "last_set_effort": None,
            "successful_weights": [],
        }
    
    all_hit = all(s.get("reps", 0) >= target_reps for s in sets_data)
    
    weights = [s.get("weight", 0) or 0 for s in sets_data]
    unique_weights = set(weights)
    self_progressed = len(unique_weights) > 1
    
    efforts = [normalize_effort(s.get("effort")) for s in sets_data]
    avg_effort = sum(efforts) / len(efforts) if efforts else 0.0
    
    first_effort = sets_data[0].get("effort", None)
    last_effort = sets_data[-1].get("effort", None)
    
    first_too_heavy = is_hard(first_effort)
    first_too_light = is_too_easy(first_effort)
    
    successful_weights = [s.get("weight", 0) or 0 for s in sets_data if s.get("reps", 0) >= target_reps]
    
    return {
        "all_hit_target": all_hit,
        "self_progressed": self_progressed,
        "avg_effort": avg_effort,
        "first_set_effort": first_effort,
        "first_set_too_heavy": first_too_heavy,
        "first_set_too_light": first_too_light,
        "last_set_effort": last_effort,
        "successful_weights": successful_weights,
    }


def build_session_target_message(
    sets_data: list,
    next_weight: int,
    params: dict,
) -> str:
    """Build session target message (Set 1)."""
    if not sets_data:
        return f"Starting {params.get('phase_name', 'Foundation')} — {params.get('phase_goal', '')}"
    
    target_reps = params.get("target_reps", 10)
    phase_name = params.get("phase_name", "Foundation")
    
    set_lines = []
    for i, s in enumerate(sets_data, 1):
        weight = s.get("weight", 0) or 0
        reps = s.get("reps", 0) or 0
        effort = s.get("effort", None)
        effort_str = f"E-{effort}" if effort is not None else ""
        set_lines.append(f"   - Set {i}: {weight:.0f} lbs × {reps} reps {effort_str}")
    
    analysis = analyze_session(sets_data, target_reps, params.get("target_effort", 6))
    
    if analysis["all_hit_target"]:
        direction_text = f"we're increasing to {next_weight} lbs"
    elif analysis["self_progressed"]:
        direction_text = f"we're starting at {next_weight} lbs"
    else:
        direction_text = f"we're continuing at {next_weight} lbs"
    
    first_set = sets_data[0]
    last_date = first_set.get("date", "recently") or "recently"
    
    message = (
        f"Last time we did {first_set.get('name', 'this exercise')} on {last_date}, "
        f"you completed {len(sets_data)} sets:\n"
        f"{chr(10).join(set_lines)}\n"
        f"\n"
        f"Today, {direction_text} for {target_reps} reps."
    )
    
    if analysis["all_hit_target"] and not analysis["self_progressed"]:
        message += (
            f"\n\nYou hit {target_reps} reps on all sets — you're progressing. "
            f"The goal of {phase_name} is to hit {target_reps} reps on ALL sets at the SAME weight, "
            f"with effort ~{params.get('target_effort', 6)} on the first set. "
            f"You hit {target_reps} on all sets — let's increase to {next_weight} and build consistency there before moving up again."
        )
    elif analysis["self_progressed"]:
        successful_count = len(analysis["successful_weights"])
        total_count = len(sets_data)
        message += (
            f"\n\nYou worked through {len(set_lines)} different weights this session. "
            f"You hit {target_reps} reps on {successful_count} of {total_count} sets."
        )
        if analysis["all_hit_target"]:
            message += (
                f"\n\nThe goal of {phase_name} is to hit {target_reps} reps on ALL sets at the SAME weight, "
                f"with effort ~{params.get('target_effort', 6)} on the first set. "
                f"Let's build consistency at {next_weight} before moving up."
            )
        else:
            message += (
                f"\n\nThe goal of {phase_name} is to hit {target_reps} reps on ALL sets at the SAME weight, "
                f"with effort ~{params.get('target_effort', 6)} on the first set. "
                f"You proved {next_weight} works — let's build consistency there before moving up. "
                f"Remember: in double progression, we keep the same weight for all sets."
            )
    else:
        message += (
            f"\n\nThe goal of {phase_name} is to hit {target_reps} reps on ALL sets at the SAME weight, "
            f"with effort ~{params.get('target_effort', 6)} on the first set. "
            f"Let's build consistency at {next_weight}."
        )
    
    return message


def build_set_target_message(
    prev_set: dict,
    current_weight: int,
    params: dict,
    analysis: dict | None = None,
) -> str:
    """Build set target message (Set 2+)."""
    rep_floor = params.get("rep_floor", 8)
    rep_cap = params.get("rep_cap", 10)
    target_effort = params.get("target_effort", 6)
    phase_name = params.get("phase_name", "Foundation")
    is_set_target = params.get("is_set_target", False)
    
    # Support both "weight"/"reps" (for new calculate endpoint) and "actual_weight"/"actual_reps" (for history from DB)
    weight = prev_set.get("weight") or prev_set.get("actual_weight") or 0
    reps = prev_set.get("reps") or prev_set.get("actual_reps") or 0
    effort = prev_set.get("effort", None)
    
    effort_str = f"E-{effort}" if effort is not None else "E-?"
    
    # For Set 2+ (current session), stay at the same weight for all sets.
    # Only increase weight for next session (is_set_target=False).
    if is_set_target:
        next_weight = current_weight
        action_text = f"Stay at {current_weight:.0f} lbs — hit this next set at the same weight"
    elif reps >= rep_cap:
        next_weight = _round_to_nearest_5_int(current_weight + params.get("increment", 5))
        action_text = f"Increase to {next_weight} lbs"
    else:
        next_weight = current_weight
        action_text = f"Stay at {current_weight:.0f} lbs"
    
    message = f"Last set: {weight:.0f} lbs × {reps} reps {effort_str}. {action_text}. Target: {rep_cap} reps."
    
    if analysis:
        if analysis.get("first_set_too_heavy"):
            message += (
                f"\n\nThat first set felt heavy (effort {analysis.get('first_set_effort')}). "
                f"{phase_name} targets effort ~{target_effort} on the first set. "
                f"If you want to build comfort at this weight, stay at {current_weight} and aim for effort ~{target_effort} before we increase next session."
            )
        elif analysis.get("first_set_too_light"):
            message += (
                f"\n\nThat felt light (effort {analysis.get('first_set_effort')}). "
                f"{phase_name} targets effort ~{target_effort}. "
                f"If you felt that was too light, adjust the weight up to where you hit {rep_cap} at effort ~{target_effort}."
            )
        elif analysis.get("self_progressed") and not analysis.get("all_hit_target"):
            successful_weights = analysis.get("successful_weights", [])
            max_weight = max(successful_weights) if successful_weights else current_weight
            message += (
                f"\n\nRemember: in double progression, we keep the same weight for all sets. "
                f"You worked up to {max_weight} this session — "
                f"next session, let's start at {current_weight} for all sets and build consistency there before moving up."
            )
    
    return message


# ============================================================================
# Foundation Parameters (for Phase 5 redesign)
# ============================================================================

FOUNDATION_PARAMS = {
    "target_reps": 10,
    "target_effort": 6,
    "increment": 5,
    "phase_goal": "hit 10 reps on ALL sets at the SAME weight, with effort ~6 on the first set",
    "phase_name": "Foundation",
    "rep_floor": 8,
    "rep_cap": 10,
    "prescription_type": "foundation_double",
}

# ============================================================================
# End of Phase-Agnostic Foundation Logic Functions
# ============================================================================





class FoundationModel:
    """
    Foundation block model. Focus on form, slow eccentrics, no max effort.
    Rep targets: 8-10 reps. RPE 4-6. Connective tissue and motor learning focus.
    
    Heavy compounds replaced or modified to safer variants.
    Weight only added when hitting ceiling of 10 reps consistently.
    """
    
    def compute(
        self,
        exercise: dict,
        history: list,
        block_state: dict | None = None,
        *,
        block_mode: str = "foundation",
        week_number: int = 1,
        reps_target: int | None = None,
        increment: int | None = None,
        context: dict | None = None,
        phase: str | None = None,
    ) -> dict:
        """
        Compute the prescription for a Foundation block exercise.

        Returns full prescription with Foundation-specific coaching message.
        """
        # Determine phase-specific settings
        preset = BLOCK_REP_TARGETS.get(block_mode, BLOCK_REP_TARGETS["foundation"])
        # Foundation: Double progression, RPE 4-6, 8-10 reps
        rep_floor = preset.get("rep_floor", 8)
        rep_cap = preset.get("rep_cap", 10)
        coaching_message = "Foundation 1 — This is where we build your base — movement quality, connective tissue strength, the fundamentals. And honestly, this isn't about going heavy. It's about form, control, getting familiar and comfortable with the weight. We're working in 8-10 reps, and we only add weight when we hit 10 with good form. Keep it smooth, keep it controlled. And take your time getting comfortable with the app too — we'll get there together."
        prescription_type = "foundation_double"
        base_increment = preset.get("increment", 5)
        inc = _effective_increment(increment if increment is not None else base_increment)
        
        top_set = _get_top_set(history)
        is_set_target = context.get("is_set_target", False) if context else False
        exercise_name = exercise.get("name", "this exercise") if isinstance(exercise, dict) else getattr(exercise, "name", "this exercise")
        
        if not top_set:
            coaching_message = "Foundation phase — building movement quality and connective tissue strength. Use double progression: work within 8-10 reps, and only increase weight when you can hit 10 reps with good form. Keep RPE around 4-6 — this is not about max effort."
            starting_weight = _estimate_starting_weight(exercise)
            return {
                "suggested_weight": starting_weight,
                "rep_floor": rep_floor,
                "rep_cap": rep_cap,
                "increment": inc,
                "coaching_message": coaching_message,
                "block_name": _get_block_name(block_mode),
                "should_increase": False,
                "next_weight": starting_weight,
                "next_reps": reps_target or 8,
                "next_sets": 3,
                "rest_seconds": 90,
                "workload_status": "moderate",
                "prescription_type": prescription_type,
                "is_deload": False,
            }
        
        weight = top_set.get("actual_weight", 0) or 0.0
        reps = top_set.get("actual_reps", 0) or 0
        effort = top_set.get("effort", None)
        form_quality = top_set.get("form_quality", None)
        
        reps_target_val = reps_target if reps_target is not None else 8
        held_weight = round(weight)
        
        held = False
        status = "moderate"
        next_weight = weight
        next_reps = reps_target_val
        
        # Foundation-specific gates:
        # - No max effort (effort >= 9 is a concern in Foundation)
        # - Form quality gates (same as linear)
        # - Rep cap (10) hit consistently -> can consider adding weight
        
        if form_quality is not None and form_quality >= 2:
            held = True
            status = "hard"
            next_weight = weight
            next_reps = reps_target_val
        elif form_quality is not None and form_quality == 1:
            held = True
            next_weight = weight
            next_reps = reps_target_val
        elif is_set_target and reps < rep_floor:
            held = True
            status = "hard"
            next_weight = weight
            next_reps = reps
        elif is_hard(effort):
            # Foundation: no max effort — hold weight, but keep rep target in range
            held = True
            status = "hard"
            next_weight = weight
            next_reps = reps_target_val
        elif is_easy(effort):
            # Easy effort — can increase, but conservatively in Foundation
            if reps >= rep_cap:
                next_weight = weight + inc
                next_reps = reps_target_val
            else:
                next_weight = weight
                next_reps = reps_target_val
        else:
            # Default — moderate effort
            if reps >= rep_cap:
                next_weight = weight + inc
                next_reps = reps_target_val
            else:
                next_weight = weight
                next_reps = reps_target_val
        
        should_increase = next_weight > weight
        
        # Set 2+ coaching message: reference previous set performance + progression guidance
        if is_set_target:
            if should_increase:
                coaching_message = (
                    f"You hit {reps} reps" + (f" with effort {effort}" if effort is not None else "") + ". "
                    f"Great work — we're increasing to {next_weight:.0f} lbs. "
                    f"Foundation: stay in the {rep_floor}-{rep_cap} rep range, RPE 4-6, no max effort. "
                    f"Focus on form and slow eccentrics."
                )
            else:
                coaching_message = (
                    f"You hit {reps} reps" + (f" with effort {effort}" if effort is not None else "") + ". "
                    f"Stay at {next_weight:.0f} lbs — aim for {rep_cap} reps next set. "
                    f"Foundation: double progression means we hit the top of the range before adding weight. "
                    f"RPE 4-6, no max effort, focus on form and slow eccentrics."
                )
        else:
            # Set 1 (session target) keeps the phase-appropriate coaching message
            pass  # coaching_message already set above for Foundation 1 or Foundation 2
        
        return {
            "suggested_weight": round(next_weight, 1),
            "rep_floor": rep_floor,
            "rep_cap": rep_cap,
            "increment": inc,
            "coaching_message": coaching_message,
            "block_name": _get_block_name(block_mode),
            "should_increase": should_increase,
            "next_weight": round(next_weight, 1),
            "next_reps": next_reps,
            "next_sets": 3,
            "rest_seconds": 90,
            "workload_status": status,
            "prescription_type": prescription_type,
            "is_deload": False,
        }


class HypertrophyModel:
    """
    Hypertrophy block model. Volume focus — hit the top of the rep range before adding weight.
    Rep targets: 10-12 reps. Increment: 3 lbs. Metabolic stress and capillary density focus.
    """
    
    def compute(
        self,
        exercise: dict,
        history: list,
        block_state: dict | None = None,
        *,
        block_mode: str = "hypertrophy",
        week_number: int = 1,
        reps_target: int | None = None,
        increment: int | None = None,
        context: dict | None = None,
        phase: str | None = None,
    ) -> dict:
        """
        Compute the prescription for a Hypertrophy block exercise.
        
        Returns full prescription with Hypertrophy-specific coaching message.
        """
        preset = BLOCK_REP_TARGETS.get(block_mode, BLOCK_REP_TARGETS["hypertrophy"])
        rep_floor = preset.get("rep_floor", 10)
        rep_cap = preset.get("rep_cap", 12)
        base_increment = preset.get("increment", 3)
        inc = _effective_increment(increment if increment is not None else base_increment)
        
        top_set = _get_top_set(history)
        is_set_target = context.get("is_set_target", False) if context else False
        exercise_name = exercise.get("name", "this exercise") if isinstance(exercise, dict) else getattr(exercise, "name", "this exercise")
        
        if not top_set:
            # No history — first set; use estimated starting weight
            coaching_message = "Hypertrophy block — volume focus for muscle growth. Work in the 10-12 rep range, and only increase weight when you can hit 12 reps with good form. Metabolic stress and time under tension are the priorities. Smaller increments (3 lbs) help smooth progression."
            starting_weight = _estimate_starting_weight(exercise)
            return {
                "suggested_weight": starting_weight,
                "rep_floor": rep_floor,
                "rep_cap": rep_cap,
                "increment": inc,
                "coaching_message": coaching_message,
                "block_name": _get_block_name(block_mode),
                "should_increase": False,
                "next_weight": starting_weight,
                "next_reps": reps_target or 10,
                "next_sets": 3,
                "rest_seconds": 90,
                "workload_status": "moderate",
                "prescription_type": "hypertrophy",
                "is_deload": False,
            }
        
        weight = top_set.get("actual_weight", 0) or 0.0
        reps = top_set.get("actual_reps", 0) or 0
        effort = top_set.get("effort", None)
        form_quality = top_set.get("form_quality", None)
        
        reps_target_val = reps_target if reps_target is not None else 10
        held_weight = round(weight)
        
        held = False
        status = "moderate"
        next_weight = weight
        next_reps = reps_target_val
        
        if form_quality is not None and form_quality >= 2:
            held = True
            status = "hard"
            next_weight = weight
            next_reps = reps_target_val
        elif form_quality is not None and form_quality == 1:
            held = True
            next_weight = weight
            next_reps = reps_target_val
        elif is_set_target and reps < rep_floor:
            held = True
            status = "hard"
            next_weight = weight
            next_reps = reps
        elif is_hard(effort):
            held = True
            status = "hard"
            next_weight = weight
            next_reps = reps_target_val
        elif is_easy(effort):
            status = "easy"
            if reps >= rep_cap:
                next_weight = weight + inc
                next_reps = reps_target_val
            else:
                next_weight = weight
                next_reps = reps_target_val
        else:
            if reps >= rep_cap:
                next_weight = weight + inc
                next_reps = reps_target_val
            else:
                next_weight = weight
                next_reps = reps_target_val
        
        should_increase = next_weight > weight
        # Set 2+ coaching message: personalized based on actual performance
        if is_set_target:
            if should_increase:
                coaching_message = (
                    f"You hit {reps} reps" + (f" with effort {effort}" if effort is not None else "") + ". "
                    f"Great work — we're increasing to {next_weight:.0f} lbs. "
                    f"Hypertrophy: stay in the {rep_floor}-{rep_cap} rep range, focus on volume and time under tension. "
                    f"Smaller increments (3 lbs) help smooth progression — control the weight through the full range of motion."
                )
            else:
                coaching_message = (
                    f"You hit {reps} reps" + (f" with effort {effort}" if effort is not None else "") + ". "
                    f"Stay at {next_weight:.0f} lbs — aim for {rep_cap} reps next set. "
                    f"Hypertrophy: double progression means we hit the top of the range before adding weight. "
                    f"Focus on the mind-muscle connection and controlled eccentrics."
                )
        else:
            # Set 1 (session target) keeps the phase-appropriate coaching message
            coaching_message = "Hypertrophy block — volume focus for muscle growth. Work in the 10-12 rep range, and only increase weight when you can hit 12 reps with good form. Metabolic stress and time under tension are the priorities. Smaller increments (3 lbs) help smooth progression."

        return {
            "suggested_weight": round(next_weight, 1),
            "rep_floor": rep_floor,
            "rep_cap": rep_cap,
            "increment": inc,
            "coaching_message": coaching_message,
            "block_name": _get_block_name(block_mode),
            "should_increase": should_increase,
            "next_weight": round(next_weight, 1),
            "next_reps": next_reps,
            "next_sets": 3,
            "rest_seconds": 90,
            "workload_status": status,
            "prescription_type": "hypertrophy",
            "is_deload": False,
        }


class StrengthAModel:
    """
    Strength Block — Phase A (weeks 1-2). Mechanical tension focus.
    Rep targets: 8-10 reps. Increment: 5 lbs. Heavier starting point than Hypertrophy.
    """
    
    def compute(
        self,
        exercise: dict,
        history: list,
        block_state: dict | None = None,
        *,
        block_mode: str = "strength_a",
        week_number: int = 1,
        reps_target: int | None = None,
        increment: int | None = None,
        context: dict | None = None,
        phase: str | None = None,
    ) -> dict:
        """
        Compute the prescription for a Strength Phase A exercise.
        
        Returns full prescription with Strength A-specific coaching message.
        """
        preset = BLOCK_REP_TARGETS.get(block_mode, BLOCK_REP_TARGETS["strength_a"])
        rep_floor = preset.get("rep_floor", 8)
        rep_cap = preset.get("rep_cap", 10)
        base_increment = preset.get("increment", 5)
        inc = _effective_increment(increment if increment is not None else base_increment)
        
        top_set = _get_top_set(history)
        is_set_target = context.get("is_set_target", False) if context else False
        exercise_name = exercise.get("name", "this exercise") if isinstance(exercise, dict) else getattr(exercise, "name", "this exercise")
        
        if not top_set:
            # No history — first set; use estimated starting weight
            coaching_message = "Strength Phase A — building toward heavier loads. Work in the 8-10 rep range with a focus on mechanical tension. Increase weight when you hit the top of the range with solid form. Heavier starting point than hypertrophy — your body is adapting to more demanding work."
            starting_weight = _estimate_starting_weight(exercise)
            return {
                "suggested_weight": starting_weight,
                "rep_floor": rep_floor,
                "rep_cap": rep_cap,
                "increment": inc,
                "coaching_message": coaching_message,
                "block_name": _get_block_name(block_mode),
                "should_increase": False,
                "next_weight": starting_weight,
                "next_reps": reps_target or 8,
                "next_sets": 3,
                "rest_seconds": 90,
                "workload_status": "moderate",
                "prescription_type": "strength_a",
                "is_deload": False,
            }
        
        weight = top_set.get("actual_weight", 0) or 0.0
        reps = top_set.get("actual_reps", 0) or 0
        effort = top_set.get("effort", None)
        form_quality = top_set.get("form_quality", None)
        
        reps_target_val = reps_target if reps_target is not None else 8
        held_weight = round(weight)
        
        held = False
        status = "moderate"
        next_weight = weight
        next_reps = reps_target_val
        
        if form_quality is not None and form_quality >= 2:
            held = True
            status = "hard"
            next_weight = weight
            next_reps = reps_target_val
        elif form_quality is not None and form_quality == 1:
            held = True
            next_weight = weight
            next_reps = reps_target_val
        elif is_set_target and reps < rep_floor:
            held = True
            status = "hard"
            next_weight = weight
            next_reps = reps
        elif is_hard(effort):
            if reps <= rep_floor + 1:
                held = True
                next_weight = weight
                next_reps = reps_target_val
            else:
                next_weight = weight + inc
                next_reps = reps_target_val
        elif is_easy(effort):
            status = "easy"
            next_weight = weight + inc
            next_reps = reps_target_val
        else:
            next_weight = weight + inc
            next_reps = reps_target_val
        
        should_increase = next_weight > weight
        # Set 2+ coaching message: personalized based on actual performance
        if is_set_target:
            if should_increase:
                coaching_message = (
                    f"You hit {reps} reps" + (f" with effort {effort}" if effort is not None else "") + ". "
                    f"Great work — we're increasing to {next_weight:.0f} lbs. "
                    f"Strength Phase A: building toward heavier loads. Work in the {rep_floor}-{rep_cap} rep range "
                    f"with a focus on mechanical tension. Increase weight when you hit the top of the range with solid form. "
                    f"Heavier starting point than hypertrophy — your body is adapting to more demanding work."
                )
            else:
                coaching_message = (
                    f"You hit {reps} reps" + (f" with effort {effort}" if effort is not None else "") + ". "
                    f"Stay at {next_weight:.0f} lbs — aim for {rep_cap} reps next set. "
                    f"Strength Phase A: focus on mechanical tension and solid form. "
                    f"If you can hit the top of the range consistently, we'll push the weight up. "
                    f"Heavier loads require more recovery — prioritize sleep and nutrition."
                )
        else:
            # Set 1 (session target) keeps the phase-appropriate coaching message
            coaching_message = "Strength Phase A — building toward heavier loads. Work in the 8-10 rep range with a focus on mechanical tension. Increase weight when you hit the top of the range with solid form. Heavier starting point than hypertrophy — your body is adapting to more demanding work."

        return {
            "suggested_weight": round(next_weight, 1),
            "rep_floor": rep_floor,
            "rep_cap": rep_cap,
            "increment": inc,
            "coaching_message": coaching_message,
            "block_name": _get_block_name(block_mode),
            "should_increase": should_increase,
            "next_weight": round(next_weight, 1),
            "next_reps": next_reps,
            "next_sets": 3,
            "rest_seconds": 90,
            "workload_status": status,
            "prescription_type": "strength_a",
            "is_deload": False,
        }


class StrengthBModel:
    """
    Strength Block — Phase B (weeks 3-4). Heavier loads. CNS catching up.
    Rep targets: 6-8 reps. Increment: 5 lbs.
    """
    
    def compute(
        self,
        exercise: dict,
        history: list,
        block_state: dict | None = None,
        *,
        block_mode: str = "strength_b",
        week_number: int = 1,
        reps_target: int | None = None,
        increment: int | None = None,
        context: dict | None = None,
        phase: str | None = None,
    ) -> dict:
        """
        Compute the prescription for a Strength Phase B exercise.
        
        Returns full prescription with Strength B-specific coaching message.
        """
        preset = BLOCK_REP_TARGETS.get(block_mode, BLOCK_REP_TARGETS["strength_b"])
        rep_floor = preset.get("rep_floor", 6)
        rep_cap = preset.get("rep_cap", 8)
        base_increment = preset.get("increment", 5)
        inc = _effective_increment(increment if increment is not None else base_increment)
        
        top_set = _get_top_set(history)
        is_set_target = context.get("is_set_target", False) if context else False
        exercise_name = exercise.get("name", "this exercise") if isinstance(exercise, dict) else getattr(exercise, "name", "this exercise")
        
        if not top_set:
            # No history — first set; use estimated starting weight
            coaching_message = "Strength Phase B — heavier loads, CNS adaptation. Working in the 6-8 rep range now. Increase weight when you hit 8 reps with solid form. Your nervous system is adapting to heavier work — prioritize recovery between sessions."
            starting_weight = _estimate_starting_weight(exercise)
            return {
                "suggested_weight": starting_weight,
                "rep_floor": rep_floor,
                "rep_cap": rep_cap,
                "increment": inc,
                "coaching_message": coaching_message,
                "block_name": _get_block_name(block_mode),
                "should_increase": False,
                "next_weight": starting_weight,
                "next_reps": reps_target or 6,
                "next_sets": 3,
                "rest_seconds": 90,
                "workload_status": "moderate",
                "prescription_type": "strength_b",
                "is_deload": False,
            }
        
        weight = top_set.get("actual_weight", 0) or 0.0
        reps = top_set.get("actual_reps", 0) or 0
        effort = top_set.get("effort", None)
        form_quality = top_set.get("form_quality", None)
        
        reps_target_val = reps_target if reps_target is not None else 6
        held_weight = round(weight)
        
        held = False
        status = "moderate"
        next_weight = weight
        next_reps = reps_target_val
        
        if form_quality is not None and form_quality >= 2:
            held = True
            status = "hard"
            next_weight = weight
            next_reps = reps_target_val
        elif form_quality is not None and form_quality == 1:
            held = True
            next_weight = weight
            next_reps = reps_target_val
        elif is_set_target and reps < rep_floor:
            held = True
            status = "hard"
            next_weight = weight
            next_reps = reps
        elif is_hard(effort):
            if reps <= rep_floor + 1:
                held = True
                next_weight = weight
                next_reps = reps_target_val
            else:
                next_weight = weight + inc
                next_reps = reps_target_val
        elif is_easy(effort):
            status = "easy"
            next_weight = weight + inc
            next_reps = reps_target_val
        else:
            next_weight = weight + inc
            next_reps = reps_target_val
        
        should_increase = next_weight > weight
        # Set 2+ coaching message: personalized based on actual performance
        if is_set_target:
            if should_increase:
                coaching_message = (
                    f"You hit {reps} reps" + (f" with effort {effort}" if effort is not None else "") + ". "
                    f"Great work — we're increasing to {next_weight:.0f} lbs. "
                    f"Strength Phase B: heavier loads, CNS adaptation. Working in the {rep_floor}-{rep_cap} rep range now. "
                    f"Increase weight when you hit the top of the range with solid form. "
                    f"Your nervous system is adapting to heavier work — prioritize recovery between sessions."
                )
            else:
                coaching_message = (
                    f"You hit {reps} reps" + (f" with effort {effort}" if effort is not None else "") + ". "
                    f"Stay at {next_weight:.0f} lbs — aim for {rep_cap} reps next set. "
                    f"Strength Phase B: heavier loads demand more from your CNS. "
                    f"Focus on recovery between sessions — sleep and nutrition matter more here. "
                    f"Solid form at this weight builds the foundation for heavier work."
                )
        else:
            # Set 1 (session target) keeps the phase-appropriate coaching message
            coaching_message = "Strength Phase B — heavier loads, CNS adaptation. Working in the 6-8 rep range now. Increase weight when you hit 8 reps with solid form. Your nervous system is adapting to heavier work — prioritize recovery between sessions."

        return {
            "suggested_weight": round(next_weight, 1),
            "rep_floor": rep_floor,
            "rep_cap": rep_cap,
            "increment": inc,
            "coaching_message": coaching_message,
            "block_name": _get_block_name(block_mode),
            "should_increase": should_increase,
            "next_weight": round(next_weight, 1),
            "next_reps": next_reps,
            "next_sets": 3,
            "rest_seconds": 90,
            "workload_status": status,
            "prescription_type": "strength_b",
            "is_deload": False,
        }


class MaintenanceModel:
    """
    Maintenance / Deload block model. Recovery and structural flushing.
    Rep targets: 10-12 reps. RPE 5 cap. Loads reduced by ~20%.
    No progression — focus on recovery, mobility, and joint health.
    """
    
    def compute(
        self,
        exercise: dict,
        history: list,
        block_state: dict | None = None,
        *,
        block_mode: str = "maintenance",
        week_number: int = 1,
        reps_target: int | None = None,
        increment: int | None = None,
        context: dict | None = None,
        phase: str | None = None,
    ) -> dict:
        """
        Compute the prescription for a Maintenance/Deload block exercise.
        
        Returns full prescription with reduced loads and Maintenance-specific coaching message.
        """
        preset = BLOCK_REP_TARGETS.get(block_mode, BLOCK_REP_TARGETS["maintenance"])
        rep_floor = preset.get("rep_floor", 10)
        rep_cap = preset.get("rep_cap", 12)
        base_increment = preset.get("increment", 0)
        inc = _effective_increment(increment if increment is not None else base_increment)
        
        top_set = _get_top_set(history)
        is_set_target = context.get("is_set_target", False) if context else False
        exercise_name = exercise.get("name", "this exercise") if isinstance(exercise, dict) else getattr(exercise, "name", "this exercise")
        
        # Determine base weight from history (most recent weight)
        base_weight = 0.0
        if history:
            # History is most-recent-first (see _get_top_set). The deload must
            # be taken from recent work, not the oldest logged weight.
            for h in history:
                if isinstance(h, dict):
                    w = h.get("actual_weight", 0)
                elif hasattr(h, "actual_weight"):
                    w = h.actual_weight
                else:
                    w = 0
                if w and w > 0:
                    base_weight = w
                    break
        
        # If no history, use estimated starting weight as base
        if base_weight == 0.0:
            base_weight = _estimate_starting_weight(exercise)
        
        # Apply 20% reduction for deload
        suggested_weight = round(base_weight * 0.8, 1) if base_weight > 0 else 0.0
        
        if not top_set:
            coaching_message = "Deload / Maintenance phase — recovery and structural flushing. Weights are reduced by ~20% from your recent work. Keep reps in the 10-12 range, RPE capped at 5. Focus on mobility, joint health, and active recovery. This is not about progression — it's about coming back stronger next cycle."
            return {
                "suggested_weight": suggested_weight,
                "rep_floor": rep_floor,
                "rep_cap": rep_cap,
                "increment": 0,
                "coaching_message": coaching_message,
                "block_name": _get_block_name(block_mode),
                "should_increase": False,
                "next_weight": suggested_weight,
                "next_reps": reps_target or 10,
                "next_sets": 3,
                "rest_seconds": 90,
                "workload_status": "easy",
                "prescription_type": "maintenance",
                "is_deload": True,
            }
        
        reps_target_val = reps_target if reps_target is not None else 10
        
        coaching_message = "Deload / Maintenance phase — recovery and structural flushing. Weights are reduced by ~20% from your recent work. Keep reps in the 10-12 range, RPE capped at 5. Focus on mobility, joint health, and active recovery. This is not about progression — it's about coming back stronger next cycle."
        
        return {
            "suggested_weight": suggested_weight,
            "rep_floor": rep_floor,
            "rep_cap": rep_cap,
            "increment": 0,
            "coaching_message": coaching_message,
            "block_name": _get_block_name(block_mode),
            "should_increase": False,
            "next_weight": suggested_weight,
            "next_reps": reps_target_val,
            "next_sets": 3,
            "rest_seconds": 90,
            "workload_status": "easy",
            "prescription_type": "maintenance",
            "is_deload": True,
        }


def _round_to_nearest_5(weight: float) -> float:
    """Round weight to nearest 5 pounds."""
    return round(weight / 5) * 5

def resolve_model_transition(previous_phase: str, current_phase: str, prescription: dict) -> dict:
    """
    Adjust prescription weight based on phase transition rules.

    Args:
        previous_phase: The phase being transitioned from (e.g., "foundation_1")
        current_phase: The phase being transitioned to (e.g., "foundation_2")
        prescription: The prescription dict from model_picker

    Returns:
        Modified prescription with adjusted suggested_weight
    """
    # Weight multipliers for each (from, to) phase pair
    PHASE_TRANSITION_MULTIPLIERS = {
        ("hypertrophy", "strength_a"): 1.05,       # Increase (10-12 -> 8-10)
        ("strength_a", "strength_b"): 1.05,        # Increase (8-10 -> 6-8)
        ("strength_b", "strength_peak"): 1.05,     # Increase (6-8 -> 4-6)
        ("strength_peak", "deload"): 0.80,         # -20% deload
        ("deload", "hypertrophy"): 1.05,           # Small increase coming out of deload
    }

    # Special case: Any -> Foundation_1 (re-entry after long break)
    # Only adjust weight — the coaching_message is handled by the model's compute()
    # based on the phase parameter. Set 1 (session_targets) and Set 2+ (calculate)
    # both get the model's phase-appropriate coaching_message.
    if current_phase == "foundation_1" and previous_phase != "foundation_1":
        old_weight = prescription.get("suggested_weight", 0)
        prescription["suggested_weight"] = _round_to_nearest_5(old_weight * 0.85)
        if "next_weight" in prescription:
            prescription["next_weight"] = prescription["suggested_weight"]
        return prescription

    # Apply transition multiplier if rule exists
    key = (previous_phase, current_phase)
    if key in PHASE_TRANSITION_MULTIPLIERS:
        multiplier = PHASE_TRANSITION_MULTIPLIERS[key]
        old_weight = prescription.get("suggested_weight", 0)
        prescription["suggested_weight"] = _round_to_nearest_5(old_weight * multiplier)
        if "next_weight" in prescription:
            prescription["next_weight"] = prescription["suggested_weight"]

    return prescription


def model_picker(
    exercise: any,
    history: list,
    block_state: any = None,
    *,
    block_mode: str = None,
    week_number: int = 1,
    reps_target: int = None,
    increment: int = None,
    is_set_target: bool = False,
) -> dict:
    """
    Determine progression targets for an exercise based on block state and history.
    
    Delegates to the appropriate model class based on block_mode.
    Each model returns a full prescription including coaching_message and block_name.
    
    Args:
        exercise: Exercise data (dict or object with id, name, is_compound attributes)
        history: List of past set logs (dicts with actual_weight, actual_reps, effort, form_quality)
        block_state: DEPRECATED - Use block_mode and week_number instead
        block_mode: Current block mode (foundation, hypertrophy, strength_a, etc.)
        week_number: Current week number
        reps_target: Target reps for this exercise (optional, uses block default if not provided)
        increment: Weight increment in lbs (optional, uses block default if not provided)
        is_set_target: True when computing for Set 2+ (has a seed set from this workout)
    
    Returns:
        Model prescription dict with:
            suggested_weight, rep_floor, rep_cap, increment, coaching_message,
            block_name, should_increase, next_weight, next_reps, next_sets,
            rest_seconds, workload_status, prescription_type, is_deload
    """
    # Resolve block_mode
    if block_state is not None and isinstance(block_state, dict):
        if block_mode is None:
            block_mode = block_state.get("block_mode", "foundation")
        if week_number == 1:
            week_number = block_state.get("week_number", 1)
    elif block_mode is None:
        block_mode = "foundation"
    
    # Build context dict for the model
    context = {"is_set_target": is_set_target} if is_set_target else None
    
    # Delegate to the appropriate model
    model = _get_model_for_block(block_mode)
    # Extract phase from block_state dict if available
    phase = block_state.get("phase") if isinstance(block_state, dict) else None
    prescription = model.compute(
        exercise=exercise,
        history=history,
        block_state=block_state,
        block_mode=block_mode,
        week_number=week_number,
        reps_target=reps_target,
        increment=increment,
        context=context,
        phase=phase,
    )
    return prescription


class StrengthCModel:
    """
    Strength Block — Phase C (Peak week). Max effort, CNS pushed to limit.
    Rep targets: 3-5 reps. Increment: 5 lbs. This is the peak of the strength cycle.
    """

    def compute(
        self,
        exercise: dict,
        history: list,
        block_state: dict | None = None,
        *,
        block_mode: str = "strength_peak",
        week_number: int = 1,
        reps_target: int | None = None,
        increment: int | None = None,
        context: dict | None = None,
        phase: str | None = None,
    ) -> dict:
        """
        Compute the prescription for a Strength Peak (Phase C) exercise.

        Returns full prescription with Peak-specific coaching message.
        """
        preset = BLOCK_REP_TARGETS.get(block_mode, BLOCK_REP_TARGETS["strength_peak"])
        rep_floor = preset.get("rep_floor", 3)
        rep_cap = preset.get("rep_cap", 5)
        base_increment = preset.get("increment", 5)
        inc = _effective_increment(increment if increment is not None else base_increment)

        top_set = _get_top_set(history)
        is_set_target = context.get("is_set_target", False) if context else False
        exercise_name = exercise.get("name", "this exercise") if isinstance(exercise, dict) else getattr(exercise, "name", "this exercise")

        if not top_set:
            # No history — first set; use estimated starting weight
            coaching_message = "Strength Peak — max effort phase. Working in the 3-5 rep range. This is where you push to your limits. Increase weight when you hit 5 reps with solid form. Prioritize recovery — this is demanding work."
            starting_weight = _estimate_starting_weight(exercise)
            return {
                "suggested_weight": starting_weight,
                "rep_floor": rep_floor,
                "rep_cap": rep_cap,
                "increment": inc,
                "coaching_message": coaching_message,
                "block_name": _get_block_name(block_mode),
                "should_increase": False,
                "next_weight": starting_weight,
                "next_reps": reps_target or 5,
                "next_sets": 3,
                "rest_seconds": 120,
                "workload_status": "hard",
                "prescription_type": "strength_peak",
                "is_deload": False,
            }

        weight = top_set.get("actual_weight", 0) or 0.0
        reps = top_set.get("actual_reps", 0) or 0
        effort = top_set.get("effort", None)
        form_quality = top_set.get("form_quality", None)

        reps_target_val = reps_target if reps_target is not None else 5

        held = False
        status = "hard"
        next_weight = weight
        next_reps = reps_target_val

        # Peak phase: very low reps, form is critical
        if form_quality is not None and form_quality >= 2:
            held = True
            next_weight = weight
            next_reps = reps_target_val
        elif form_quality is not None and form_quality == 1:
            held = True
            next_weight = weight
            next_reps = reps_target_val
        elif is_set_target and reps < rep_floor:
            held = True
            next_weight = weight
            next_reps = reps
        elif is_hard(effort):
            # Near max effort — hold unless reps exceeded floor
            if reps >= rep_cap:
                next_weight = weight + inc
                next_reps = reps_target_val
            else:
                held = True
                next_weight = weight
                next_reps = reps_target_val
        elif is_easy(effort):
            # Very light — can push harder
            if reps >= rep_cap:
                next_weight = weight + inc
                next_reps = reps_target_val
            else:
                next_weight = weight
                next_reps = reps_target_val
        else:
            # Moderate effort — typical for peak phase
            if reps >= rep_cap:
                next_weight = weight + inc
                next_reps = reps_target_val
            else:
                next_weight = weight
                next_reps = reps_target_val

        should_increase = next_weight > weight
        # Set 2+ coaching message: personalized based on actual performance
        if is_set_target:
            if should_increase:
                coaching_message = (
                    f"You hit {reps} reps" + (f" with effort {effort}" if effort is not None else "") + ". "
                    f"Great work — we're increasing to {next_weight:.0f} lbs. "
                    f"Strength Peak: max effort phase, working in the {rep_floor}-{rep_cap} rep range. "
                    f"This is where you push to your limits. Increase weight when you hit {rep_cap} reps with solid form. "
                    f"Prioritize recovery — this is demanding work."
                )
            else:
                coaching_message = (
                    f"You hit {reps} reps" + (f" with effort {effort}" if effort is not None else "") + ". "
                    f"Stay at {next_weight:.0f} lbs — aim for {rep_cap} reps next set. "
                    f"Strength Peak: pushing to your limits. If you can hit {rep_cap} reps with solid form, we'll go heavier. "
                    f"Prioritize recovery between sessions — this is the most demanding week of the cycle."
                )
        else:
            # Set 1 (session target) keeps the phase-appropriate coaching message
            coaching_message = "Strength Peak — max effort phase. Working in the 3-5 rep range. This is where you push to your limits. Increase weight when you hit 5 reps with solid form. Prioritize recovery — this is demanding work."

        return {
            "suggested_weight": round(next_weight, 1),
            "rep_floor": rep_floor,
            "rep_cap": rep_cap,
            "increment": inc,
            "coaching_message": coaching_message,
            "block_name": _get_block_name(block_mode),
            "should_increase": should_increase,
            "next_weight": round(next_weight, 1),
            "next_reps": next_reps,
            "next_sets": 3,
            "rest_seconds": 120,
            "workload_status": status,
            "prescription_type": "strength_peak",
            "is_deload": False,
        }


def _get_model_for_block(block_mode: str) -> Any:
    """Get the model class for a given block mode."""
    models = {
        "foundation": FoundationModel(),
        "hypertrophy": HypertrophyModel(),
        "strength_a": StrengthAModel(),
        "strength_b": StrengthBModel(),
        "strength_peak": StrengthCModel(),
        "maintenance": MaintenanceModel(),
    }
    return models.get(block_mode, FoundationModel())


def advance_block(block_mode: str) -> str:
    """
    Get the next block mode in the sequence.
    """
    if block_mode not in BLOCK_SEQUENCE:
        return "hypertrophy"  # default to hypertrophy if unknown
    
    current_idx = BLOCK_SEQUENCE.index(block_mode)
    next_idx = (current_idx + 1) % len(BLOCK_SEQUENCE)
    return BLOCK_SEQUENCE[next_idx]


def _get_block_phase(block_mode: str) -> int:
    """Get the phase number for a block mode (1-6)."""
    return BLOCK_PHASES.get(block_mode, 3)


def _estimate_starting_weight(exercise: dict | any) -> float:
    """
    Estimate a reasonable starting weight for a new exercise when there's
    no history. Uses exercise type to make an educated guess.
    
    Compound exercises: 45 lbs (standard barbell weight).
    Isolation exercises: 10 lbs (light dumbbell/weight).
    
    Returns 0 only if the exercise type cannot be determined.
    """
    # Determine if the exercise is compound
    if isinstance(exercise, dict):
        is_compound = exercise.get("is_compound", True)
    else:
        is_compound = getattr(exercise, "is_compound", True)
    
    if is_compound:
        return 45.0  # Standard barbell weight
    else:
        return 10.0  # Light dumbbell/weight


def is_block_complete(block_state) -> bool:
    """
    Check if the current block is complete (week reached max).
    
    Foundation, Hypertrophy: 6 weeks
    Linear Baseline: 2-3 weeks
    Strength A/B: 2 weeks each
    Maintenance: 1-2 weeks
    """
    # Handle both dict and BlockState object; None means "no block state yet".
    if block_state is None:
        return False
    if isinstance(block_state, dict):
        block_mode = block_state.get("block_mode", "foundation")
        week_number = block_state.get("week_number", 1)
    else:
        block_mode = block_state.block_mode or "foundation"
        week_number = block_state.week_number or 1

    # Keep in sync with PHASE_ADVANCEMENT_THRESHOLDS (mapped to block modes).
    max_weeks = {
        "foundation": 6,
        "hypertrophy": 4,
        "strength_a": 3,
        "strength_b": 2,
        "strength_peak": 1,
        "maintenance": 2,
    }
    return week_number >= max_weeks.get(block_mode, 6)


def get_phase_description_for_ready_screen(block_mode: str, phase: str, is_reentry: bool = False) -> str:
    """
    Return the phase description message for the Ready screen.

    This is the message that appears on the Ready screen (PreWorkoutScreen)
    to explain the current phase. It's pulled from the model's coaching_message
    logic but exposed as a standalone function for the frontend.

    The frontend should construct the full message from blockState + this description,
    keeping the frontend model-agnostic.

    Args:
        block_mode: Current block mode (foundation, hypertrophy, strength_a, etc.)
        phase: Current phase (foundation_1, foundation_2, hypertrophy, etc.)
        is_reentry: True if the user is re-entering foundation after a long gap or phase change

    Returns:
        Phase description message string
    """
    # Map block_mode to the appropriate model's coaching message
    # These messages are the same as what the model returns in compute()
    if block_mode == "foundation":
        if phase == "foundation_1":
            base_msg = "Foundation 1 — This is where we build your base — movement quality, connective tissue strength, the fundamentals. And honestly, this isn't about going heavy. It's about form, control, getting familiar and comfortable with the weight. We're working in 8-10 reps, and we only add weight when we hit 10 with good form. Keep it smooth, keep it controlled. And take your time getting comfortable with the app too — we'll get there together."
            if is_reentry:
                return (
                    "Re-entering the foundation block after time away. "
                    "Weight has been reduced by 15% to allow your body to re-adapt to the movement patterns. "
                    "Focus on form and build back up progressively — this is not a step backward, it's a smart reset.\n\n"
                    + base_msg
                )
            return base_msg
        else:
            return "Foundation block — building movement quality and connective tissue strength. Use double progression: work within 8-10 reps, and only increase weight when you can hit 10 reps with good form. Keep RPE around 4-6 — this is not about max effort."
    elif block_mode == "hypertrophy":
        if phase == "hypertrophy":
            return "Hypertrophy block — volume focus for muscle growth. Work in the 10-12 rep range, and only increase weight when you can hit 12 reps with good form. Metabolic stress and time under tension are the priorities. Smaller increments (3 lbs) help smooth progression."
        else:
            return "Hypertrophy block — volume focus for muscle growth. Work in the 10-12 rep range, and only increase weight when you can hit 12 reps with good form. Metabolic stress and time under tension are the priorities. Smaller increments (3 lbs) help smooth progression."
    elif block_mode == "strength_a":
        return "Strength Phase A — building toward heavier loads. Work in the 8-10 rep range with a focus on mechanical tension. Increase weight when you hit the top of the range with solid form. Heavier starting point than hypertrophy — your body is adapting to more demanding work."
    elif block_mode == "strength_b":
        return "Strength Phase B — heavier loads, CNS adaptation. Working in the 6-8 rep range now. Increase weight when you hit 8 reps with solid form. Your nervous system is adapting to heavier work — prioritize recovery between sessions."
    elif block_mode == "strength_peak":
        return "Strength Peak — max effort phase. Working in the 3-5 rep range. This is where you push to your limits. Increase weight when you hit 5 reps with solid form. Prioritize recovery — this is demanding work."
    elif block_mode == "maintenance":
        return "Deload / Maintenance phase — recovery and structural flushing. Weights are reduced by ~20% from your recent work. Keep reps in the 10-12 range, RPE capped at 5. Focus on mobility, joint health, and active recovery. This is not about progression — it's about coming back stronger next cycle."
    else:
        return "Starting a new block. Focus on form, control, and building the foundation. We'll adjust as you progress."

