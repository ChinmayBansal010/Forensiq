import cv2
from pathlib import Path
from app.core.logger import get_logger
from app.pipelines.frame_extract.sampler import should_sample
from app.pipelines.frame_extract.filter import is_blurry

logger = get_logger()

def extract_frames(
    video_path: Path,
    output_dir: Path,
    target_fps: float = 2.0,
    max_frames: int | None = None
) -> int:
    """
    Extract frames from video at approximately target_fps.

    Returns:
        number of frames extracted
    """
    logger.info(f"Opening video at: {video_path.resolve()}")
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Failed to open video: {video_path}")

    fps = cap.get(cv2.CAP_PROP_FPS)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    logger.info(f"Video FPS: {fps}, total frames: {total_frames}")

    frame_idx = 0
    saved = 0
    dropped_blur = 0
    

    output_dir.mkdir(parents=True, exist_ok=True)

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        if should_sample(frame_idx, fps, target_fps):
            blurry, score = is_blurry(frame)

            # if blurry:
            #     dropped_blur += 1
            #     frame_idx += 1
            #     continue

            frame_name = f"frame_{saved:05d}.jpg"
            frame_path = output_dir / frame_name
            cv2.imwrite(str(frame_path), frame)
            saved += 1

            if max_frames and saved >= max_frames:
                logger.info("Reached max_frames limit")
                break

        frame_idx += 1

    cap.release()
    logger.info(f"Extracted {saved} frames")
    expected_frames = int((total_frames / fps) * target_fps)

    if saved < expected_frames * 0.6:
        logger.warning(
            f"Too many frames filtered: kept {saved}/{expected_frames}. "
            "Consider lowering blur threshold."
        )
        
    return saved
