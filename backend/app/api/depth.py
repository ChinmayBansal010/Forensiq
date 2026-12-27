import json
import threading
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, HTTPException

from app.core.config import DATA_ROOT
from app.core.logger import get_logger
from app.pipelines.sfm.depth_estimation import build_depth_output
from app.pipelines.sfm.colmap_io import read_model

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
            candidates = sorted((job_dir / "recon" / "sparse").glob("*"))
            model_dir = next((path for path in candidates if path.is_dir()), model_dir)
        image_dir = job_dir / "recon" / "colmap_images"
        result = build_depth_output(model_dir, image_dir, output_dir)
        logger.info("Depth 3D generation completed for job {}", job_id)
    except Exception as error:
        logger.exception("Depth 3D generation failed for job {}", job_id)
        (output_dir / "status.json").write_text(
            json.dumps({"status": "FAILED", "error": str(error)}), encoding="utf-8"
        )
    finally:
        with _lock:
            _running_jobs.discard(job_id)


@router.post("/{job_id}/build")
def build_depth(job_id: str, background_tasks: BackgroundTasks):
    job_dir = DATA_ROOT / "jobs" / job_id
    if not job_dir.is_dir():
        raise HTTPException(status_code=404, detail="Job not found")
    if not (job_dir / "results" / "scene.json").is_file():
        raise HTTPException(status_code=409, detail="COLMAP reconstruction is not ready.")
    status_path = job_dir / "results" / "depth" / "status.json"
    if status_path.is_file():
        status = json.loads(status_path.read_text(encoding="utf-8"))
        if status.get("status") == "COMPLETED":
            return status
        if status.get("status") == "RUNNING":
            return status
    with _lock:
        if job_id in _running_jobs:
            return {"status": "RUNNING"}
        _running_jobs.add(job_id)
    background_tasks.add_task(_depth_worker, job_id)
    return {"status": "RUNNING"}


@router.get("/{job_id}/status")
def depth_status(job_id: str):
    job_dir = DATA_ROOT / "jobs" / job_id
    if not job_dir.is_dir():
        raise HTTPException(status_code=404, detail="Job not found")
    status_path = job_dir / "results" / "depth" / "status.json"
    if not status_path.is_file():
        return {"status": "NOT_BUILT"}
    return json.loads(status_path.read_text(encoding="utf-8"))
