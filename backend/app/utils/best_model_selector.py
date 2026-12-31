import re
from pathlib import Path

from app.core.logger import get_logger
from app.pipelines.sfm.colmap_io import read_model

logger = get_logger()

_FRAME_INDEX = re.compile(r"frame[_-]?(\d+)", re.IGNORECASE)


def _model_metrics(model_dir: Path):
    _, images, points3d = read_model(str(model_dir), ext=".bin")
    if not images:
        return None

    frame_indices = []
    for image in images.values():
        match = _FRAME_INDEX.search(image.name)
        if match:
            frame_indices.append(int(match.group(1)))

    temporal_span = (
        max(frame_indices) - min(frame_indices) + 1
        if frame_indices
        else 0
    )
    observations = sum(
        int((image.point3D_ids >= 0).sum())
        for image in images.values()
    )

    return {
        "registered_images": len(images),
        "temporal_span": temporal_span,
        "points3d": len(points3d),
        "observations": observations,
        "first_frame": min(frame_indices) if frame_indices else None,
        "last_frame": max(frame_indices) if frame_indices else None,
    }


def select_best_model(sparse_dir: Path) -> Path:
    best_model = None
    best_score = None
    best_metrics = None

    for model_dir in sorted(sparse_dir.iterdir()):
        if not model_dir.is_dir():
            continue
        if not all(
            (model_dir / filename).is_file()
            for filename in ("cameras.bin", "images.bin", "points3D.bin")
        ):
            continue

        try:
            metrics = _model_metrics(model_dir)
        except Exception:
            logger.exception("Unable to inspect COLMAP sparse model {}", model_dir)
            continue

        if metrics is None:
            continue

        logger.info(
            "COLMAP model candidate {}: {} registered images, {} 3D points, "
            "{} observations, frame span {}-{}",
            model_dir.name,
            metrics["registered_images"],
            metrics["points3d"],
            metrics["observations"],
            metrics["first_frame"],
            metrics["last_frame"],
        )

        score = (
            metrics["registered_images"],
            metrics["temporal_span"],
            metrics["points3d"],
            metrics["observations"],
        )
        if best_score is None or score > best_score:
            best_score = score
            best_model = model_dir
            best_metrics = metrics

    if best_model is None:
        raise RuntimeError("No valid sparse model produced by COLMAP")

    logger.info(
        "Selected COLMAP model {} using actual registered-image count: {} images, "
        "{} 3D points, frame span {}-{}",
        best_model.name,
        best_metrics["registered_images"],
        best_metrics["points3d"],
        best_metrics["first_frame"],
        best_metrics["last_frame"],
    )
    return best_model
