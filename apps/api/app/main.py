import asyncio
import mimetypes
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, Response
from cryptography.exceptions import InvalidSignature

from .drm.hwid import fingerprint
from .drm.license_guard import verify

try:
    from .release_assets import ASSETS, PUBLIC
except ImportError:
    ASSETS = PUBLIC = None

HOME = Path(os.environ.get("LAB_HOME", ".")).resolve()
WEB = HOME / "apps/web/classroom"


@asynccontextmanager
async def lifespan(app):
    try:
        app.state.hwid = await asyncio.to_thread(fingerprint)
        app.state.public = PUBLIC or (HOME / "apps/api/certs/experimind_public.pem").read_bytes()
    except Exception:
        app.state.hwid = None
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def licensed(request: Request, call_next):
    try:
        if not app.state.hwid:
            raise ValueError("Missing hardware identity")
        verify(HOME / "license.lic", app.state.public, app.state.hwid)
    except (ValueError, OSError, KeyError, TypeError, InvalidSignature):
        return HTMLResponse("<title>Activation required</title><h1>Classroom activation required</h1>"
                            "<p>Ask your lab administrator to activate this computer.</p>", status_code=451,
                            headers={"Cache-Control": "no-store"})
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.get("/api/v1/status")
def status():
    return {"product": "Experimind AI Learning Lab", "licensed": True}


from fastapi import HTTPException
from uuid import UUID

from .classroom import Answer, Question, completed_lessons, lessons, progress, progress_report, tutor


def curriculum_rows():
    return lessons(WEB, ASSETS.get("src/data/curriculum80.js") if ASSETS else None)


def lesson_row(key):
    row = curriculum_rows().get(key)
    if row is None:
        raise HTTPException(404, "Unknown lesson")
    return row


@app.get("/api/v1/progress")
def get_progress(lesson: str, learner: UUID | None = None):
    return progress(HOME, app.state.hwid, lesson_row(lesson), learner=learner)


@app.get("/api/v1/progress/summary")
def progress_summary():
    return completed_lessons(HOME, app.state.hwid, curriculum_rows())


@app.get("/api/v1/progress/report")
def get_progress_report(learner: UUID | None = None):
    return progress_report(HOME, app.state.hwid, curriculum_rows(), learner)


@app.post("/api/v1/progress")
def save_progress(answer: Answer):
    return progress(HOME, app.state.hwid, lesson_row(answer.lesson), answer, learner=answer.learner)


@app.post("/api/v1/tutor")
def ask_tutor(query: Question):
    return tutor(lesson_row(query.lesson), query.question, query.mode)


@app.get("/{path:path}")
async def static_asset(path: str):
    name = path or "index.html"
    if ASSETS is None:
        asset = (WEB / name).resolve()
        if not asset.is_relative_to(WEB) or not asset.is_file():
            return Response(status_code=404)
        data = asset.read_bytes()
    else:
        data = ASSETS.get(name)
        if data is None:
            return Response(status_code=404)
    media = {".js": "text/javascript", ".css": "text/css"}.get(Path(name).suffix)
    return Response(data, media_type=media or mimetypes.guess_type(name)[0] or "application/octet-stream")
