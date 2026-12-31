"""
Database access layer for Atelier Kāya Enquiry Manager.

Uses strictly parameterized queries (prepared-statement style placeholders)
for both MySQL (PyMySQL) and optional SQLite fallback to prevent SQL injection.
"""

import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from typing import Any, Dict, List, Optional

from config import Config

if Config.DB_ENGINE == "mysql":
    import pymysql
    from pymysql.cursors import DictCursor


def _is_sqlite() -> bool:
    return Config.DB_ENGINE == "sqlite"


def _placeholder() -> str:
    return "?" if _is_sqlite() else "%s"


@contextmanager
def get_connection():
    """Yield a database connection and close it safely."""
    if _is_sqlite():
        os.makedirs(os.path.dirname(Config.SQLITE_PATH), exist_ok=True)
        conn = sqlite3.connect(Config.SQLITE_PATH)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
    else:
        conn = pymysql.connect(
            host=Config.MYSQL_HOST,
            port=Config.MYSQL_PORT,
            user=Config.MYSQL_USER,
            password=Config.MYSQL_PASSWORD,
            database=Config.MYSQL_DATABASE,
            charset="utf8mb4",
            cursorclass=DictCursor,
            autocommit=False,
        )
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()


def _serialize_row(row: Any) -> Dict[str, Any]:
    """Convert a database row into a JSON-serializable dict."""
    data = dict(row)
    for key in ("created_at", "updated_at"):
        value = data.get(key)
        if isinstance(value, datetime):
            data[key] = value.isoformat(sep=" ", timespec="seconds")
    return data


def init_sqlite_if_needed() -> None:
    """Create the SQLite table and seed sample data when using DB_ENGINE=sqlite."""
    if not _is_sqlite():
        return

    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS enquiries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                phone TEXT NOT NULL,
                email TEXT NOT NULL,
                service TEXT NOT NULL,
                message TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'New'
                    CHECK (status IN ('New', 'Contacted', 'Closed')),
                created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
            )
            """
        )
        cursor.execute("SELECT COUNT(*) AS total FROM enquiries")
        row = cursor.fetchone()
        if row and row["total"] == 0:
            sample_rows = [
                (
                    "Ananya Reddy",
                    "+91 98480 23145",
                    "ananya.reddy@example.com",
                    "Full Home Interiors",
                    "We just received keys to our 3BHK apartment in Jubilee Hills (1,850 sq ft). Looking for a warm minimalist aesthetic with natural oak, linen textures, and soft cove lighting.",
                    "New",
                    "2026-12-30 17:45:00",
                ),
                (
                    "Vikram Malhotra",
                    "+91 98111 45092",
                    "vikram.m@example.com",
                    "Office & Studio Design",
                    "Expanding our boutique architecture consultancy to a 1,200 sq ft loft in Indiranagar. Need acoustic meeting pods, collaborative desks, and a welcoming client lounge.",
                    "New",
                    "2026-12-30 11:20:00",
                ),
                (
                    "Meera Nair",
                    "+91 94471 88210",
                    "meera.nair@example.com",
                    "Kitchen & Wardrobes",
                    "Renovating our L-shaped modular kitchen and two floor-to-ceiling wardrobes. Interested in matte fluted shutters, quartz countertops, and hidden pantry storage.",
                    "Contacted",
                    "2026-12-29 15:10:00",
                ),
                (
                    "Rohan Kulkarni",
                    "+91 97654 32109",
                    "rohan.k@example.com",
                    "Living & Dining Design",
                    "Our living-dining area feels cramped and dark. Hoping to redesign the TV console, add a 6-seater walnut dining table, and improve daylight flow.",
                    "Contacted",
                    "2026-12-28 09:35:00",
                ),
                (
                    "Priya Sharma",
                    "+91 98201 77431",
                    "priya.sharma@example.com",
                    "Space Consultation",
                    "Before committing to a full renovation, we would love a 2-hour walkthrough to get layout suggestions, paint palettes, and lighting advice for our villa.",
                    "New",
                    "2026-12-27 18:05:00",
                ),
                (
                    "Karthik Iyer",
                    "+91 90045 61290",
                    "karthik.iyer@example.com",
                    "Full Home Interiors",
                    "Complete turnkey interior design for a 2BHK rental-turned-family home. Timeline is flexible, starting early February 2027. Budget around 14-16 lakhs.",
                    "Closed",
                    "2026-12-24 14:40:00",
                ),
            ]
            cursor.executemany(
                """
                INSERT INTO enquiries (name, phone, email, service, message, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                sample_rows,
            )


