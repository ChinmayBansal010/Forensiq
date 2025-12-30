from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from app.core.auth import verify_firebase_token
from app.core.job_manager import load_job, update_status
from app.core.pipeline import run_pipeline
from app.core.firebase_admin import db, firestore

router = APIRouter()

@router.post("/{job_id}/retry")
def retry_job(
    job_id: str,
    background_tasks: BackgroundTasks,
    uid: str = Depends(verify_firebase_token)
):
    job = load_job(job_id)

    if job.owner_uid != uid:
        raise HTTPException(status_code=403, detail="Not your job")

    if job.status != "FAILED":
        raise HTTPException(status_code=400, detail="Only FAILED jobs can be retried")

    # Reset local state
    update_status(job_id, "PENDING")

    # Reset Firestore
    db.collection("users") \
        .document(uid) \
        .collection("jobs") \
        .document(job_id) \
        .update({
            "status": "PENDING",
            "stage": "UPLOAD",
            "error": None,
            "updated_at": firestore.SERVER_TIMESTAMP
        })

    # Re-run pipeline
    background_tasks.add_task(run_pipeline, job_id, uid)

    return {"ok": True, "job_id": job_id}
