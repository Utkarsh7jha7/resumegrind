"""
ResumeGrind resume service (FastAPI).

The Node server forwards a logged-in user's PDF here. This service:
  1. checks the file is really a PDF,
  2. reads the text out of it with PyPDF2,
  3. cleans the text and saves it in the database (see db.py).

Run:   python main.py
  or:  uvicorn main:app --host 127.0.0.1 --port 8000
"""
import hmac
import io
import os
import re
from pathlib import Path

from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from PyPDF2 import PdfReader
from starlette.exceptions import HTTPException as StarletteHTTPException

import db


def load_env():
    """Read the same .env file the Node server uses (in the project root)."""
    env_file = Path(__file__).resolve().parent.parent / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_env()

INTERNAL_KEY = os.environ.get("INTERNAL_KEY", "")
PORT = int(os.environ.get("RESUME_SERVICE_PORT", "8000"))
MAX_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_PAGES = 15

app = FastAPI(title="ResumeGrind resume service")
db.init()


# ---------- Errors are returned as {"error": "..."} to match the rest of the site ----------
@app.exception_handler(StarletteHTTPException)
async def http_error(_request, exc):
    return JSONResponse({"error": exc.detail}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def validation_error(_request, _exc):
    return JSONResponse({"error": "No file received"}, status_code=400)


# ---------- Helpers ----------
def check_caller(x_internal_key, x_username):
    """Only the Node server (which knows the secret key) may call this service."""
    if not INTERNAL_KEY or not hmac.compare_digest((x_internal_key or "").encode(), INTERNAL_KEY.encode()):
        raise HTTPException(status_code=403, detail="Forbidden")
    if not x_username:
        raise HTTPException(status_code=401, detail="Not logged in")
    return x_username.lower()


def clean(text):
    """Tidy up the raw PDF text: remove odd characters and extra blank space."""
    text = text.replace("\x00", "")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r" ?\n ?", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_text(data):
    """Return (page_count, cleaned_text) using PyPDF2."""
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted and not reader.decrypt(""):
            raise HTTPException(status_code=400, detail="This PDF is password protected. Remove the password and try again.")
        if len(reader.pages) > MAX_PAGES:
            raise HTTPException(status_code=400, detail=f"Resumes should be {MAX_PAGES} pages or fewer")
        pages = [page.extract_text() or "" for page in reader.pages]
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Could not read this PDF. Please check the file is not damaged.")
    return len(pages), clean("\n\n".join(pages))


def to_json(row):
    text = row["text"]
    return {
        "id": row["id"],
        "filename": row["filename"],
        "pages": row["pages"],
        "words": len(text.split()),
        "characters": len(text),
        "uploadedAt": row["uploaded_at"],
        "text": text,
    }


# ---------- Routes ----------
@app.get("/health")
def health():
    return {"ok": True}


@app.post("/resumes", status_code=201)
def upload_resume(
    file: UploadFile = File(...),
    x_internal_key: str = Header(None),
    x_username: str = Header(None),
):
    username = check_caller(x_internal_key, x_username)

    name = Path(file.filename or "resume.pdf").name[:200]
    data = file.file.read(MAX_BYTES + 1)

    if not data:
        raise HTTPException(status_code=400, detail="The file is empty")
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="File is too large (5 MB max)")
    if not name.lower().endswith(".pdf") or not data.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="Please upload a PDF file")

    pages, text = extract_text(data)
    if not text:
        raise HTTPException(
            status_code=422,
            detail="No readable text found. This looks like a scanned PDF (only images). Please upload a PDF with selectable text.",
        )

    return to_json(db.save_resume(username, name, pages, text))


@app.get("/resumes/latest")
def latest_resume(x_internal_key: str = Header(None), x_username: str = Header(None)):
    username = check_caller(x_internal_key, x_username)
    row = db.latest_resume(username)
    return to_json(row) if row else None  # None -> JSON null, "no resume saved yet"


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=PORT)