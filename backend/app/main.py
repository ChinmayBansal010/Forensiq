import os
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import chat, depth, jobs, results, upload
from app.core.logger import get_logger


logger = get_logger()

default_origins = [
    "https://forensiq-chinmay-bansals-projects.vercel.app",
    "https://forensiq-git-main-chinmay-bansals-projects.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
configured_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
]
allowed_origins = list(dict.fromkeys(default_origins + configured_origins))

app = FastAPI(
    title="ForensiQ API",
    description="Authenticated video-to-3D reconstruction API",
    version="0.2.0",
    debug=False,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=[
        "Accept",
        "Authorization",
        "Content-Type",
        "X-Firebase-AppCheck",
    ],
    expose_headers=["X-Request-ID"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    request_id = uuid.uuid4().hex
    request.state.request_id = request_id

    if request.method == "POST" and request.url.path.rstrip("/") == "/upload":
        content_length = request.headers.get("content-length")
        if not content_length:
            return JSONResponse(
                status_code=411,
                content={"detail": "The upload request must include its content length."},
                headers={
                    "X-Request-ID": request_id,
                    "X-Content-Type-Options": "nosniff",
                    "Cache-Control": "no-store",
                },
            )

        try:
            request_size = int(content_length)
        except ValueError:
            return JSONResponse(
                status_code=400,
                content={"detail": "The upload content length is invalid."},
                headers={
                    "X-Request-ID": request_id,
                    "X-Content-Type-Options": "nosniff",
                    "Cache-Control": "no-store",
                },
            )

        max_upload_bytes = int(os.getenv("MAX_UPLOAD_BYTES", str(500 * 1024 * 1024)))
        if request_size > max_upload_bytes + 1024 * 1024:
            return JSONResponse(
                status_code=413,
                content={"detail": "The video is larger than the configured upload limit."},
                headers={
                    "X-Request-ID": request_id,
                    "X-Content-Type-Options": "nosniff",
                    "Cache-Control": "no-store",
                },
            )

    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Cache-Control"] = response.headers.get(
        "Cache-Control",
        "no-store",
    )
    return response


@app.exception_handler(Exception)
async def handle_unexpected_error(request: Request, error: Exception):
    request_id = getattr(request.state, "request_id", "unavailable")
    logger.exception(
        "Unhandled API error [{}] on {} {}",
        request_id,
        request.method,
        request.url.path,
    )
    return JSONResponse(
        status_code=500,
        content={
            "detail": "An unexpected server error occurred.",
            "request_id": request_id,
        },
        headers={
            "X-Request-ID": request_id,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
    )


app.include_router(upload.router, prefix="/upload", tags=["Upload"])
app.include_router(chat.router, prefix="/chat", tags=["Assistant"])
app.include_router(results.router, prefix="/results", tags=["Results"])
app.include_router(depth.router, prefix="/depth", tags=["Depth 3D"])
app.include_router(jobs.router, prefix="/jobs", tags=["Jobs"])


@app.get("/")
def health_check():
    return {"status": "ok"}
