"""JobMatch AI API entry point."""
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.migrate import upgrade_to_head
from app.routers import account, applications, auth, matches, resumes, searches
from app.services.pipeline import fail_interrupted_searches
from app.services.skills import SKILLS

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.environment != "test":  # tests build their own schema
        upgrade_to_head()
    fail_interrupted_searches()
    yield


app = FastAPI(title=settings.app_name, version="2.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(auth.router)
app.include_router(resumes.router)
app.include_router(searches.router)
app.include_router(searches.ws_router)
app.include_router(matches.router)
app.include_router(applications.router)
app.include_router(account.router)


@app.get("/api/health", tags=["meta"])
def health() -> dict:
    return {"status": "ok", "version": app.version}


@app.get("/api/meta/skills", tags=["meta"])
def skill_aliases() -> dict:
    """Canonical skills and their aliases, so the UI can highlight them in job ads."""
    return SKILLS


# Serve the built frontend (single-page app) when it exists, e.g. in Docker.
_frontend = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend", "dist")
if os.path.isdir(_frontend):
    app.mount("/assets", StaticFiles(directory=os.path.join(_frontend, "assets")), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        candidate = os.path.realpath(os.path.join(_frontend, path))
        if path and candidate.startswith(os.path.realpath(_frontend)) and os.path.isfile(candidate):
            return FileResponse(candidate)
        return FileResponse(os.path.join(_frontend, "index.html"))
