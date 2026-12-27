import os
import re
import shutil
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Request, UploadFile, status

from app.core.auth import verify_firebase_app_check, verify_firebase_token
from app.core.config import DATA_ROOT
from app.core.firebase_admin import db, firestore
from app.core.job_manager import create_job, save_job
from app.core.logger import get_logger
from app.core.pipeline import run_pipeline
from app.core.rate_limit import enforce_rate_limit


router = APIRouter()
logger = get_logger()
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(500 * 1024 * 1024)))
CHUNK_SIZE = 1024 * 1024
ALLOWED_EXTENSIONS = {".mp4", ".mov", ".avi"}
ALLOWED_CONTENT_TYPES = {
    "video/mp4",
    "video/quicktime",
    "video/x-msvideo",
    "video/avi",
    "application/octet-stream",
}


def _safe_filename(filename: str | None) -> str:
    if not filename:
        raise HTTPException(status_code=400, detail="Choose a video file to upload.")

    name = Path(filename.replace("\\", "/")).name
    name = re.sub(r"[\x00-\x1f\x7f]", "", name).strip()
    if not name or len(name) > 255:
        raise HTTPException(status_code=400, detail="The video filename is invalid.")
    return name


def _has_supported_container_header(extension: str, header: bytes) -> bool:
    if extension in {".mp4", ".mov"}:
        return len(header) >= 8 and header[4:8] == b"ftyp"
    if extension == ".avi":
        return len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"AVI "
    return False


@router.post("", status_code=status.HTTP_201_CREATED)
async def upload_video(
    request: Request,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    uid: str = Depends(verify_firebase_token),
    _app_check: bool = Depends(verify_firebase_app_check),
):
    enforce_rate_limit(uid, "video-upload", maximum=5, window_seconds=60 * 60)

    filename = _safe_filename(file.filename)
    extension = Path(filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=415,
            detail="Upload an MP4, MOV, or AVI video.",
        )

    content_type = (file.content_type or "").lower()
    if content_type and content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=415,
            detail="The uploaded file must be a supported video.",
        )

    content_length = request.headers.get("content-length")
    if content_length:
        try:
            request_size = int(content_length)
        except ValueError as error:
            raise HTTPException(status_code=400, detail="Invalid upload size.") from error
        if request_size > MAX_UPLOAD_BYTES + 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="The video is larger than the 500 MB upload limit.",
            )

    job = create_job()
    job.owner_uid = uid
    video_path = DATA_ROOT / "jobs" / job.job_id / "input" / "video.mp4"

    try:
        total_size = 0
        header = bytearray()

        with video_path.open("wb") as output:
            while True:
                chunk = await file.read(CHUNK_SIZE)
                if not chunk:
                    break

                total_size += len(chunk)
                if total_size > MAX_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail="The video is larger than the 500 MB upload limit.",
                    )

                if len(header) < 32:
                    header.extend(chunk[: 32 - len(header)])
                output.write(chunk)

        if total_size == 0:
            raise HTTPException(status_code=400, detail="The selected video is empty.")

        if not _has_supported_container_header(extension, bytes(header)):
            raise HTTPException(
                status_code=415,
                detail="The file contents do not match an MP4, MOV, or AVI video.",
            )

        save_job(job)

        db.collection("users").document(uid).collection("jobs").document(job.job_id).set(
            {
                "job_id": job.job_id,
                "filename": filename,
                "status": "PENDING",
                "created_at": firestore.SERVER_TIMESTAMP,
            }
        )

        background_tasks.add_task(run_pipeline, job.job_id, uid)
        logger.info("Job {} queued for user {}", job.job_id, uid)

        return {"job_id": job.job_id, "status": "PENDING"}
    except HTTPException:
        shutil.rmtree(video_path.parent.parent, ignore_errors=True)
        raise
    except Exception as error:
        shutil.rmtree(video_path.parent.parent, ignore_errors=True)
        logger.exception("Could not create upload job for user {}", uid)
        raise HTTPException(
            status_code=500,
            detail="The upload could not be saved. Try again.",
        ) from error
    finally:
        await file.close()
