import time
from pathlib import Path

import cv2

from app.core.logger import get_logger

logger = get_logger()


def extract_frames(
    video_path: Path,
    output_dir: Path,
    target_fps=None,
    max_frames: int | None = None,
) -> int:
    logger.info("Opening video at {}", video_path.resolve())
    started_at = time.perf_counter()

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Failed to open video: {video_path}")

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    fps = cap.get(cv2.CAP_PROP_FPS)

    logger.info("Video FPS: {:.2f}, total frames: {}", fps, total_frames)
    output_dir.mkdir(parents=True, exist_ok=True)

    saved = 0
    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            frame_name = f"frame_{saved:05d}.jpg"
            frame_path = output_dir / frame_name
            if not cv2.imwrite(str(frame_path), frame):
                raise RuntimeError(f"Failed to write extracted frame: {frame_path}")
            saved += 1

            if saved % 100 == 0:
                logger.info("Extracted {}/{} frames", saved, total_frames)

            if max_frames is not None and saved >= max_frames:
                logger.info("Reached max_frames limit: {}", max_frames)
                break
    finally:
        cap.release()

    elapsed = time.perf_counter() - started_at
    logger.info("Extracted {} frames in {:.2f} seconds", saved, elapsed)
    return saved
