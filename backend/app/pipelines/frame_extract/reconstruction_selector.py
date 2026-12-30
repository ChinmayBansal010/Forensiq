import os
import shutil
import time
from pathlib import Path

import cv2

from app.core.logger import get_logger

logger = get_logger()


def select_reconstruction_frames(
    image_dir: Path,
    output_dir: Path,
    source_fps: float = 5.0,
    target_fps: float = 5.0,
    max_frames: int = 1200,
    blur_threshold: float = 60.0,
) -> Path:
    if source_fps <= 0:
        raise ValueError("source_fps must be greater than zero")
    if target_fps <= 0:
        raise ValueError("target_fps must be greater than zero")
    if max_frames < 20:
        raise ValueError("max_frames must be at least 20")

    started_at = time.perf_counter()
    image_paths = sorted(
        path for path in image_dir.glob("*.jpg")
        if path.is_file()
    )

    if len(image_paths) < 20:
        raise RuntimeError(
            f"Too few extracted JPG frames for reconstruction: {len(image_paths)}"
        )

    output_dir.mkdir(parents=True, exist_ok=True)
    for existing in output_dir.glob("*.jpg"):
        existing.unlink()

    frame_step = max(int(round(source_fps / target_fps)), 1)
    sampled_paths = image_paths[::frame_step][:max_frames]
    selected_paths = []
    previous_thumbnail = None
    diversity_threshold = float(os.getenv("RECON_FRAME_DIVERSITY_THRESHOLD", "7.0"))

    for index, image_path in enumerate(sampled_paths, start=1):
        frame = cv2.imread(str(image_path), cv2.IMREAD_GRAYSCALE)
        if frame is None:
            continue

        sharpness = cv2.Laplacian(frame, cv2.CV_64F).var()
        if sharpness >= blur_threshold:
            thumbnail = cv2.resize(frame, (32, 32), interpolation=cv2.INTER_AREA)
            thumbnail = cv2.equalizeHist(thumbnail)
            if previous_thumbnail is None:
                selected_paths.append(image_path)
                previous_thumbnail = thumbnail
            else:
                difference = float(cv2.absdiff(thumbnail, previous_thumbnail).mean())
                if difference >= diversity_threshold:
                    selected_paths.append(image_path)
                    previous_thumbnail = thumbnail

        if index % 100 == 0:
            logger.info("Checked sharpness for {}/{} frames", index, len(sampled_paths))

    minimum_sharp_frames = max(20, int(len(sampled_paths) * 0.35))
    if len(selected_paths) < minimum_sharp_frames:
        logger.warning(
            "Only {} of {} sampled frames passed blur filtering; "
            "using sampled frames to preserve coverage",
            len(selected_paths),
            len(sampled_paths),
        )
        selected_paths = [
            path for path in sampled_paths
            if cv2.imread(str(path), cv2.IMREAD_GRAYSCALE) is not None
        ]

    if len(selected_paths) < 20:
        raise RuntimeError(
            f"Too few usable reconstruction frames after sampling: {len(selected_paths)}"
        )

    for source_path in selected_paths:
        shutil.copy2(source_path, output_dir / source_path.name)

    elapsed = time.perf_counter() - started_at
    logger.info(
        "Selected {} reconstruction frames from {} extracted frames "
        "({:.2f} FPS target, every {} source frames) in {:.2f} seconds",
        len(selected_paths),
        len(image_paths),
        target_fps,
        frame_step,
        elapsed,
    )

    return output_dir
