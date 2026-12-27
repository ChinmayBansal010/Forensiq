import json
import threading
from json import JSONDecodeError

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException

from app.core.auth import verify_firebase_app_check, verify_firebase_token
from app.core.config import DATA_ROOT
from app.core.job_manager import load_owned_job
from app.core.logger import get_logger
from app.core.rate_limit import enforce_rate_limit
from app.pipelines.sfm.depth_estimation import build_depth_output


router = APIRouter()
logger = get_logger()
_running_jobs = set()
_lock = threading.Lock()


def _depth_worker(job_id: str):
    job_dir = DATA_ROOT / "jobs" / job_id
    output_dir = job_dir / "results" / "depth"
    try:
        output_dir.mkdir(parents=True, exist_ok=True)
        (output_dir / "status.json").write_text(
            json.dumps({"status": "RUNNING"}), encoding="utf-8"
        )

        model_dir = job_dir / "recon" / "sparse" / "0"
        if not model_dir.exists():
            sparse_dir = job_dir / "recon" / "sparse"
            candidates = sorted(sparse_dir.glob("*")) if sparse_dir.is_dir() else []
            model_dir = next((path for path in candidates if path.is_dir()), model_dir)

        image_dir = job_dir / "recon" / "colmap_images"
        result = build_depth_output(model_dir, image_dir, output_dir)
        logger.info("Depth 3D generation completed for job {}", job_id)
        return result
    except Exception:
        logger.exception("Depth 3D generation failed for job {}", job_id)
        output_dir.mkdir(parents=True, exist_ok=True)
        (output_dir / "status.json").write_text(
            json.dumps(
                {
                    "status": "FAILED",
                    "error": "Depth reconstruction failed. Check the server logs.",
                }
            ),
            encoding="utf-8",
        )
    finally:
        with _lock:
            _running_jobs.discard(job_id)


@router.post("/{job_id}/build")
def build_depth(
    job_id: str,
    background_tasks: BackgroundTasks,
    uid: str = Depends(verify_firebase_token),
    _app_check: bool = Depends(verify_firebase_app_check),
):
    enforce_rate_limit(uid, "depth-build", maximum=3, window_seconds=60 * 60)
    job = load_owned_job(job_id, uid)
    job_dir = DATA_ROOT / "jobs" / job.job_id

    if not (job_dir / "results" / "scene.json").is_file():
        raise HTTPException(
            status_code=409,
            detail="The COLMAP reconstruction is not ready.",
        )

    status_path = job_dir / "results" / "depth" / "status.json"
    if status_path.is_file():
        try:
            current_status = json.loads(status_path.read_text(encoding="utf-8"))
        except (OSError, JSONDecodeError) as error:
            logger.exception("Could not read depth status for job {}", job.job_id)
            raise HTTPException(status_code=500, detail="Depth status could not be read.") from error

        if current_status.get("status") in {"COMPLETED", "RUNNING"}:
            return current_status

    with _lock:
        if job.job_id in _running_jobs:
            return {"status": "RUNNING"}
        _running_jobs.add(job.job_id)

    background_tasks.add_task(_depth_worker, job.job_id)
    return {"status": "RUNNING"}


@router.get("/{job_id}/status")
def depth_status(
    job_id: str,
    uid: str = Depends(verify_firebase_token),
    _app_check: bool = Depends(verify_firebase_app_check),
):
    enforce_rate_limit(uid, "depth-status", maximum=90, window_seconds=60)
    job = load_owned_job(job_id, uid)
    status_path = DATA_ROOT / "jobs" / job.job_id / "results" / "depth" / "status.json"

    if not status_path.is_file():
        return {"status": "NOT_BUILT"}

    try:
        return json.loads(status_path.read_text(encoding="utf-8"))
    except (OSError, JSONDecodeError) as error:
        logger.exception("Could not read depth status for job {}", job.job_id)
        raise HTTPException(status_code=500, detail="Depth status could not be read.") from error
