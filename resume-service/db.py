"""JSON-file storage for resumes: resume-service/data/resumes.json.

To move to PostgreSQL or MongoDB later, only this file changes.
"""
import json
import os
import threading
from datetime import datetime, timezone
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "data" / "resumes.json"

# FastAPI runs each request in its own thread, so one upload must finish writing
# before the next one starts. The lock makes them take turns.
_lock = threading.Lock()


def _read():
    try:
        return json.loads(DB_PATH.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return []
    except json.JSONDecodeError:
        # The file is damaged. Keep a copy to look at later and start a fresh one.
        DB_PATH.replace(DB_PATH.with_name("resumes.corrupt.json"))
        return []


def _write(rows):
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = DB_PATH.with_name("resumes.tmp")
    tmp.write_text(json.dumps(rows, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, DB_PATH)  # swap in one step, so a crash never leaves a half-written file


def init():
    """Create the (empty) file the first time the service starts."""
    with _lock:
        if not DB_PATH.exists():
            _write([])


def save_resume(username, filename, pages, text):
    """Add one resume to the file and return it."""
    with _lock:
        rows = _read()
        row = {
            "id": max((r["id"] for r in rows), default=0) + 1,
            "username": username,
            "filename": filename,
            "pages": pages,
            "text": text,
            "uploaded_at": datetime.now(timezone.utc).isoformat(),
        }
        rows.append(row)
        _write(rows)
        return row


def latest_resume(username):
    """The most recently uploaded resume for this user, or None."""
    with _lock:
        for row in reversed(_read()):
            if row["username"] == username:
                return row
    return None