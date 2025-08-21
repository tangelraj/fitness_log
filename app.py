from flask import Flask, request, jsonify, render_template
from flask_restful import Resource, Api
from datetime import datetime

app = Flask(__name__)
api = Api(app)

# In-memory store: id -> workout
workouts = {}
workout_counter = 1

# ---------- Helpers ----------
def json_or_400():
    data = request.get_json(silent=True)
    if data is None:
        return None, ({"error": "Request body must be JSON. Set Content-Type: application/json"}, 400)
    return data, None

def validate_workout_payload(payload, creating=True):
    """
    Validate payload.
    - creating=True: require user, type, duration
    - creating=False: validate only provided fields
    Ensures duration is numeric > 0 when present.
    """
    required = ["user", "type", "duration"]
    if creating:
        missing = [f for f in required if f not in payload]
        if missing:
            return {"error": f"Missing required fields: {', '.join(missing)}"}, 400

    if "user" in payload:
        if not isinstance(payload["user"], str) or not payload["user"].strip():
            return {"error": "Field 'user' must be a non-empty string"}, 400

    if "type" in payload:
        if not isinstance(payload["type"], str) or not payload["type"].strip():
            return {"error": "Field 'type' must be a non-empty string"}, 400

    if "duration" in payload:
        try:
            dur = float(payload["duration"])
            if dur <= 0:
                return {"error": "Field 'duration' must be > 0"}, 400
            payload["duration"] = dur
        except (TypeError, ValueError):
            return {"error": "Field 'duration' must be a number"}, 400

    return None, None

# ---------- Resources ----------
class WorkoutListResource(Resource):
    def get(self):
        """GET /api/workouts - list all workouts"""
        return {"workouts": list(workouts.values())}, 200

    def post(self):
        """POST /api/workouts - create a workout"""
        global workout_counter
        payload, err = json_or_400()
        if err: return err

        err_resp, code = validate_workout_payload(payload, creating=True)
        if err_resp: return err_resp, code

        new_workout = {
            "id": workout_counter,
            "user": payload["user"].strip(),
            "type": payload["type"].strip(),
            "duration": float(payload["duration"]),
            "created_at": datetime.utcnow().isoformat() + "Z"
        }
        workouts[workout_counter] = new_workout
        workout_counter += 1
        return new_workout, 201

class WorkoutResource(Resource):
    def get(self, workout_id):
        """GET /api/workouts/<id>"""
        w = workouts.get(workout_id)
        if not w:
            return {"error": "Workout not found"}, 404
        return w, 200

    def put(self, workout_id):
        """PUT /api/workouts/<id> - partial or full update"""
        w = workouts.get(workout_id)
        if not w:
            return {"error": "Workout not found"}, 404

        payload, err = json_or_400()
        if err: return err

        if not payload:
            return {"error": "No fields to update"}, 400

        err_resp, code = validate_workout_payload(payload, creating=False)
        if err_resp: return err_resp, code

        if "user" in payload: w["user"] = payload["user"].strip()
        if "type" in payload: w["type"] = payload["type"].strip()
        if "duration" in payload: w["duration"] = float(payload["duration"])
        w["updated_at"] = datetime.utcnow().isoformat() + "Z"

        workouts[workout_id] = w
        return w, 200

    def delete(self, workout_id):
        """DELETE /api/workouts/<id>"""
        if workout_id not in workouts:
            return {"error": "Workout not found"}, 404
        del workouts[workout_id]
        return {"message": f"Workout {workout_id} deleted"}, 200

class SummaryResource(Resource):
    def get(self):
        """GET /api/summary - totals: overall and by user"""
        total = sum(w["duration"] for w in workouts.values())
        by_user = {}
        for w in workouts.values():
            by_user.setdefault(w["user"], 0.0)
            by_user[w["user"]] += w["duration"]
        # Round durations to 2 decimals for readability
        return {
            "total_duration": round(total, 2),
            "by_user": {u: round(d, 2) for u, d in by_user.items()}
        }, 200

# Register resources
api.add_resource(WorkoutListResource, "/api/workouts")
api.add_resource(WorkoutResource, "/api/workouts/<int:workout_id>")
api.add_resource(SummaryResource, "/api/summary")

# Serve frontend
@app.route("/")
def home():
    return render_template("index.html")

if __name__ == "__main__":
    app.run(debug=True)
