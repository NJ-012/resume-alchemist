import logging
import time
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from core.config import settings
from routers import upload, analyze, tasks, export, users
from routers import demo

app = FastAPI(title="Resume Alchemist API", version="1.0.0")
logger = logging.getLogger(__name__)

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
    app.include_router(upload.router)
    app.include_router(analyze.router)
    app.include_router(tasks.router)
    app.include_router(export.router)
    app.include_router(users.router)
app.include_router(demo.router)

@app.get("/health")
async def health_check():
    return {"status": "ok"}
