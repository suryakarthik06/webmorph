from __future__ import annotations

import os
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path

if __name__ == "__main__":
    _backend_dir = str(Path(__file__).resolve().parents[1])
    if _backend_dir not in sys.path:
        sys.path.insert(0, _backend_dir)
    os.chdir(_backend_dir)

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import (
    auth_router,
    chat_router,
    evaluation_router,
    feedback_router,
    health_router,
    preferences_router,
    workspace_router,
)
from app.core.config import get_settings
from app.core.logging import logger
from app.database.init_db import ensure_tables_and_seed
from app.database.session import SessionLocal


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db = SessionLocal()
    try:
        ensure_tables_and_seed(db)
    finally:
        db.close()
    logger.info("WebMorph backend started successfully")
    yield
    logger.info("WebMorph backend shutting down")


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="WebMorph Adaptive Interface API",
        description="WebMorph: Interfaces That Reconfigure Around User Intent",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def request_timing_middleware(request: Request, call_next):
        started = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception as exc:
            logger.exception("Unhandled error on %s %s: %s", request.method, request.url.path, exc)
            return JSONResponse(
                status_code=500,
                content={"detail": "An unexpected server error occurred."},
            )
        elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
        response.headers["X-Process-Time-Ms"] = str(elapsed_ms)
        return response

    prefix = settings.api_v1_prefix
    app.include_router(health_router, prefix=prefix)
    app.include_router(auth_router, prefix=prefix)
    app.include_router(preferences_router, prefix=prefix)
    app.include_router(workspace_router, prefix=prefix)
    app.include_router(feedback_router, prefix=prefix)
    app.include_router(evaluation_router, prefix=prefix)
    app.include_router(chat_router, prefix=prefix)

    return app


app = create_app()

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
