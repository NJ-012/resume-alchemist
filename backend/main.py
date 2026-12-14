import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import update

from core.config import settings
from db.database import async_session
from db.models import Analysis
from routers import analyze, auth, demo, export, market, tasks, upload, users

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if not settings.DEMO_MODE:
        async with async_session() as db:
            result = await db.execute(
                update(Analysis)
                .where(Analysis.status.in_(("queued", "running")))
                .values(
                    status="error",
                    error_message="Analysis was interrupted by a server restart. You can retry it.",
                )
            )
            await db.commit()
            if result.rowcount:
                logger.warning("Marked %s interrupted analyses as errors", result.rowcount)
    yield


app = FastAPI(title="Resume Alchemist API", version="1.0.0", lifespan=lifespan)

allowed_origins = [origin.strip() for origin in settings.CORS_ORIGINS.split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = time.time()
    try:
        response = await call_next(request)
        duration = time.time() - start_time
        print(f"{request.method} {request.url.path} - {response.status_code} - {duration:.2f}s")
        return response
    except Exception as exc:
        duration = time.time() - start_time
        logger.error(
            "%s %s failed after %.2fs (exception_type=%s)",
            request.method,
            request.url.path,
            duration,
            type(exc).__name__,
        )
        raise

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"error": "Internal Server Error"},
    )

if not settings.DEMO_MODE:
    app.include_router(auth.router)
    app.include_router(upload.router)
    app.include_router(analyze.router)
    app.include_router(tasks.router)
    app.include_router(export.router)
    app.include_router(users.router)
app.include_router(demo.router)
app.include_router(market.router)

@app.get("/health")
async def health_check():
    return {"status": "ok"}
