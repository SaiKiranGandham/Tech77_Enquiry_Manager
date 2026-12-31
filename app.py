"""
Atelier Kāya — Interior Design Studio Enquiry Manager
Flask application serving the public enquiry page, owner console, and REST API.
"""

import re
from typing import Dict, Tuple

from flask import Flask, jsonify, render_template, request

import db
from config import Config

app = Flask(__name__)
app.config.from_object(Config)

# Ensure SQLite schema & sample data exist when DB_ENGINE=sqlite
db.init_sqlite_if_needed()

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")
PHONE_REGEX = re.compile(r"^[0-9+\-\s()]{7,20}$")


def validate_enquiry_payload(data: Dict) -> Tuple[Dict[str, str], Dict[str, str]]:
    """
    Validate and normalize enquiry input on the server.
    Returns (cleaned_data, field_errors).
    """
    errors: Dict[str, str] = {}

    name = str(data.get("name", "")).strip()
    phone = str(data.get("phone", "")).strip()
    email = str(data.get("email", "")).strip()
    service = str(data.get("service", "")).strip()
    message = str(data.get("message", "")).strip()

    if not name:
        errors["name"] = "Please enter your full name."
    elif len(name) < 2:
        errors["name"] = "Name must be at least 2 characters."
    elif len(name) > 100:
        errors["name"] = "Name cannot exceed 100 characters."

    if not phone:
        errors["phone"] = "Please enter your phone number."
    else:
        digits_only = re.sub(r"\D", "", phone)
        if not PHONE_REGEX.match(phone) or len(digits_only) < 7 or len(digits_only) > 15:
            errors["phone"] = "Please enter a valid phone number (7–15 digits)."

    if not email:
        errors["email"] = "Please enter your email address."
    elif len(email) > 150 or not EMAIL_REGEX.match(email):
        errors["email"] = "Please enter a valid email address."

    if not service:
        errors["service"] = "Please select a service."
    elif service not in Config.ALLOWED_SERVICES:
        errors["service"] = "Selected service is not valid."

    if not message:
        errors["message"] = "Please tell us a little about your space or project."
    elif len(message) < 10:
        errors["message"] = "Message should be at least 10 characters long."
    elif len(message) > 2000:
        errors["message"] = "Message cannot exceed 2,000 characters."

    cleaned = {
        "name": name,
        "phone": phone,
        "email": email,
        "service": service,
        "message": message,
    }
    return cleaned, errors


# ---------------------------------------------------------------------------
# HTML Page Routes
# ---------------------------------------------------------------------------


@app.route("/")
def index():
    """Public studio showcase and client enquiry form."""
    return render_template("index.html", services=Config.ALLOWED_SERVICES)


@app.route("/owner")
def owner():
    """Owner enquiry management dashboard."""
    return render_template("owner.html", statuses=Config.ALLOWED_STATUSES)


# ---------------------------------------------------------------------------
# REST API Routes
# ---------------------------------------------------------------------------


@app.route("/api/enquiries", methods=["GET"])
def api_list_enquiries():
    """List enquiries (newest first) with optional search and status filter."""
    search = request.args.get("search", "").strip()
    status = request.args.get("status", "").strip()

    if status and status != "All" and status not in Config.ALLOWED_STATUSES:
        return jsonify({"error": "Invalid status filter."}), 400

    effective_status = None if status in ("", "All") else status

    try:
        enquiries = db.list_enquiries(search=search or None, status=effective_status)
        counts = db.get_status_counts()
        return jsonify({"enquiries": enquiries, "counts": counts})
    except Exception as exc:
        app.logger.exception("Failed to list enquiries: %s", exc)
        return jsonify({"error": "Unable to load enquiries right now."}), 500


@app.route("/api/enquiries", methods=["POST"])
def api_create_enquiry():
    """Validate and save a new client enquiry."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid request payload. Expected JSON."}), 400

    cleaned, errors = validate_enquiry_payload(payload)
    if errors:
        return (
            jsonify(
                {
                    "error": "Please review the highlighted fields and try again.",
                    "field_errors": errors,
                }
            ),
            400,
        )

    try:
        record = db.create_enquiry(**cleaned)
        return (
            jsonify(
                {
                    "message": "Thank you! Your enquiry has been received.",
                    "enquiry": record,
                }
            ),
            201,
        )
    except Exception as exc:
        app.logger.exception("Failed to create enquiry: %s", exc)
        return jsonify({"error": "Could not save your enquiry. Please try again."}), 500


@app.route("/api/enquiries/<int:enquiry_id>/status", methods=["PATCH"])
def api_update_status(enquiry_id: int):
    """Update the workflow status of an enquiry (New, Contacted, Closed)."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid request payload."}), 400

    status = str(payload.get("status", "")).strip()
    if status not in Config.ALLOWED_STATUSES:
        return (
            jsonify(
                {
                    "error": f"Status must be one of: {', '.join(Config.ALLOWED_STATUSES)}."
                }
            ),
            400,
        )

    try:
        updated = db.update_enquiry_status(enquiry_id, status)
        if updated is None:
            return jsonify({"error": "Enquiry not found."}), 404
        counts = db.get_status_counts()
        return jsonify(
            {
                "message": f"Status updated to {status}.",
                "enquiry": updated,
                "counts": counts,
            }
        )
    except Exception as exc:
        app.logger.exception("Failed to update status for enquiry %s: %s", enquiry_id, exc)
        return jsonify({"error": "Unable to update enquiry status."}), 500


@app.route("/api/enquiries/<int:enquiry_id>", methods=["DELETE"])
def api_delete_enquiry(enquiry_id: int):
    """Permanently delete an enquiry by ID."""
    try:
        deleted = db.delete_enquiry(enquiry_id)
        if not deleted:
            return jsonify({"error": "Enquiry not found."}), 404
        counts = db.get_status_counts()
        return jsonify({"message": "Enquiry deleted.", "counts": counts})
    except Exception as exc:
        app.logger.exception("Failed to delete enquiry %s: %s", enquiry_id, exc)
        return jsonify({"error": "Unable to delete enquiry."}), 500


# ---------------------------------------------------------------------------
# Global Security Headers
# ---------------------------------------------------------------------------


@app.after_request
def add_security_headers(response):
    """Apply basic security headers to every HTTP response."""
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=Config.PORT, debug=Config.DEBUG)
