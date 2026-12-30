from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Text, Enum, Boolean, UniqueConstraint, JSON
from sqlalchemy.orm import relationship, declarative_base
from datetime import datetime, timezone
import enum

Base = declarative_base()

class UserRole(str, enum.Enum):
    user = "user"
    admin = "admin"

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, nullable=False, unique=True, index=True)
    hashed_password = Column(String, nullable=False)
    token_hash = Column(String, nullable=True)
    token_expires_at = Column(DateTime, nullable=True)
    first_name = Column(String, nullable=True)
    last_name = Column(String, nullable=True)
    role = Column(Enum(UserRole), default=UserRole.user, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    failed_login_count = Column(Integer, nullable=False, default=0)
    locked_until = Column(DateTime, nullable=True)
    fitness_profile = Column(JSON, nullable=True)

    # reverse relationships
    contexts = relationship("Context", back_populates="user", cascade="all, delete-orphan")
    templates = relationship("WorkoutTemplate", back_populates="user", cascade="all, delete-orphan")
    sessions = relationship("WorkoutSession", back_populates="user", cascade="all, delete-orphan")
    exercise_entries = relationship("ExerciseEntry", back_populates="user", cascade="all, delete-orphan")
    set_logs = relationship("SetLog", back_populates="user", cascade="all, delete-orphan")
    coach_messages = relationship("CoachMessage", back_populates="user", cascade="all, delete-orphan")
    cardio_logs = relationship("CardioLog", back_populates="user", cascade="all, delete-orphan")
    algorithm_states = relationship("AlgorithmState", back_populates="user", cascade="all, delete-orphan")
    ai_trainer_adjustments = relationship("AITrainerAdjustment", back_populates="user", cascade="all, delete-orphan")
    body_weight_logs = relationship("BodyWeightLog", back_populates="user", cascade="all, delete-orphan")
    workout_libraries = relationship("WorkoutLibrary", back_populates="user", cascade="all, delete-orphan")
    workout_library_exercises = relationship("WorkoutLibraryExercise", back_populates="user", cascade="all, delete-orphan")
    reminders = relationship("Reminder", back_populates="user")
    block_states = relationship("BlockState", back_populates="user", cascade="all, delete-orphan")
    # Multiple concurrent sessions/devices: one row per issued token, so a
    # login or refresh never invalidates another session's token.
    auth_tokens = relationship("AuthToken", back_populates="user", cascade="all, delete-orphan")


class AuthToken(Base):
    """One issued auth token = one session (replaces the single User.token_hash)."""
    __tablename__ = "auth_tokens"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String, nullable=False, unique=True, index=True)
    expires_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    user = relationship("User", back_populates="auth_tokens")

class RoutineType(str, enum.Enum):
    strength = "strength"
    hiit = "hiit"
    active_rest = "active_rest"

class SessionStatus(str, enum.Enum):
    active = "active"
    completed = "completed"
    cancelled = "cancelled"

class CoachRole(str, enum.Enum):
    pre_workout = "pre_workout"
    in_workout = "in_workout"
    post_workout = "post_workout"


class Context(Base):
    __tablename__ = "contexts"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    name = Column(String, nullable=False)
    description = Column(String)
    equipment_tags = Column(String)  # JSON array string
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    default_rest_seconds = Column(Integer, default=90)
    order = Column(Integer, default=0, server_default='0')

    user = relationship("User", back_populates="contexts")
    templates = relationship("WorkoutTemplate", back_populates="context", cascade="all, delete-orphan")

class WorkoutTemplate(Base):
    __tablename__ = "workout_templates"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    context_id = Column(Integer, ForeignKey("contexts.id", ondelete="CASCADE"), nullable=False)
    name = Column(String, nullable=False)
    type = Column(Enum(RoutineType), default=RoutineType.strength)
    order = Column(Integer, default=0)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    default_rest_seconds = Column(Integer, nullable=True)
    coach_rules = Column(Text, nullable=True)  # JSON: {"muscle_group": "progression_type"}
    # HIIT sub-format fields (only relevant when type = hiit)
    hiit_format = Column(String, nullable=True)  # "amrap" | "for_rounds" | "intervals"
    time_limit_seconds = Column(Integer, nullable=True)  # for AMRAP / fixed-time formats
    round_count = Column(Integer, nullable=True)  # for "for_rounds" format
    # ADR-027: optional link to a canonical benchmark workout definition.
    benchmark_workout_id = Column(Integer, ForeignKey("benchmark_workouts.id", ondelete="SET NULL"), nullable=True)

    user = relationship("User", back_populates="templates")
    context = relationship("Context", back_populates="templates")
    exercises = relationship("ExerciseEntry", back_populates="template", cascade="all, delete-orphan", order_by="ExerciseEntry.order")
    sessions = relationship("WorkoutSession", back_populates="template", cascade="all, delete-orphan")
    __table_args__ = (UniqueConstraint("user_id", "context_id", "name", name="uq_user_context_template_name"),)

