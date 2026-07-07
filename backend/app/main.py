from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session

from app.config import get_settings
from app.database import engine, init_db
from app.routers import (
    auth,
    dashboard,
    daily_checkins,
    daily_shares,
    interactions,
    goals,
    groups,
    knowledge_bases,
    notes,
    pages,
    party_invitations,
    sports_checkins,
    todos,
    uploads,
    users,
)
from app.services.bootstrap import ensure_default_admin

PROJECT_ROOT = Path(__file__).resolve().parents[2]
FRONTEND_DIST_DIR = PROJECT_ROOT / "frontend" / "dist"


def _is_reserved_path(full_path: str) -> bool:
    return full_path in {"api", "uploads"} or full_path.startswith(("api/", "uploads/"))


def _frontend_asset_response(dist_dir: Path, full_path: str) -> FileResponse:
    requested_path = (dist_dir / full_path).resolve()
    dist_root = dist_dir.resolve()

    try:
        requested_path.relative_to(dist_root)
    except ValueError as exc:
        raise HTTPException(status_code=404) from exc

    if requested_path.is_file():
        return FileResponse(requested_path)

    return FileResponse(dist_root / "index.html")


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="Yunque Knowledge Base")

    @app.on_event("startup")
    def on_startup() -> None:
        init_db()
        with Session(engine) as session:
            ensure_default_admin(session)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(auth.router)
    app.include_router(dashboard.router)
    app.include_router(daily_checkins.router)
    app.include_router(daily_shares.router)
    app.include_router(interactions.router)
    app.include_router(users.router)
    app.include_router(knowledge_bases.router)
    app.include_router(groups.router)
    app.include_router(notes.router)
    app.include_router(pages.router)
    app.include_router(uploads.router)
    app.include_router(goals.router)
    app.include_router(sports_checkins.router)
    app.include_router(party_invitations.router)
    app.include_router(todos.router)
    app.mount("/uploads/images", StaticFiles(directory=settings.upload_dir), name="uploads")
    app.mount("/uploads/files", StaticFiles(directory=settings.file_upload_dir), name="files")

    if FRONTEND_DIST_DIR.exists():
        @app.get("/", include_in_schema=False)
        def serve_frontend_index() -> FileResponse:
            return FileResponse(FRONTEND_DIST_DIR / "index.html")

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_frontend_app(full_path: str) -> FileResponse:
            if full_path == "" or _is_reserved_path(full_path):
                raise HTTPException(status_code=404)

            return _frontend_asset_response(FRONTEND_DIST_DIR, full_path)

    return app


app = create_app()
