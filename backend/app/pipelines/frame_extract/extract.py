import cv2
from pathlib import Path
from app.core.logger import get_logger

logger = get_logger()

def extract_frames(
    video_path: Path,
    output_dir: Path,
    target_fps=None,
    max_frames: int | None = None
) -> int:
    """
    Extract ALL frames from video.
    """

    logger.info(f"Opening video at: {video_path.resolve()}")

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Failed to open video: {video_path}")

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    fps = cap.get(cv2.CAP_PROP_FPS)

    logger.info(f"Video FPS: {fps}, total frames: {total_frames}")

    output_dir.mkdir(parents=True, exist_ok=True)

    saved = 0

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        frame_name = f"frame_{saved:05d}.jpg"
        frame_path = output_dir / frame_name
        cv2.imwrite(str(frame_path), frame)
        saved += 1

        if max_frames is not None and saved >= max_frames:
            logger.info("Reached max_frames limit")
            break

    cap.release()
    logger.info(f"Extracted {saved} frames")

    return saved
