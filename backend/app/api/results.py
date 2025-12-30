from fastapi import APIRouter, HTTPException
from app.core.config import DATA_ROOT
import json

router = APIRouter()

@router.get("/{job_id}")
def get_job_results(job_id: str):
    """
    Returns all reconstruction outputs needed by the frontend viewer.
    """

    job_dir = DATA_ROOT / "jobs" / job_id
    results_dir = job_dir / "results"

    if not job_dir.exists():
        raise HTTPException(status_code=404, detail="Job not found")

    if not results_dir.exists():
        raise HTTPException(status_code=404, detail="Results not available yet")

    files = {
        "scene": results_dir / "scene.json",
        "trajectories": results_dir / "trajectories.json",
        "timeline": results_dir / "timeline.json",
    }

    response = {}

    for key, path in files.items():
        if not path.exists():
            raise HTTPException(
                status_code=404,
                detail=f"Missing result file: {path.name}"
            )

        with open(path, "r") as f:
            response[key] = json.load(f)

    return response