class ExerciseLibrary(Base):
    __tablename__ = "exercise_library"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    is_custom = Column(Boolean, default=False, nullable=False)
    muscle_group = Column(String)  # bodyPart
    equipment = Column(String)
    default_rest_seconds = Column(Integer, default=90)
    video_url = Column(String, nullable=True)
    image_url = Column(String, nullable=True)
    gif_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # ExerciseDB fields
    exercise_db_id = Column(String, unique=True, index=True, nullable=True)
    target = Column(String, nullable=True)
    secondary_muscles = Column(Text, nullable=True)  # JSON array
    instructions = Column(Text, nullable=True)  # JSON array
    difficulty = Column(String, nullable=True)
    category = Column(String, nullable=True)
    similar_exercises = Column(Text, nullable=True)  # JSON array
    substitutions = Column(Text, nullable=True)  # JSON array
    progressions = Column(Text, nullable=True)  # JSON array
    regressions = Column(Text, nullable=True)  # JSON array

    # Classification columns (Phase 2)
    is_compound = Column(Boolean, nullable=True)
    primary_equipment = Column(String, nullable=True)
    movement_type = Column(String, nullable=True)  # compound | isolation | helper
    exercise_role = Column(String, nullable=True)  # main_compound | secondary_compound | accessory | isolation_technical | warmup | prehab_activation | cool_down
    systemic_fatigue_load = Column(Integer, nullable=True)
    structural_safety_score = Column(Integer, nullable=True)
    joint_stress_flags = Column(Text, nullable=True)
    movement_pattern = Column(String, nullable=True)
    risk_score = Column(Integer, nullable=True)
    impact_score = Column(Integer, nullable=True)
    base_movement = Column(String, nullable=True)
    hitt_worthy = Column(Integer, nullable=True)  # 0/1 flag
    warmup_type = Column(String, nullable=True)  # dynamic | static | activation | general
    program_worthy = Column(Boolean, nullable=True)  # whether exercise is worthy of inclusion in programmed workouts
    description = Column(Text, nullable=True)  # user-provided description/instructions for the exercise
    measurement_type = Column(String, nullable=True)  # weight_reps | inverted_weight_reps | time_reps | reps_only | distance

class ExerciseEntry(Base):
    __tablename__ = "exercise_entries"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    template_id = Column(Integer, ForeignKey("workout_templates.id", ondelete="CASCADE"), nullable=False)
    exercise_library_id = Column(Integer, ForeignKey("exercise_library.id"), nullable=True)
    name = Column(String, nullable=False)
    sets_target = Column(Integer, nullable=False, default=3)
    reps_target = Column(Integer, nullable=False, default=10)
    start_weight = Column(Float, nullable=False, default=0.0)
    rest_seconds = Column(Integer, nullable=False, default=90)
    is_overridden = Column(Boolean, nullable=False, default=False)
    order = Column(Integer, default=0)
    notes = Column(Text)
    per_set_data = Column(String, nullable=True)  # JSON: [{weight, reps, effort}, ...]
    progression_type = Column(String, nullable=True)
    deload_override = Column(Integer, nullable=True, default=0)
    group_id = Column(String, nullable=True, index=True)  # Dynamic Workout option groups
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="exercise_entries")
    template = relationship("WorkoutTemplate", back_populates="exercises")
    exercise_library = relationship("ExerciseLibrary")
    session_logs = relationship("SetLog", back_populates="exercise_entry", passive_deletes=True)

class WorkoutSession(Base):
    __tablename__ = "workout_sessions"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    template_id = Column(Integer, ForeignKey("workout_templates.id", ondelete="CASCADE"), nullable=True)
    started_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    ended_at = Column(DateTime, nullable=True)
    pre_workout_mood = Column(Text)
    pre_workout_tags = Column(String)  # JSON array string
    pre_workout_notes = Column(Text)
    post_workout_notes = Column(Text)
    status = Column(Enum(SessionStatus), default=SessionStatus.active)

    user = relationship("User", back_populates="sessions")
    template = relationship("WorkoutTemplate", back_populates="sessions")
    set_logs = relationship("SetLog", back_populates="session", cascade="all, delete-orphan", order_by="SetLog.set_index")
    coach_messages = relationship("CoachMessage", back_populates="session", cascade="all, delete-orphan")
    cardio_logs = relationship("CardioLog", back_populates="session", cascade="all, delete-orphan")
    # AMRAP result storage (JSON: {exercise_id: {rounds, actual_weight, actual_reps}})
    amrap_result = Column(Text, nullable=True)

