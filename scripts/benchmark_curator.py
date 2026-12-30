#!/usr/bin/env python3
"""Local curation form for owner-only benchmark workout definitions.

Serves a dark-themed web form on localhost and writes curated definitions to
the production Askeo API using admin credentials read from LastPass on each
request. No credentials are stored in this file or sent to the browser.

Usage: python3 scripts/benchmark_curator.py [port]   (default 8787)
"""
import json
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

VAULT_ID = "4753540690468217519"  # Askeo/Askeo (admin)
BASE = "https://askeo.fit"
FORM = Path(__file__).with_name("benchmark_curator.html")
GROUP_TYPES = ("place", "name", "season")
HIIT_FORMATS = ("amrap", "for_rounds")
# ADR-052: four focus classes; catalogue ratio target is 30/30/30/10.
FOCUS_CLASSES = ("upper", "lower", "cardio", "core")
FOCUS_RATIO_TARGET = {"upper": 30, "lower": 30, "cardio": 30, "core": 10}


def focus_weights_json(form):
    """ADR-049/052: validated 4-key percentage vector, or None if untouched."""
    values = {}
    for key in FOCUS_CLASSES:
        raw = form.get("focus_" + key)
        if raw in (None, ""):
            return None  # optional until the owner assigns a focus
        try:
            value = float(raw)
        except (TypeError, ValueError):
            raise ValueError(f"focus_{key} must be a number")
        if value < 0:
            raise ValueError(f"focus_{key} must be non-negative")
        values[key] = value
    if abs(sum(values.values()) - 100) > 0.01:
        raise ValueError("Focus weights must sum to 100")
    return json.dumps(values)


def focus_totals(rows):
    """Advisory coverage display: summed focus weights and share vs the 30/30/30/10 target."""
    totals = {key: 0.0 for key in FOCUS_CLASSES}
    for row in rows:
        try:
            weights = json.loads(row.get("focus_weights") or "null")
        except (ValueError, TypeError):
            continue
        if isinstance(weights, dict):
            for key in FOCUS_CLASSES:
                try:
                    totals[key] += float(weights.get(key) or 0)
                except (TypeError, ValueError):
                    pass
    grand = sum(totals.values())
    share = {key: (100 * totals[key] / grand if grand else 0.0) for key in FOCUS_CLASSES}
    return {"totals": totals, "share": share, "target": dict(FOCUS_RATIO_TARGET), "workouts": len(rows)}


_admin_token_cache = None


