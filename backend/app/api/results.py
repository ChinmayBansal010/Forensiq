import json
from json import JSONDecodeError

from fastapi import APIRouter, Depends, HTTPException

from app.core.auth import verify_firebase_app_check, verify_firebase_token
from app.core.config import DATA_ROOT
from app.core.job_manager import load_owned_job
from app.core.logger import get_logger
from app.core.rate_limit import enforce_rate_limit


router = APIRouter()
logger = get_logger()


@router.get("/{job_id}")
def get_job_results(
    job_id: str,
    uid: str = Depends(verify_firebase_token),
    _app_check: bool = Depends(verify_firebase_app_check),
):
    enforce_rate_limit(uid, "job-results", maximum=60, window_seconds=60)
    job = load_owned_job(job_id, uid)
    results_dir = DATA_ROOT / "jobs" / job.job_id / "results"

    files = {
        "scene": results_dir / "scene.json",
        "trajectories": results_dir / "trajectories.json",
        "timeline": results_dir / "timeline.json",
    }

    missing = [path.name for path in files.values() if not path.is_file()]
    if missing:
        if job.status in {"PENDING", "RUNNING", "PROCESSING"}:
            raise HTTPException(
                status_code=409,
                detail="The reconstruction is still processing.",
            )
        logger.error("Job {} is missing result files: {}", job.job_id, missing)
        raise HTTPException(
            status_code=500,
            detail="The reconstruction results are incomplete. Try again later.",
        )

    response = {}
    try:
        for key, path in files.items():
            with path.open("r", encoding="utf-8") as source:
                response[key] = json.load(source)
    except (OSError, JSONDecodeError) as error:
        logger.exception("Could not read results for job {}", job.job_id)
        raise HTTPException(
            status_code=500,
            detail="The reconstruction results could not be read.",
        ) from error

    return response
