"""Aplicación principal FastAPI de Mi Despensa."""

from contextlib import asynccontextmanager
import logging
import os
from pathlib import Path
from typing import Dict

from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, select, text

from app.config import get_settings
from app.database import Base, get_engine, get_session_factory
from app.models import User
from app.realtime import realtime_manager
from app.routers import alexa, auth, barcode, lists, oauth, recipes
from app.security import decode_access_token, hash_password
from app.services import ensure_user_default_list
from app.uploads import get_uploads_dir

logger = logging.getLogger(__name__)


def _apply_safe_column_migrations(sync_conn) -> None:
    """Añade columnas nuevas de forma segura sobre bases de datos ya existentes."""
    inspector = inspect(sync_conn)
    if "shopping_items" in inspector.get_table_names():
        cols = {c["name"] for c in inspector.get_columns("shopping_items")}
        if "is_urgent" not in cols:
            sync_conn.execute(
                text("ALTER TABLE shopping_items ADD COLUMN is_urgent BOOLEAN DEFAULT 0 NOT NULL")
            )
        if "image_url" not in cols:
            sync_conn.execute(
                text("ALTER TABLE shopping_items ADD COLUMN image_url VARCHAR(500)")
            )


async def init_db_and_seed() -> None:
    """Crea el esquema si no existe, aplica migraciones seguras y asegura admin / 1234."""
    engine = get_engine()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(_apply_safe_column_migrations)

    settings = get_settings()
    if not settings.seed_admin_username:
        return

    factory = get_session_factory()
    async with factory() as db:
        existing = (
            await db.execute(
                select(User).where(User.username == settings.seed_admin_username)
            )
        ).scalar_one_or_none()
        if not existing:
            admin_user = User(
                username=settings.seed_admin_username,
                email=settings.seed_admin_email,
                display_name="Administrador",
                password_hash=hash_password(settings.seed_admin_password),
            )
            db.add(admin_user)
            await db.commit()
            await db.refresh(admin_user)
            await ensure_user_default_list(db, admin_user)
            logger.info(
                "Usuario inicial '%s' creado con su lista 'Compra'.",
                settings.seed_admin_username,
            )
        else:
            await ensure_user_default_list(db, existing)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await init_db_and_seed()
    yield


def _resolve_static_dir() -> Path | None:
    custom = os.environ.get("STATIC_DIR", "").strip()
    candidates = []
    if custom:
        candidates.append(Path(custom))
    candidates.append(Path(__file__).resolve().parents[2] / "frontend" / "dist")
    candidates.append(Path(__file__).resolve().parents[1] / "static")

    for path in candidates:
        if (path / "index.html").is_file():
            return path
    return None


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.1.0",
        lifespan=lifespan,
    )

    origins = settings.cors_origin_list()
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=origins != ["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth.router)
    app.include_router(lists.router)
    app.include_router(recipes.router)
    app.include_router(barcode.router)
    app.include_router(oauth.router)
    app.include_router(alexa.router)

    @app.get("/api/health", tags=["health"])
    async def health() -> Dict[str, str]:
        return {"status": "ok", "app": settings.app_name}

    @app.get("/api/uploads/{filename}", include_in_schema=False)
    async def serve_uploaded_image(filename: str):
        if "/" in filename or "\\" in filename or ".." in filename:
            raise HTTPException(status_code=400, detail="Invalid filename")
        uploads_dir = get_uploads_dir().resolve()
        candidate = (uploads_dir / filename).resolve()
        try:
            candidate.relative_to(uploads_dir)
        except ValueError:
            raise HTTPException(status_code=404, detail="Not found")
        if not candidate.is_file():
            raise HTTPException(status_code=404, detail="Not found")
        return FileResponse(
            candidate,
            headers={"Cache-Control": "public, max-age=31536000, immutable"},
        )

    @app.websocket("/api/ws")
    async def websocket_endpoint(websocket: WebSocket, token: str = Query(...)):
        try:
            claims = decode_access_token(token)
            user_id = claims.get("sub")
            if not user_id:
                await websocket.close(code=4401)
                return
        except HTTPException:
            await websocket.close(code=4401)
            return

        await realtime_manager.connect(user_id, websocket)
        try:
            while True:
                msg = await websocket.receive_text()
                if msg == "ping":
                    await websocket.send_text("pong")
        except WebSocketDisconnect:
            realtime_manager.disconnect(user_id, websocket)
        except Exception:
            realtime_manager.disconnect(user_id, websocket)

    static_dir = _resolve_static_dir()
    if static_dir is not None:
        assets_dir = static_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        index_file = static_dir / "index.html"

        @app.get("/{full_path:path}", include_in_schema=False)
        async def serve_spa(full_path: str):
            if full_path.startswith(("api/", "oauth/")):
                raise HTTPException(status_code=404, detail="Not found")
            if full_path:
                candidate = (static_dir / full_path).resolve()
                try:
                    candidate.relative_to(static_dir.resolve())
                except ValueError:
                    raise HTTPException(status_code=404, detail="Not found")
                if candidate.is_file():
                    return FileResponse(candidate)
            return FileResponse(index_file)

    return app


app = create_app()
