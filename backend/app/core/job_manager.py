import uuid
import json
from datetime import datetime, timezone
from pathlib import Path
from app.schemas.job import Job
from app.core.config import DATA_ROOT
from app.core.logger import get_logger

logger = get_logger()

JOBS_DIR = DATA_ROOT / "jobs"
JOBS_DIR.mkdir(exist_ok=True, parents=True)

def _now():
    return datetime.now(timezone.utc)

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
        updated_at=_now()
    )

    save_job(job)
    logger.info(f"Created job {job_id}")
    return job

def save_job(job: Job):
    job_path = JOBS_DIR / job.job_id / "job.json"
    job.updated_at = _now()
    with open(job_path, "w") as f:
        json.dump(job.dict(), f, indent=2, default=str)

def load_job(job_id: str) -> Job:
    job_path = JOBS_DIR / job_id / "job.json"
    if not job_path.exists():
        raise FileNotFoundError("Job not found")

    with open(job_path) as f:
        data = json.load(f)

    return Job(**data)

def update_status(job_id: str, status: str, error: str = None):
    job = load_job(job_id)
    job.status = status
    job.error = error
    save_job(job)
    logger.info(f"Job {job_id} updated to {status}")
