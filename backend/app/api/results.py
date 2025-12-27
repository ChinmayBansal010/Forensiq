from fastapi import APIRouter, HTTPException
from pathlib import Path

router = APIRouter()

@router.get("/{job_id}")
def job_results(job_id: str):
    results_path = Path("data") / "jobs" / job_id / "results" / "scene.json"
    if not results_path.exists():
        raise HTTPException(status_code=404, detail="Results not ready")

    return results_path.read_text()
