from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api import upload, status, results, depth
from app.core.logger import get_logger
from fastapi.staticfiles import StaticFiles
from app.core.config import DATA_ROOT

logger = get_logger()

app = FastAPI(
    title="Crime Scene 3D AI Backend",
    description="Video-to-3D reconstruction and analysis backend",
    version="0.1.0",
)

app.mount(
    "/jobs",
    StaticFiles(directory=DATA_ROOT / "jobs"),
    name="jobs"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://192.168.1.36:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# routes
app.include_router(upload.router, prefix="/upload", tags=["Upload"])
app.include_router(status.router, prefix="/status", tags=["Status"])
app.include_router(results.router, prefix="/results", tags=["Results"])
app.include_router(depth.router, prefix="/depth", tags=["Depth 3D"])

@app.get("/")
def health_check():
    logger.info("Health check called")
    return {"status": "ok"}
