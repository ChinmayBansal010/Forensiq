from datetime import datetime, timezone
from app.core.job_manager import load_job, save_job
from app.core.firebase_admin import db, firestore
from app.core.logger import get_logger

logger = get_logger()

def update_job_state(
    job_id: str,
    status: str,
    uid: str | None = None,
    error: str | None = None
):
    """
    Single authoritative place to update job state
    - Updates local job.json
    - Mirrors state to Firestore (if uid exists)
    """

    # -------- Local job.json --------
    job = load_job(job_id)
    job.status = status
    job.error = error
    job.updated_at = datetime.now(timezone.utc)
    save_job(job)

    # -------- Firestore mirror --------
    if uid:
        update = {
            "status": status,
            "updated_at": firestore.SERVER_TIMESTAMP
        }
        if error:
            update["error"] = error

        db.collection("users") \
            .document(uid) \
            .collection("jobs") \
            .document(job_id) \
            .update(update)

    logger.info(f"Job {job_id} → {status}")

def update_stage( 
    job_id: str,
    stage: str,
    uid: str | None = None
):
    if(uid):
        db.collection("users") \
            .document(uid) \
            .collection("jobs") \
            .document(job_id) \
            .update({
                "stage": stage,
                "updated_at": firestore.SERVER_TIMESTAMP
            })
            
    logger.info(f"Job {job_id} stage → {stage}")