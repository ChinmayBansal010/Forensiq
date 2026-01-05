from fastapi import APIRouter, UploadFile, File, BackgroundTasks, Depends
from app.core.config import DATA_ROOT
from app.core.auth import verify_firebase_token
from app.core.firebase_admin import db, firestore
from app.core.job_manager import create_job, save_job
from app.core.pipeline import run_pipeline
from app.core.logger import get_logger

router = APIRouter()
logger = get_logger()

@router.post("")
async def upload_video(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    uid: str = Depends(verify_firebase_token)
):
    job = create_job()
    job.owner_uid = uid
    save_job(job)

    job_dir = DATA_ROOT / "jobs" / job.job_id / "input"
    job_dir.mkdir(parents=True, exist_ok=True)
    video_path = job_dir / "video.mp4"

    with open(video_path, "wb") as f:
        content = await file.read()
        f.write(content)
        f.flush()

    import time
    time.sleep(0.1)
    
    db.collection("users") \
        .document(uid) \
        .collection("jobs") \
        .document(job.job_id) \
        .set({
            "job_id": job.job_id,
            "filename": file.filename,
            "status": "PENDING",
            "created_at": firestore.SERVER_TIMESTAMP
        })
    
    background_tasks.add_task(run_pipeline, job.job_id, uid)

    logger.info(f"Job {job.job_id} queued")

    return {
        "job_id": job.job_id,
        "status": "PENDING"
    }
