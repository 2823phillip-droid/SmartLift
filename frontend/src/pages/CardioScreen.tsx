import { useState, useEffect } from "react";
import { api } from "../api";

interface CardioLog {
  id: number;
  cardio_type: string;
  duration_minutes: number;
  distance_miles: number | null;
  pace_min_per_mile: number | null;
  calories: number | null;
  avg_heart_rate: number | null;
  notes: string | null;
  completed_at: string;
  exercise_name: string | null;
}

const CARDIO_TYPES = [
  { value: "run", label: "Run" },
  { value: "walk", label: "Walk" },
  { value: "bike", label: "Bike" },
  { value: "rowing", label: "Rowing" },
  { value: "elliptical", label: "Elliptical" },
  { value: "stairmaster", label: "Stairmaster" },
  { value: "hiit", label: "HIIT" },
  { value: "other", label: "Other" },
];

function CardioLogItem({ log }: { log: CardioLog }) {
  const formatPace = (pace: number | null) => {
    if (!pace) return "—";
    const mins = Math.floor(pace);
    const secs = Math.round((pace - mins) * 60);
    return `${mins}:${secs.toString().padStart(2, "0")} /mi`;
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  return (
    <div className="bg-white rounded-xl p-4 mb-3 shadow-sm border border-gray-200">
      <div className="flex justify-between items-center mb-2">
        <span className="font-semibold text-gray-800 capitalize">
          {log.cardio_type}
        </span>
        <span className="text-sm text-gray-500">
          {formatDate(log.completed_at)}
        </span>
      </div>
      <div className="flex gap-4 text-gray-600">
        <span>{log.duration_minutes} min</span>
        {log.distance_miles && (
          <span>{log.distance_miles.toFixed(2)} mi</span>
        )}
      </div>
      {log.pace_min_per_mile && (
        <div className="text-blue-500 font-medium mt-1">
          Pace: {formatPace(log.pace_min_per_mile)}
        </div>
      )}
      {log.notes && (
        <div className="text-gray-500 italic mt-2 text-sm">
          {log.notes}
        </div>
      )}
    </div>
  );
}

export default function CardioScreen() {
  const [cardioType, setCardioType] = useState("run");
  const [duration, setDuration] = useState("");
  const [distance, setDistance] = useState("");
  const [notes, setNotes] = useState("");
  const [logs, setLogs] = useState<CardioLog[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    try {
      const res = await api.get("/api/cardio");
      setLogs(res);
    } catch (e) {
      console.error("Failed to load cardio logs:", e);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const submitLog = async () => {
    const dur = parseInt(duration, 10);
    const dist = distance ? parseFloat(distance) : null;

    if (!dur || dur <= 0) {
      alert("Please enter a valid duration");
      return;
    }

    setSaving(true);
    try {
      await api.post("/api/cardio", {
        cardio_type: cardioType,
        duration_minutes: dur,
        distance_miles: dist,
        notes: notes || null,
      });
      alert("Cardio log saved");
      setDuration("");
      setDistance("");
      setNotes("");
      loadLogs();
    } catch (e) {
      console.error("Failed to save cardio log:", e);
      alert("Failed to save cardio log");
    } finally {
      setSaving(false);
    }
  };

  const formatPace = (pace: number | null) => {
    if (!pace) return "—";
    const mins = Math.floor(pace);
    const secs = Math.round((pace - mins) * 60);
    return `${mins}:${secs.toString().padStart(2, "0")} /mi`;
  };

  if (loading) {
    return (
      <div className="p-4 text-center">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <div className="p-4">
      <h2 className="text-xl font-bold mb-4">Cardio Log</h2>

      {/* Log Form */}
      <div className="bg-white rounded-xl p-4 mb-6 shadow-sm border border-gray-200">
        <div className="mb-4">
          <label className="block text-sm font-semibold text-gray-600 mb-2">
            Type
          </label>
          <div className="flex flex-wrap gap-2">
            {CARDIO_TYPES.map((type) => (
              <button
                key={type.value}
                onClick={() => setCardioType(type.value)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  cardioType === type.value
                    ? "bg-blue-500 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-sm font-semibold text-gray-600 mb-2">
            Duration (minutes)
          </label>
          <input
            type="number"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg text-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="e.g. 30"
            min="1"
          />
        </div>

        <div className="mb-4">
          <label className="block text-sm font-semibold text-gray-600 mb-2">
            Distance (miles, optional)
          </label>
          <input
            type="number"
            value={distance}
            onChange={(e) => setDistance(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="e.g. 3.5"
            step="0.1"
            min="0"
          />
        </div>

        {distance && duration && (
          <div className="bg-blue-50 p-3 rounded-lg mb-4 text-center">
            <div className="text-sm text-blue-600">Estimated Pace</div>
            <div className="text-xl font-bold text-blue-600">
              {formatPace(parseInt(duration, 10) / parseFloat(distance))}
            </div>
          </div>
        )}

        <div className="mb-4">
          <label className="block text-sm font-semibold text-gray-600 mb-2">
            Notes (optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="How did it feel?"
            rows={2}
          />
        </div>

        <button
          onClick={submitLog}
          disabled={saving}
          className={`w-full py-3 rounded-lg font-semibold text-white transition-colors ${
            saving ? "bg-gray-400" : "bg-blue-500 hover:bg-blue-600"
          }`}
        >
          {saving ? "Saving..." : "Log Cardio"}
        </button>
      </div>

      {/* History */}
      <div>
        <h3 className="text-lg font-bold mb-3">Recent Logs</h3>
        {logs.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No cardio logs yet
          </div>
        ) : (
          logs.map((log) => <CardioLogItem key={log.id} log={log} />)
        )}
      </div>
    </div>
  );
}