class SetLog(Base):
    __tablename__ = "set_logs"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    session_id = Column(Integer, ForeignKey("workout_sessions.id", ondelete="CASCADE"), nullable=False)
    exercise_entry_id = Column(Integer, ForeignKey("exercise_entries.id", ondelete="CASCADE"), nullable=False)
    set_index = Column(Integer, nullable=False)
    suggested_weight = Column(Float, nullable=True)
    suggested_reps = Column(Integer, nullable=True)
    actual_weight = Column(Float, nullable=True)
    actual_weight_left = Column(Float, nullable=True)
    actual_weight_right = Column(Float, nullable=True)
    actual_reps = Column(Integer, nullable=True)
    effort = Column(Integer, nullable=True)  # 1-10 RPE/effort; see rules.py
    rir = Column(Integer, nullable=True)  # Reps in Reserve: 0=failure, 1+=easy (legacy)
    rpe = Column(Integer, nullable=True)  # Rate of Perceived Exertion: 1-10
    form_quality = Column(Integer, nullable=True)  # 0=clean, 1=struggled_held, 2=broke
    notes = Column(Text)
    is_seeded = Column(Boolean, default=False, nullable=False)
    block_mode = Column(String, nullable=True)
    # Warmup sets are UI-only today, but the flag must be persisted so the
    # progression/history queries can exclude them as working sets.
    is_warmup = Column(Boolean, default=False, nullable=False)
    completed_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="set_logs")
    session = relationship("WorkoutSession", back_populates="set_logs")
    exercise_entry = relationship("ExerciseEntry", back_populates="session_logs")

class CoachMessage(Base):
    __tablename__ = "coach_messages"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    session_id = Column(Integer, ForeignKey("workout_sessions.id", ondelete="CASCADE"), nullable=False)
    role = Column(Enum(CoachRole), nullable=False)
    content = Column(Text, nullable=False)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="coach_messages")
    session = relationship("WorkoutSession", back_populates="coach_messages")


class CardioLog(Base):
    __tablename__ = "cardio_logs"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    session_id = Column(Integer, ForeignKey("workout_sessions.id", ondelete="CASCADE"), nullable=True)
    exercise_library_id = Column(Integer, ForeignKey("exercise_library.id"), nullable=True)
    cardio_type = Column(String, default="run")  # run, bike, walk, hiit, row, etc.
    duration_minutes = Column(Integer, nullable=False)
    distance_miles = Column(Float, nullable=True)
    calories = Column(Integer, nullable=True)
    avg_heart_rate = Column(Integer, nullable=True)
    notes = Column(Text)
    completed_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="cardio_logs")
    session = relationship("WorkoutSession", back_populates="cardio_logs")
    exercise_library = relationship("ExerciseLibrary")

class AlgorithmState(Base):
    __tablename__ = "algorithm_state"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    exercise_entry_id = Column(Integer, ForeignKey("exercise_entries.id", ondelete="CASCADE"), nullable=False, unique=True)
    current_week = Column(Integer, default=1)
    last_suggested_weight = Column(Float, nullable=True)
    last_suggested_reps = Column(Integer, nullable=True)
    last_effort_avg = Column(Float, nullable=True)
    progression_type = Column(String, default="linear")  # linear, double, reverse
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="algorithm_states")
    exercise_entry = relationship("ExerciseEntry")


class BlockState(Base):
    """Tracks user's current progression block (Foundation, Hypertrophy, Strength, etc.)"""
    __tablename__ = "block_state"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    block_mode = Column(String, nullable=False, default="foundation")
    week_number = Column(Integer, default=1)
    start_date = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    phase = Column(String, default="foundation_1")  # foundation_1, foundation_2, hypertrophy, strength_a, strength_b, strength_peak, deload
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="block_states")


class ProgressionTransition(Base):
    __tablename__ = "progression_transitions"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    exercise_entry_id = Column(Integer, ForeignKey("exercise_entries.id", ondelete="CASCADE"), nullable=False)
    from_phase = Column(String, nullable=False)
    to_phase = Column(String, nullable=False)
    week_in_block = Column(Integer, default=1)
    reason = Column(String, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    user = relationship("User")
    exercise_entry = relationship("ExerciseEntry")


class AppSetting(Base):
    __tablename__ = "app_settings"
    id = Column(Integer, primary_key=True, index=True)
    key = Column(String, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    value = Column(String, nullable=True)
    __table_args__ = (UniqueConstraint("key", "user_id", name="uq_user_setting"),)

class WorkoutLibrary(Base):
    __tablename__ = "workout_library"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    name = Column(String, nullable=False)
    category = Column(String, nullable=False)
    difficulty = Column(String, nullable=False, default="intermediate")
    description = Column(String, nullable=True)
    estimated_minutes = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="workout_libraries")
    exercises = relationship("WorkoutLibraryExercise", back_populates="workout", cascade="all, delete-orphan", order_by="WorkoutLibraryExercise.order")


class WorkoutLibraryExercise(Base):
    __tablename__ = "workout_library_exercises"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    workout_library_id = Column(Integer, ForeignKey("workout_library.id", ondelete="CASCADE"), nullable=False)
    name = Column(String, nullable=False)
    muscle_group = Column(String, nullable=True)
    equipment = Column(String, nullable=True)
    sets_target = Column(Integer, nullable=False, default=3)
    reps_target = Column(Integer, nullable=False, default=10)
    start_weight = Column(Float, nullable=False, default=0.0)
    rest_seconds = Column(Integer, nullable=False, default=90)
    order = Column(Integer, default=0)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="workout_library_exercises")
    workout = relationship("WorkoutLibrary", back_populates="exercises")