def admin_token(force_refresh=False):
    """Cache the admin token in memory: a login on every request trips the
    production auth rate limiter (10 logins / 60s per IP) and leaves the page
    with "Failed to fetch". Credentials still come from LastPass per login."""
    global _admin_token_cache
    if _admin_token_cache and not force_refresh:
        return _admin_token_cache
    user = subprocess.check_output(["lpass", "show", "--username", VAULT_ID]).decode().strip()
    password = subprocess.check_output(["lpass", "show", "--password", VAULT_ID]).decode().strip()
    req = urllib.request.Request(
        BASE + "/api/auth/login",
        data=json.dumps({"email": user, "password": password}).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.load(r)
    if data.get("user", {}).get("role") != "admin":
        raise RuntimeError("vault account is not an admin")
    _admin_token_cache = data["token"]
    return _admin_token_cache


def api(method, path, body=None, _retry=True):
    headers = {"Authorization": "Bearer " + admin_token(), "Content-Type": "application/json"}
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            raw = r.read()
            return r.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            result = (e.code, json.loads(raw))
        except ValueError:
            result = (e.code, raw.decode()[:300])
        # An expired/revoked token: refresh once and retry.
        if e.code == 401 and _retry:
            admin_token(force_refresh=True)
            return api(method, path, body, _retry=False)
        return result


def build_payload(form):
    """Turn structured form fields into the exact POST /api/benchmark-workouts body."""
    name = str(form.get("name") or "").strip()
    group_type = str(form.get("group_type") or "name")
    hiit_format = str(form.get("hiit_format") or "amrap")
    if not name:
        raise ValueError("Name is required")
    if group_type not in GROUP_TYPES:
        raise ValueError("group_type must be place, name or season")
    # ADR-057/058: Places are traditional strength templates, not time-based
    # HIIT formats. The HIIT-formats check applies to Names/Seasons only.
    is_place = group_type == "place"
    if not is_place and hiit_format not in HIIT_FORMATS:
        raise ValueError("hiit_format must be amrap or for_rounds")

    movements = []
    for i, raw in enumerate(form.get("movements") or []):
        lib_id = raw.get("exercise_library_id")
        try:
            lib_id = int(lib_id)
        except (TypeError, ValueError):
            raise ValueError(f"Movement {i + 1}: pick an exercise from the search results")
        if is_place:
            # ADR-057: an ordered per-set array, one weight/reps prescription
            # per set, mirroring TemplateEditorScreen's set grid. ADR-058: no
            # time cap, rounds or rest seconds are curated for a Place.
            raw_sets = raw.get("sets")
            if not isinstance(raw_sets, list) or not raw_sets:
                raise ValueError(f"Movement {i + 1}: add at least one set")
            sets = []
            is_distance = str(raw.get("measurement_type") or "") == "distance"
            for j, row in enumerate(raw_sets):
                if not isinstance(row, dict):
                    raise ValueError(f"Movement {i + 1}, set {j + 1}: invalid set")
                try:
                    weight = float(row.get("weight") or 0)
                    reps = int(row.get("reps") or 0)
                    distance_raw = row.get("distance")
                    distance = float(distance_raw) if distance_raw not in (None, "") else None
                    time_raw = row.get("time_seconds")
                    time_seconds = float(time_raw) if time_raw not in (None, "") else None
                except (TypeError, ValueError):
                    raise ValueError(f"Movement {i + 1}, set {j + 1}: weight, reps, distance and time must be numbers")
                if is_distance:
                    # ADR-061: the curated standard is the sprint's Time.
                    # Distance is a result the user logs (watch / treadmill),
                    # not a value the owner authors; avg speed derives from the
                    # logged distance and time (ADR-059). A distance, if given,
                    # is just an optional target on that set.
                    if time_seconds is None or time_seconds <= 0:
                        continue
                    item = {"time_seconds": int(time_seconds)}
                    if distance is not None and distance > 0:
                        item["distance"] = distance
                    sets.append(item)
                    continue
                # Distance-only carries (e.g. Farmers Walk) have no rep target:
                # the app logs distance + time instead. Reps stay optional for them.
                if reps <= 0 and (distance is None or distance <= 0):
                    raise ValueError(f"Movement {i + 1}, set {j + 1}: set reps, or a distance for a distance-based movement")
                item = {"weight": weight, "reps": reps}
                if distance is not None and distance > 0:
                    item["distance"] = distance
                sets.append(item)
            if not sets:
                label = f"Movement {i + 1}"
                if raw.get("name"):
                    label += f" ({raw['name']})"
                needed = "a Time" if is_distance else "Weight and Reps"
                raise ValueError(f"{label}: enter {needed} for at least one set to include it")
            movement = {"exercise_library_id": lib_id, "sets": sets,
                        "measurement_type": raw.get("measurement_type"),
                        "reps": sets[0].get("reps", 0), "weight": sets[0].get("weight", 0)}
            if raw.get("name"):
                movement["name"] = str(raw["name"])
            movements.append(movement)
            continue
        # Name/Season shape: one prescription, integer set count.
        try:
            reps = int(raw.get("reps") or 0)
            weight = float(raw.get("weight") or 0)
            distance_raw = raw.get("distance")
            distance = float(distance_raw) if distance_raw not in (None, "") else None
        except (TypeError, ValueError):
            raise ValueError(f"Movement {i + 1}: reps, weight and distance must be numbers")
        # Distance-based movements (e.g. Farmers Walk) have no rep target:
        # the app logs distance + time instead. Reps stay optional for them.
        if reps <= 0 and (distance is None or distance <= 0):
            raise ValueError(f"Movement {i + 1}: set reps, or a distance for a distance-based movement")
        movement = {"exercise_library_id": lib_id, "reps": reps, "weight": weight}
        if raw.get("name"):
            movement["name"] = str(raw["name"])
        if raw.get("sets") not in (None, ""):
            try:
                sets = int(raw["sets"])
            except (TypeError, ValueError):
                raise ValueError(f"Movement {i + 1}: sets must be a number")
            if sets > 0:
                movement["sets"] = sets
        if distance is not None and distance > 0:
            movement["distance"] = distance
        movements.append(movement)
    if not movements:
        raise ValueError("Add at least one movement")

    time_limit = raw_number(form.get("time_limit_minutes"))
    round_count = raw_number(form.get("round_count"))
    if not is_place and hiit_format == "amrap" and time_limit is None:
        time_limit = 20  # minutes, only used to derive seconds below

    definition = {
        "hiit_format": None if is_place else hiit_format,
        "round_count": int(round_count) if (not is_place and hiit_format == "for_rounds" and round_count is not None) else None,
        "time_limit_seconds": int(time_limit * 60) if (not is_place and hiit_format == "amrap" and time_limit is not None) else None,
        "movements": movements,
    }

    scalings = [s.strip() for s in str(form.get("scaling_options") or "").split(",") if s.strip()]
    payload = {
        "name": name,
        "group_type": group_type,
        "season_label": str(form.get("season_label") or "").strip() or None,
        "event_label": str(form.get("event_label") or "").strip() or None,
        "quarter": str(form.get("quarter") or "").strip() or None,
        "rx_standards": str(form.get("rx_standards") or "").strip() or None,
        "significance": str(form.get("significance") or "").strip() or None,  # ADR-053: verse / passage
        "commentary": str(form.get("commentary") or "").strip() or None,      # ADR-053: owner's commentary
        "coach_notes": str(form.get("coach_notes") or "").strip() or None,     # ADR-060: benchmark explanation
        "focus_weights": focus_weights_json(form),  # ADR-052
        "scaling_options": json.dumps(scalings) if scalings else None,
        "definition": json.dumps(definition),
    }
    return payload, definition


def raw_number(value):
    if value in (None, ""):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        raise ValueError("Time limit and round count must be numbers")


class Handler(BaseHTTPRequestHandler):
    def _send(self, status, body, content_type="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, fmt, *args):
        sys.stderr.write("[curator] " + (fmt % args) + "\n")

    def do_GET(self):
        try:
            self._get()
        except Exception as e:
            # Never close the connection without a response: the browser shows
            # "Failed to fetch" and gives the owner no clue what happened.
            self._send(502, {"detail": f"curation service error: {type(e).__name__}: {e}"})

    def _get(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path in ("/", "/index.html"):
            self._send(200, FORM.read_bytes(), "text/html; charset=utf-8")
            return
        if parsed.path == "/api/exercises":
            params = urllib.parse.parse_qs(parsed.query)
            q = params.get("q", [""])[0]
            focus = params.get("focus", [""])[0]
            path = "/api/exercise-library?q=" + urllib.parse.quote(q)
            if focus in ("upper", "lower", "cardio", "core"):
                path += "&focus_class=" + focus
            status, data = api("GET", path)
            self._send(status, data)
            return
        if parsed.path == "/api/benchmarks":
            status, data = api("GET", "/api/benchmark-workouts")
            self._send(status, data)
            return
        if parsed.path == "/api/coverage":
            status, data = api("GET", "/api/benchmark-workouts")
            self._send(status, focus_totals(data) if status == 200 and isinstance(data, list) else data)
            return
        self._send(404, {"detail": "not found"})

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        length = int(self.headers.get("Content-Length") or 0)
        try:
            form = json.loads(self.rfile.read(length) or b"{}")
        except ValueError:
            self._send(400, {"detail": "invalid JSON body"})
            return
        try:
            if parsed.path == "/api/preview":
                payload, definition = build_payload(form)
                self._send(200, {"payload": payload, "definition": definition})
                return
            if parsed.path == "/api/benchmarks":
                payload, _ = build_payload(form)
                status, data = api("POST", "/api/benchmark-workouts", payload)
                self._send(status, data)
                return
            if parsed.path == "/api/attached":
                # ADR-060: attached content is correctable; the immutable
                # standard (definition, rx_standards, etc.) is never sent.
                wid = int(form.get("id") or 0)
                if wid <= 0:
                    raise ValueError("Workout id is required")
                body = {
                    key: (form.get(key) if form.get(key) not in (None, "") else None)
                    for key in ("significance", "commentary", "coach_notes")
                    if key in form
                }
                status, data = api("PATCH", f"/api/benchmark-workouts/{wid}", body)
                self._send(status, data)
                return
        except ValueError as e:
            self._send(400, {"detail": str(e)})
            return
        except Exception as e:
            self._send(500, {"detail": f"{type(e).__name__}: {e}"})
            return
        self._send(404, {"detail": "not found"})


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8787
    print(f"Benchmark curator: http://localhost:{port}", flush=True)
    HTTPServer(("127.0.0.1", port), Handler).serve_forever()
