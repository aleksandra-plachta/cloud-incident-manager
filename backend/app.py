
import os
import psycopg2
from psycopg2.extras import RealDictCursor
from flask import Flask, request, jsonify

app = Flask(__name__)

def get_db_connection():
    return psycopg2.connect(
        host=os.getenv("DB_HOST", "postgres"),
        port=os.getenv("DB_PORT", "5432"),
        database=os.getenv("DB_NAME", "incidents"),
        user=os.getenv("DB_USER", "incident_admin"),
        password=os.getenv("DB_PASSWORD")
    )

def init_db():
    with get_db_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS incidents (
                    id SERIAL PRIMARY KEY,
                    title VARCHAR(200) NOT NULL,
                    description TEXT NOT NULL,
                    priority VARCHAR(20) NOT NULL,
                    status VARCHAR(20) DEFAULT 'Open',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "healthy",
        "pod": os.getenv("HOSTNAME", "unknown")
    })

@app.route("/api/ready", methods=["GET"])
def readiness():
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cursor:
                cursor.execute("SELECT 1")
        return jsonify({"status": "ready"}), 200
    except psycopg2.Error:
        return jsonify({"status": "unavailable"}), 503

@app.route("/api/incidents", methods=["GET"])
def get_incidents():
    with get_db_connection() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute("""
                SELECT * FROM incidents
                ORDER BY created_at DESC
            """)
            incidents = cursor.fetchall()
    return jsonify(incidents)

@app.route("/api/incidents", methods=["POST"])
def create_incident():
    data = request.get_json(silent=True) or {}

    title = data.get("title", "")
    description = data.get("description", "")
    priority = data.get("priority")

    if not isinstance(title, str) or not title.strip():
        return jsonify({"error": "Title is required"}), 400

    if len(title.strip()) > 200:
        return jsonify({"error": "Title is too long"}), 400

    if not isinstance(description, str) or not description.strip():
        return jsonify({"error": "Description is required"}), 400

    if priority not in ["Low", "Medium", "High", "Critical"]:
        return jsonify({"error": "Invalid priority"}), 400

    with get_db_connection() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute("""
                INSERT INTO incidents
                (title, description, priority)
                VALUES (%s, %s, %s)
                RETURNING *
            """, (title.strip(), description.strip(), priority))

            incident = cursor.fetchone()

    return jsonify(incident), 201

@app.route("/api/incidents/<int:incident_id>", methods=["PATCH"])
def update_incident(incident_id):
    data = request.get_json(silent=True) or {}
    status = data.get("status")

    if status not in ["Open", "In Progress", "Resolved"]:
        return jsonify({"error": "Invalid status"}), 400

    with get_db_connection() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute("""
                UPDATE incidents
                SET status = %s
                WHERE id = %s
                RETURNING *
            """, (status, incident_id))

            incident = cursor.fetchone()

    if not incident:
        return jsonify({"error": "Incident not found"}), 404

    return jsonify(incident)

@app.route("/api/incidents/<int:incident_id>", methods=["DELETE"])
def delete_incident(incident_id):
    with get_db_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                DELETE FROM incidents
                WHERE id = %s
            """, (incident_id,))

            deleted = cursor.rowcount

    if not deleted:
        return jsonify({"error": "Incident not found"}), 404

    return jsonify({"message": "Incident deleted"})
