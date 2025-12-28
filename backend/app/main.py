from fastapi import FastAPI
from app.api import upload, status, results
from app.core.logger import get_logger

logger = get_logger()

app = FastAPI(
    title="Crime Scene 3D AI Backend",
    description="Video-to-3D reconstruction and analysis backend",
    version="0.1.0",
)

# routes
app.include_router(upload.router, prefix="/upload", tags=["Upload"])
app.include_router(status.router, prefix="/status", tags=["Status"])
app.include_router(results.router, prefix="/results", tags=["Results"])

@app.get("/")
def health_check():
    logger.info("Health check called")
    return {"status": "ok"}