def create_enquiry(
    name: str,
    phone: str,
    email: str,
    service: str,
    message: str,
) -> Dict[str, Any]:
    """Insert a new enquiry safely and return the saved record."""
    ph = _placeholder()
    with get_connection() as conn:
        cursor = conn.cursor()
        sql = (
            f"INSERT INTO enquiries (name, phone, email, service, message, status) "
            f"VALUES ({ph}, {ph}, {ph}, {ph}, {ph}, {ph})"
        )
        cursor.execute(sql, (name, phone, email, service, message, "New"))
        new_id = cursor.lastrowid
        cursor.execute(
            f"SELECT id, name, phone, email, service, message, status, created_at, updated_at "
            f"FROM enquiries WHERE id = {ph}",
            (new_id,),
        )
        row = cursor.fetchone()
        return _serialize_row(row)


def list_enquiries(
    search: Optional[str] = None,
    status: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Return enquiries ordered newest first, with optional search & status filter."""
    ph = _placeholder()
    clauses: List[str] = []
    params: List[Any] = []

    if status and status in Config.ALLOWED_STATUSES:
        clauses.append(f"status = {ph}")
        params.append(status)

    if search:
        pattern = f"%{search}%"
        clauses.append(f"(name LIKE {ph} OR phone LIKE {ph})")
        params.extend([pattern, pattern])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    sql = (
        f"SELECT id, name, phone, email, service, message, status, created_at, updated_at "
        f"FROM enquiries {where_sql} ORDER BY created_at DESC, id DESC"
    )

    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(sql, tuple(params))
        rows = cursor.fetchall()
        return [_serialize_row(row) for row in rows]


def get_status_counts() -> Dict[str, int]:
    """Return aggregate counts for Total, New, Contacted, and Closed enquiries."""
    counts = {"total": 0, "New": 0, "Contacted": 0, "Closed": 0}
    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT status, COUNT(*) AS cnt FROM enquiries GROUP BY status")
        for row in cursor.fetchall():
            st = row["status"]
            cnt = int(row["cnt"])
            if st in counts:
                counts[st] = cnt
            counts["total"] += cnt
    return counts


def update_enquiry_status(enquiry_id: int, status: str) -> Optional[Dict[str, Any]]:
    """Update an enquiry's status and return the updated record, or None if not found."""
    ph = _placeholder()
    with get_connection() as conn:
        cursor = conn.cursor()
        if _is_sqlite():
            sql = (
                f"UPDATE enquiries SET status = {ph}, updated_at = datetime('now', 'localtime') "
                f"WHERE id = {ph}"
            )
        else:
            sql = f"UPDATE enquiries SET status = {ph} WHERE id = {ph}"
        cursor.execute(sql, (status, enquiry_id))
        if cursor.rowcount == 0:
            return None
        cursor.execute(
            f"SELECT id, name, phone, email, service, message, status, created_at, updated_at "
            f"FROM enquiries WHERE id = {ph}",
            (enquiry_id,),
        )
        row = cursor.fetchone()
        return _serialize_row(row) if row else None


def delete_enquiry(enquiry_id: int) -> bool:
    """Delete an enquiry by ID. Returns True if a row was deleted."""
    ph = _placeholder()
    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(f"DELETE FROM enquiries WHERE id = {ph}", (enquiry_id,))
        return cursor.rowcount > 0
