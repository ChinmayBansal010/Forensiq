from pathlib import Path
from app.core.job_manager import update_status
from app.pipelines.frame_extract.extract import extract_frames
from app.core.logger import get_logger
from app.utils.video import normalize_video
from app.core.config import DATA_ROOT

logger = get_logger()

def run_pipeline(job_id: str):
    try:
        update_status(job_id, "RUNNING")

        job_dir = DATA_ROOT / "jobs" / job_id
        
        input_video = job_dir / "input" / "video.mp4"
        safe_video = job_dir / "input" / "video_safe.mp4"
        frames_dir = job_dir / "frames"
        
        normalize_video(input_video, safe_video)

        logger.info(f"Starting frame extraction for job {job_id}")
        extract_frames(
            video_path=safe_video,
            output_dir=frames_dir,
            target_fps=2.0,
            max_frames=300
        )

        # Next stages will be added here
        update_status(job_id, "COMPLETED")

    except Exception as e:
        logger.exception("Pipeline failed")
        update_status(job_id, "FAILED", error=str(e))
