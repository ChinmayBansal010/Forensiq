import mimetypes
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response, status
from fastapi.responses import FileResponse

from app.core.auth import verify_firebase_app_check, verify_firebase_token
from app.core.config import DATA_ROOT
from app.core.firebase_admin import db, firestore
from app.core.job_manager import delete_job_files, load_owned_job, update_status
from app.core.logger import get_logger
from app.core.pipeline import run_pipeline
from app.core.rate_limit import enforce_rate_limit


router = APIRouter()
logger = get_logger()
ALLOWED_ASSET_SUFFIXES = {".ply", ".ksplat", ".splat", ".png", ".jpg", ".jpeg"}


@router.post("/{job_id}/retry")
def retry_job(
    job_id: str,
    background_tasks: BackgroundTasks,
    uid: str = Depends(verify_firebase_token),
    _app_check: bool = Depends(verify_firebase_app_check),
):
    enforce_rate_limit(uid, "job-retry", maximum=3, window_seconds=60 * 60)
    job = load_owned_job(job_id, uid)

    if job.status != "FAILED":
        raise HTTPException(
            status_code=409,
            detail="Only failed reconstructions can be retried.",
        )

    update_status(job.job_id, "PENDING")
    db.collection("users").document(uid).collection("jobs").document(job.job_id).set(
        {
            "status": "PENDING",
            "stage": "UPLOAD",
            "error": None,
            "updated_at": firestore.SERVER_TIMESTAMP,
        },
        merge=True,
    )

    background_tasks.add_task(run_pipeline, job.job_id, uid)
    logger.info("Job {} retry queued for user {}", job.job_id, uid)
    return {"ok": True, "job_id": job.job_id, "status": "PENDING"}


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_job(
    job_id: str,
    uid: str = Depends(verify_firebase_token),
    _app_check: bool = Depends(verify_firebase_app_check),
):
    enforce_rate_limit(uid, "job-delete", maximum=20, window_seconds=60 * 60)
    job = load_owned_job(job_id, uid)

    if job.status in {"PENDING", "RUNNING", "PROCESSING"}:
        raise HTTPException(
            status_code=409,
            detail="Wait until processing finishes before deleting this reconstruction.",
        )

    try:
        db.collection("users").document(uid).collection("jobs").document(job.job_id).delete()
        delete_job_files(job.job_id)
    except Exception as error:
        logger.exception("Could not delete job {} for user {}", job.job_id, uid)
        raise HTTPException(
            status_code=500,
            detail="The reconstruction could not be deleted. Try again.",
        ) from error

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{job_id}/{asset_path:path}")
def get_job_asset(
    job_id: str,
    asset_path: str,
    uid: str = Depends(verify_firebase_token),
    _app_check: bool = Depends(verify_firebase_app_check),
):
    enforce_rate_limit(uid, "job-assets", maximum=120, window_seconds=60)
    job = load_owned_job(job_id, uid)

    requested_path = Path(asset_path)
    if (
        requested_path.is_absolute()
        or not requested_path.parts
        or requested_path.parts[0] != "results"
        or any(part in {"", ".", ".."} for part in requested_path.parts)
    ):
        raise HTTPException(status_code=404, detail="Asset not found.")

    job_dir = DATA_ROOT / "jobs" / job.job_id
    results_root = (job_dir / "results").resolve()
    asset_file = (job_dir / requested_path).resolve()

    try:
        asset_file.relative_to(results_root)
    except ValueError as error:
        raise HTTPException(status_code=404, detail="Asset not found.") from error

    if asset_file.suffix.lower() not in ALLOWED_ASSET_SUFFIXES or not asset_file.is_file():
        raise HTTPException(status_code=404, detail="Asset not found.")

    media_type = mimetypes.guess_type(asset_file.name)[0] or "application/octet-stream"
    return FileResponse(
        asset_file,
        media_type=media_type,
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