class BodyWeightLog(Base):
    __tablename__ = "body_weight_logs"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    weight_lbs = Column(Float, nullable=False)
    logged_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    notes = Column(Text, nullable=True)

    user = relationship("User", back_populates="body_weight_logs")


class AITrainerAdjustment(Base):
    __tablename__ = "ai_trainer_adjustments"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    session_id = Column(Integer, ForeignKey("workout_sessions.id", ondelete="CASCADE"), nullable=False)
    template_id = Column(Integer, ForeignKey("workout_templates.id", ondelete="SET NULL"), nullable=True)
    exercise_entry_id = Column(Integer, ForeignKey("exercise_entries.id", ondelete="SET NULL"), nullable=True)
    exercise_name = Column(String, nullable=False)
    proposed_weight = Column(Float, nullable=True)
    proposed_reps = Column(Integer, nullable=True)
    proposed_sets = Column(Integer, nullable=True)
    proposed_rest_seconds = Column(Integer, nullable=True)
    proposed_order = Column(Integer, nullable=True)
    effort_avg = Column(Float, nullable=True)
    progression_type = Column(String, nullable=True)
    applied = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="ai_trainer_adjustments")


class Reminder(Base):
    __tablename__ = "reminders"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    text = Column(String, nullable=False)
    scheduled_for = Column(DateTime, nullable=False)
    triggered = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    triggered_at = Column(DateTime, nullable=True)

    user = relationship("User", back_populates="reminders")

class BenchmarkWorkout(Base):
    """ADR-027/028/029: canonical, owner-curated HIIT workout definition.

    Content is curated by the owner in a separate workout-building session;
    this table ships empty. `group_type` is place | name | season; a season is
    a per-user cadence label (ADR-028), not a container of workouts.
    """
    __tablename__ = "benchmark_workouts"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, unique=True)
    group_type = Column(String, nullable=False, default="name")
    season_label = Column(String, nullable=True)
    event_label = Column(String, nullable=True)
    quarter = Column(String, nullable=True)  # e.g. "2026-Q1"
    rx_standards = Column(Text, nullable=True)  # loads, reps, movement standards
    scaling_options = Column(Text, nullable=True)  # JSON array of option names
    definition = Column(Text, nullable=True)  # JSON: movements, loads, reps, rounds, time_cap_seconds, standards
    # ADR-034/053: the verse or passage text attached to this name/place.
    significance = Column(Text, nullable=True)
    # ADR-053: owner's commentary on why that verse/passage fits this workout.
    commentary = Column(Text, nullable=True)
    # ADR-060: owner's coach notes — personal touch plus an explanation of what
    # this workout measures. Attached content (correctable), never in the score.
    coach_notes = Column(Text, nullable=True)
    # ADR-049/052: JSON of {"upper","lower","cardio","core"} percentages summing to 100.
    focus_weights = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    results = relationship("BenchmarkResult", back_populates="benchmark_workout", cascade="all, delete-orphan")


class BenchmarkResult(Base):
    """ADR-027/029: per-user result bound to a canonical definition + scaling."""
    __tablename__ = "benchmark_results"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    benchmark_workout_id = Column(Integer, ForeignKey("benchmark_workouts.id", ondelete="CASCADE"), nullable=False, index=True)
    session_id = Column(Integer, ForeignKey("workout_sessions.id", ondelete="SET NULL"), nullable=True)
    scaling = Column(String, nullable=False, default="rx")
    score = Column(String, nullable=True)  # display string: time, rounds+reps, max load
    score_value = Column(Float, nullable=True)  # numeric value used for the delta
    notes = Column(Text, nullable=True)
    # ADR-036: what the user actually did, how it felt, and quick tags.
    # `conditions` is JSON (actual weights/reps/time per attempt), `atmosphere`
    # is free text (atmosphere, how they felt, injuries), `tags` is a JSON array.
    conditions = Column(Text, nullable=True)
    atmosphere = Column(Text, nullable=True)
    tags = Column(Text, nullable=True)
    completed_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    benchmark_workout = relationship("BenchmarkWorkout", back_populates="results")
    user = relationship("User")
