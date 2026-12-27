import os
import shutil
from pathlib import Path

import cv2

from app.core.logger import get_logger

logger = get_logger()


def select_reconstruction_frames(
    image_dir: Path,
    output_dir: Path,
    source_fps: float = 30.0,
    target_fps: float = 2.0,
    max_frames: int = 1200,
    blur_threshold: float = 60.0,
) -> Path:
    if source_fps <= 0:
        raise ValueError("source_fps must be greater than zero")
    if target_fps <= 0:
        raise ValueError("target_fps must be greater than zero")
    if max_frames < 20:
        raise ValueError("max_frames must be at least 20")

    image_paths = sorted(
        path for path in image_dir.iterdir()
        if path.is_file() and path.suffix.lower() in {".jpg", ".jpeg", ".png"}
    )

    if len(image_paths) < 20:
        raise RuntimeError(
            f"Too few extracted frames for reconstruction: {len(image_paths)}"
        )

    output_dir.mkdir(parents=True, exist_ok=True)
    for existing in output_dir.iterdir():
        if existing.is_file() and existing.suffix.lower() in {".jpg", ".jpeg", ".png"}:
            existing.unlink()

    frame_step = max(int(round(source_fps / target_fps)), 1)
    sampled_paths = image_paths[::frame_step][:max_frames]
    selected_paths = []

    for image_path in sampled_paths:
        frame = cv2.imread(str(image_path), cv2.IMREAD_GRAYSCALE)
        if frame is None:
            logger.warning("Skipping unreadable reconstruction frame: %s", image_path.name)
            continue

        sharpness = cv2.Laplacian(frame, cv2.CV_64F).var()
        if sharpness >= blur_threshold:
            selected_paths.append(image_path)

    if len(selected_paths) < 20:
        logger.warning(
            "Only %s sharp frames passed filtering; using sampled frames without blur filtering",
            len(selected_paths),
        )
        selected_paths = [
            path for path in sampled_paths
            if cv2.imread(str(path), cv2.IMREAD_GRAYSCALE) is not None
        ]

    if len(selected_paths) < 20:
        raise RuntimeError(
            f"Too few usable reconstruction frames after sampling: {len(selected_paths)}"
        )

    for index, source_path in enumerate(selected_paths):
        destination = output_dir / f"frame_{index:05d}{source_path.suffix.lower()}"
        shutil.copy2(source_path, destination)

    logger.info(
        "Selected %s reconstruction frames from %s extracted frames "
        "(%.2f FPS target, every %s source frames)",
        len(selected_paths),
        len(image_paths),
        target_fps,
        frame_step,
    )

    return output_dir
