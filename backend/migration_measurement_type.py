#!/usr/bin/env python3
"""
Migration script to update measurement_type for existing exercises in the database.

Run: cd backend && python migration_measurement_type.py

This sets measurement_type='distance' for cardio exercises that track distance
(running, walking, cycling, rowing, elliptical, stairmaster, etc.)
"""
import os
import sys

# Add backend to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from db import SessionLocal, engine
from models import ExerciseLibrary
from sqlalchemy import text

# Distance-based cardio keywords - specific phrases that indicate cardio equipment
# These are exercises where you track distance (miles/km) rather than reps
DISTANCE_KEYWORDS = (
    "run",              # running (run, backwards run, quick feet run, etc.)
    " walk",            # walking with leading space (walk elliptical, walk wave, etc.)
    "sprint",           # sprinting (wind sprints)
    "jog",              # jogging
    "stationary bike",  # stationary bike
    "treadmill",        # treadmill walking/running
    "stepmill",         # stepmill
    "elliptical",       # elliptical trainer
    "ski erg",          # ski ergometer
    "rowing machine",   # rowing machine
    "assault bike",     # assault bike
)
# Keywords that indicate reps-based exercises (exclude these even if they have run/walk)
REPS_BASED_KEYWORDS = (
    "crunch",           # core exercises
    "lunge",            # lunge variations (walking lunge is strength, not cardio distance)
    "stretch",          # stretching
    "flex",             # flexibility
    "warmup",           # warmup movements
    "cool down",        # cooldown
    "cooldown",         # cooldown
    "farmers walk",     # strength exercise (walking with weights)
    "monster walk",     # mobility/band exercise
    "medicine ball",    # medicine ball exercises (plyometric, not distance cardio)
    "throw",            # throwing exercises
    "release",          # release exercises
)


def should_be_distance(name: str) -> bool:
    """Check if an exercise should have measurement_type='distance'."""
    name_lower = name.lower()
    
    # Exclude reps-based exercises
    if any(kw in name_lower for kw in REPS_BASED_KEYWORDS):
        return False
    
    # Check for distance-based cardio keywords
    return any(kw in name_lower for kw in DISTANCE_KEYWORDS)


def migrate():
    """Update measurement_type for existing exercises."""
    db = SessionLocal()
    try:
        # Find all exercises that should be distance-based but aren't
        exercises = db.query(ExerciseLibrary).all()
        
        updated = 0
        for ex in exercises:
            if should_be_distance(ex.name):
                if ex.measurement_type != "distance":
                    ex.measurement_type = "distance"
                    updated += 1
                    print(f"  Updated: {ex.name}")
        
        db.commit()
        print(f"\nMigration complete: {updated} exercises updated to measurement_type='distance'")
        
        # Show what was updated
        distance_exercises = db.query(ExerciseLibrary).filter(
            ExerciseLibrary.measurement_type == "distance"
        ).all()
        print(f"\nExercises now marked as distance-based ({len(distance_exercises)}):")
        for ex in distance_exercises:
            print(f"  - {ex.name}")
            
    finally:
        db.close()


if __name__ == "__main__":
    migrate()
