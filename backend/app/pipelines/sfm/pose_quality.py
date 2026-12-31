import os
import re
from pathlib import Path

import numpy as np

from app.core.logger import get_logger
from app.pipelines.sfm.colmap_io import read_model

logger = get_logger()
_FRAME_INDEX = re.compile(r"(?:frame[_-]?)?(\\d+)", re.IGNORECASE)


def _camera_center(image):
    rotation = image.qvec2rotmat()
    return -rotation.T @ np.asarray(image.tvec, dtype=np.float64)


def _rotation_delta_degrees(first, second):
    relative = first.qvec2rotmat() @ second.qvec2rotmat().T
    cosine = np.clip((np.trace(relative) - 1.0) * 0.5, -1.0, 1.0)
    return float(np.degrees(np.arccos(cosine)))


def _frame_number(image):
    match = _FRAME_INDEX.search(Path(image.name).stem)
    return int(match.group(1)) if match else None


def _percentile(values, percentile, default=0.0):
    finite = np.asarray(values, dtype=np.float64)
    finite = finite[np.isfinite(finite)]
    return float(np.percentile(finite, percentile)) if finite.size else float(default)


def analyze_sparse_model(model_dir: Path) -> dict:
    cameras, images, points3d = read_model(str(model_dir), ext=".bin")
    if not images:
        raise RuntimeError("COLMAP sparse model contains no registered images.")
    if not points3d:
        raise RuntimeError("COLMAP sparse model contains no triangulated 3D points.")

    point_errors = [float(point.error) for point in points3d.values()]
    observations = np.asarray(
        [len(image.point3D_ids[image.point3D_ids >= 0]) for image in images.values()],
        dtype=np.int64,
    )
    ordered = sorted(
        images.values(),
        key=lambda image: (
            _frame_number(image) is None,
            _frame_number(image) if _frame_number(image) is not None else image.name,
        ),
    )
    centers = np.asarray([_camera_center(image) for image in ordered], dtype=np.float64)
    translations = np.linalg.norm(np.diff(centers, axis=0), axis=1)
    rotations = np.asarray(
        [
            _rotation_delta_degrees(first, second)
            for first, second in zip(ordered, ordered[1:])
        ],
        dtype=np.float64,
    )

    positive_steps = translations[np.isfinite(translations) & (translations > 1e-9)]
    median_step = float(np.median(positive_steps)) if positive_steps.size else 0.0
    normalized_steps = translations / max(median_step, 1e-9)

    jump_translation_ratio = float(os.getenv("POSE_MAX_TRANSLATION_STEP_RATIO", "8.0"))
    jump_rotation_degrees = float(os.getenv("POSE_MAX_ROTATION_STEP_DEGREES", "75.0"))
    jump_indices = [
        index + 1
        for index, (translation_ratio, rotation) in enumerate(
            zip(normalized_steps, rotations)
        )
        if translation_ratio > jump_translation_ratio or rotation > jump_rotation_degrees
    ]

    frame_numbers = [_frame_number(image) for image in ordered]
    known_frames = [value for value in frame_numbers if value is not None]
    temporal_span = (
        max(known_frames) - min(known_frames) + 1 if known_frames else len(ordered)
    )

    # Revisited camera positions are only loop-closure candidates. They are not
    # treated as confirmed closures without shared-track consistency.
    loop_distance_ratio = float(os.getenv("POSE_LOOP_DISTANCE_RATIO", "0.35"))
    minimum_frame_separation = int(os.getenv("POSE_LOOP_MIN_FRAME_SEPARATION", "20"))
    loop_candidates = []
    if median_step > 0 and len(ordered) >= minimum_frame_separation:
        for first_index in range(len(ordered)):
            for second_index in range(
                first_index + minimum_frame_separation, len(ordered)
            ):
                distance = float(np.linalg.norm(centers[first_index] - centers[second_index]))
                if distance > median_step * loop_distance_ratio:
                    continue
                first_tracks = set(
                    int(value) for value in ordered[first_index].point3D_ids if value >= 0
                )
                second_tracks = set(
                    int(value) for value in ordered[second_index].point3D_ids if value >= 0
                )
                union = first_tracks | second_tracks
                overlap = len(first_tracks & second_tracks) / max(len(union), 1)
                if overlap >= 0.10:
                    loop_candidates.append({
                        "first_image": ordered[first_index].name,
                        "second_image": ordered[second_index].name,
                        "position_distance": distance,
                        "shared_track_jaccard": overlap,
                    })

    metrics = {
        "registered_images": len(images),
        "registered_fraction": len(images) / max(temporal_span, 1),
        "points3d": len(points3d),
        "observations_per_image_median": float(np.median(observations)),
        "reprojection_error_mean": float(np.mean(point_errors)),
        "reprojection_error_median": _percentile(point_errors, 50),
        "reprojection_error_p95": _percentile(point_errors, 95),
        "camera_step_median": median_step,
        "camera_step_p95_ratio": _percentile(normalized_steps, 95),
        "rotation_step_p95_degrees": _percentile(rotations, 95),
        "pose_jump_count": len(jump_indices),
        "pose_jump_image_indices": jump_indices,
        "loop_closure_candidates": loop_candidates,
        "camera_models": sorted({camera.model for camera in cameras.values()}),
    }
    return metrics


def validate_sparse_model(model_dir: Path) -> dict:
    metrics = analyze_sparse_model(model_dir)
    max_reprojection = float(os.getenv("POSE_MAX_REPROJECTION_P95", "4.0"))
    min_points = int(os.getenv("POSE_MIN_POINTS3D", "100"))
    min_observations = float(os.getenv("POSE_MIN_OBSERVATIONS_PER_IMAGE", "30"))
    max_jump_count = int(os.getenv("POSE_MAX_JUMP_COUNT", "3"))

    reasons = []
    if metrics["points3d"] < min_points:
        reasons.append(
            f"only {metrics['points3d']} triangulated points (minimum {min_points})"
        )
    if metrics["observations_per_image_median"] < min_observations:
        reasons.append(
            "median registered 2D-3D observations per image is below "
            f"{min_observations:g}"
        )
    if metrics["reprojection_error_p95"] > max_reprojection:
        reasons.append(
            f"95th-percentile COLMAP point reprojection error "
            f"{metrics['reprojection_error_p95']:.3f}px exceeds {max_reprojection:g}px"
        )
    if metrics["pose_jump_count"] > max_jump_count:
        reasons.append(
            f"{metrics['pose_jump_count']} suspicious camera pose jumps "
            f"(maximum {max_jump_count})"
        )

    metrics["accepted"] = not reasons
    metrics["rejection_reasons"] = reasons
    logger.info("Sparse camera-pose quality metrics: {}", metrics)
    if reasons:
        logger.warning("Sparse model failed camera-pose quality checks: {}", reasons)
    else:
        logger.info("Sparse model passed camera-pose quality checks")
    return metrics
