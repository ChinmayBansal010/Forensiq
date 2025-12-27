from fastapi import APIRouter, HTTPException
from app.core.job_manager import load_job

router = APIRouter()

@router.get("/{job_id}")
def job_status(job_id: str):
    try:
        job = load_job(job_id)
        return job
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Job not found")
