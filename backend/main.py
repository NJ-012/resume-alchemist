import time
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from routers import upload, analyze, tasks, export, users

app = FastAPI(title="Resume Alchemist API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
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
    except Exception as e:
        duration = time.time() - start_time
        print(f"{request.method} {request.url.path} - ERROR - {duration:.2f}s - {str(e)}")
        raise e

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"error": "Internal Server Error", "detail": str(exc)},
    )

app.include_router(upload.router)
app.include_router(analyze.router)
app.include_router(tasks.router)
app.include_router(export.router)
app.include_router(users.router)

@app.get("/health")
async def health_check():
    return {"status": "ok"}
