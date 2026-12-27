import json
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import HTTPException

from app.core.config import DATA_ROOT
from app.core.firebase_admin import db
from app.core.logger import get_logger
from app.schemas.job import Job


logger = get_logger()
JOBS_DIR = DATA_ROOT / "jobs"
DELETED_JOBS_DIR = DATA_ROOT / ".deleted_jobs"
JOBS_DIR.mkdir(exist_ok=True, parents=True)
DELETED_JOBS_DIR.mkdir(exist_ok=True, parents=True)
DELETED_JOB_TOMBSTONE_SECONDS = 30 * 24 * 60 * 60


def _now():
    return datetime.now(timezone.utc)


def normalize_job_id(job_id: str) -> str:
    try:
        return str(uuid.UUID(str(job_id)))
    except (ValueError, TypeError, AttributeError) as error:
        raise FileNotFoundError("Job not found") from error


def create_job() -> Job:
    job_id = str(uuid.uuid4())

    job_dir = JOBS_DIR / job_id
    (job_dir / "input").mkdir(parents=True)
    (job_dir / "frames").mkdir()
    (job_dir / "recon").mkdir()
    (job_dir / "results").mkdir()

    job = Job(
        job_id=job_id,
        status="PENDING",
        created_at=_now(),
        updated_at=_now(),
    )

    save_job(job)
    logger.info("Created job {}", job_id)
    return job


def save_job(job: Job):
    job_id = normalize_job_id(job.job_id)
    job_path = JOBS_DIR / job_id / "job.json"
    job.updated_at = _now()
    with job_path.open("w", encoding="utf-8") as output:
        json.dump(job.dict(), output, indent=2, default=str)


def load_job(job_id: str) -> Job:
    normalized_id = normalize_job_id(job_id)
    job_path = JOBS_DIR / normalized_id / "job.json"
    if not job_path.is_file():
        raise FileNotFoundError("Job not found")

    with job_path.open(encoding="utf-8") as source:
        data = json.load(source)

    return Job(**data)


def _recently_deleted(job_id: str) -> bool:
    marker = DELETED_JOBS_DIR / f"{job_id}.json"
    if not marker.is_file():
        return False

    age = _now().timestamp() - marker.stat().st_mtime
    if age > DELETED_JOB_TOMBSTONE_SECONDS:
        marker.unlink(missing_ok=True)
        return False
    return True


def mark_job_deleted(job_id: str) -> None:
    normalized_id = normalize_job_id(job_id)
    marker = DELETED_JOBS_DIR / f"{normalized_id}.json"
    with marker.open("w", encoding="utf-8") as output:
        json.dump({"deleted_at": _now().isoformat()}, output)


def load_owned_job(job_id: str, uid: str) -> Job:
    try:
        normalized_id = normalize_job_id(job_id)
    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail="Job not found.") from error

    if _recently_deleted(normalized_id):
        raise HTTPException(status_code=410, detail="This reconstruction has been deleted.")

    try:
        job = load_job(normalized_id)
    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail="Job not found.") from error

    if job.owner_uid:
        if job.owner_uid != uid:
            raise HTTPException(status_code=404, detail="Job not found.")
        return job

    try:
        legacy_record = (
            db.collection("users")
            .document(uid)
            .collection("jobs")
            .document(normalized_id)
            .get()
        )
    except Exception as error:
        logger.exception("Could not verify legacy ownership for job {}", normalized_id)
        raise HTTPException(
            status_code=503,
            detail="Job ownership could not be verified. Try again.",
        ) from error

    if not legacy_record.exists:
        raise HTTPException(status_code=404, detail="Job not found.")

    job.owner_uid = uid
    try:
        save_job(job)
    except OSError as error:
        logger.exception("Could not migrate ownership for job {}", normalized_id)
        raise HTTPException(
            status_code=500,
            detail="Job ownership could not be saved. Try again.",
        ) from error

    return job


def update_status(job_id: str, status: str, error: str = None):
    job = load_job(job_id)
    job.status = status
    job.error = error
    save_job(job)
    logger.info("Job {} updated to {}", job_id, status)


def delete_job_files(job_id: str) -> None:
    normalized_id = normalize_job_id(job_id)
    job_dir = JOBS_DIR / normalized_id

    mark_job_deleted(normalized_id)
    if job_dir.exists():
        shutil.rmtree(job_dir)

    logger.info("Deleted local files for job {}", normalized_id)
